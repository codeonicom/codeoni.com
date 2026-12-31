// CodeOni Snake Bot. Built from snake-bot/browser/src by build.js: change the files there, not this one.
(() => {
'use strict';

// ----- planner.js -----

// Chooses the snake's next move.
//
// The plan is the one most people arrive at, with one safety rule added:
//
//   1. Find the shortest way to an apple.
//   2. Before taking it, imagine the snake after it has eaten. If its head
//      could still reach its own tail, the way is safe: a snake that can reach
//      its tail can follow it for ever and is never trapped. Take the first step.
//   3. If the way is not safe, or there is no way, do not go for the apple yet.
//      Step to whichever square keeps the tail in reach and is furthest from
//      it, which uses up room slowly while the board opens up.
//   4. If nothing keeps the tail in reach, step into the largest open space.
//
// On a nearly full board, rule 3 can lead the snake round the same circle for
// ever. So a snake that has not eaten for a long time wanders: it takes any
// step that keeps the tail in reach, until the board opens up. If even that
// does not help for a very long time, it goes for the apple, safe or not.
//
// A square is { x, y }, counted from the top left. A snake is a list of
// squares, head first. A way is a list of directions, one for each move.

const UP = { x: 0, y: -1 };
const RIGHT = { x: 1, y: 0 };
const DOWN = { x: 0, y: 1 };
const LEFT = { x: -1, y: 0 };
const DIRECTIONS = [UP, RIGHT, DOWN, LEFT];

// How many moves without an apple are a long time, and a very long time, for each square of the board.
const WANDER_AFTER = 1;
const TAKE_A_RISK_AFTER = 8;

const stepFrom = (square, direction) => ({
  x: square.x + direction.x,
  y: square.y + direction.y,
});

const isSame = (one, other) => one.x === other.x && one.y === other.y;

class Planner {
  // `spare` is how many extra moves a square of the snake is treated as taken
  // after the tail should have left it. The real game is played with 1, so
  // that the head keeps off the tail's heels unless there is nothing better.
  constructor(cols, rows, spare = 0) {
    this.cols = cols;
    this.rows = rows;
    this.spare = spare;
  }

  // The direction to move in, or null when every move is fatal.
  // `movesWithoutApple` is how long ago the snake last ate.
  nextMove(snake, apples, movesWithoutApple = 0) {
    const safeWay = this.safeWayToAnApple(snake, apples);
    if (safeWay) return safeWay[0];

    const boardsWalked = movesWithoutApple / (this.cols * this.rows);
    if (boardsWalked < WANDER_AFTER) {
      const safeMove = this.staySafe(snake, apples);
      if (safeMove) return safeMove;
    }
    // Being careful about the tail is a luxury now: think again without the spare moves.
    if (this.spare > 0)
      return new Planner(this.cols, this.rows).nextMove(snake, apples, movesWithoutApple);

    if (boardsWalked >= TAKE_A_RISK_AFTER) {
      const way = this.waysToApples(snake, apples)[0];
      if (way) return way[0];
    }
    return this.wander(snake, apples) ?? this.mostRoom(snake, apples);
  }

  // The shortest way to the nearest apple that can be eaten safely, or null.
  safeWayToAnApple(snake, apples) {
    const isSafe = (way) => this.canReachTail(this.afterWalking(snake, way, apples));
    return this.waysToApples(snake, apples).find(isSafe) ?? null;
  }

  // The shortest way to each apple that can be reached, the nearest apple first.
  waysToApples(snake, apples) {
    return apples
      .map((apple) => this.shortestWay(snake, apple))
      .filter((way) => way !== null && way.length > 0)
      .sort((one, other) => one.length - other.length);
  }

  // The directions of a shortest walk from the head to `goal`, or null.
  //
  // This is a breadth-first search. A square of the snake can be walked on once
  // the tail has moved off it, so the search counts the moves it has made.
  shortestWay(snake, goal) {
    const takenFor = this.movesUntilFree(snake);
    const cameBy = new Array(this.cols * this.rows); // for each square reached, the direction that led there
    const start = this.indexOf(snake[0]);
    const end = this.indexOf(goal);
    cameBy[start] = 'start';
    let ring = [snake[0]]; // the squares that can be reached in `moves` moves and no fewer

    for (let moves = 0; ring.length > 0 && !cameBy[end]; moves++) {
      const nextRing = [];
      for (const square of ring) {
        for (const direction of DIRECTIONS) {
          const there = stepFrom(square, direction);
          if (!this.isOnBoard(there)) continue;
          const index = this.indexOf(there);
          if (cameBy[index]) continue; // reached already, in as few moves or fewer
          if (takenFor[index] > moves + 1) continue; // the snake is still on it when the head would arrive
          cameBy[index] = direction;
          nextRing.push(there);
        }
      }
      ring = nextRing;
    }

    if (!cameBy[end]) return null;
    const way = [];
    let square = goal;
    while (this.indexOf(square) !== start) {
      const direction = cameBy[this.indexOf(square)];
      way.push(direction);
      square = { x: square.x - direction.x, y: square.y - direction.y };
    }
    return way.reverse();
  }

  // For every square of the board, how many moves until the tail has left it. An empty square has 0.
  movesUntilFree(snake) {
    const takenFor = new Array(this.cols * this.rows).fill(0);
    snake.forEach((square, place) => {
      takenFor[this.indexOf(square)] = snake.length - place + this.spare;
    });
    return takenFor;
  }

  // The snake after its head has walked `way`. It is one longer for every apple it walked over.
  afterWalking(snake, way, apples) {
    const walked = [snake[0]];
    let length = snake.length;
    for (const direction of way) {
      const there = stepFrom(walked[walked.length - 1], direction);
      walked.push(there);
      if (apples.some((apple) => isSame(apple, there))) length++;
    }
    return [...walked.reverse(), ...snake.slice(1)].slice(0, length);
  }

  canReachTail(snake) {
    return this.movesToTail(snake) !== null;
  }

  // How many moves the head is from the square the tail is on, or null.
  movesToTail(snake) {
    const way = this.shortestWay(snake, snake[snake.length - 1]);
    return way && way.length;
  }

  // The move that keeps the tail in reach and leaves the head furthest from it, or null.
  staySafe(snake, apples) {
    return this.bestMove(snake, (direction) =>
      this.movesToTail(this.afterWalking(snake, [direction], apples))
    );
  }

  // Any move that keeps the tail in reach, picked at random, or null.
  wander(snake, apples) {
    return this.bestMove(snake, (direction) =>
      this.canReachTail(this.afterWalking(snake, [direction], apples)) ? Math.random() : null
    );
  }

  // The move into the largest open space, or null when there is no move: the last resort.
  mostRoom(snake, apples) {
    return this.bestMove(snake, (direction) =>
      this.roomFrom(this.afterWalking(snake, [direction], apples))
    );
  }

  // The legal move with the highest score. A move whose score is null is out.
  bestMove(snake, scoreOf) {
    let best = null;
    let bestScore = -1;
    for (const direction of this.legalMoves(snake)) {
      const score = scoreOf(direction);
      if (score !== null && score > bestScore) {
        best = direction;
        bestScore = score;
      }
    }
    return best;
  }

  // Every direction that does not end the game at once.
  legalMoves(snake) {
    const takenFor = this.movesUntilFree(snake);
    return DIRECTIONS.filter((direction) => {
      const there = stepFrom(snake[0], direction);
      return this.isOnBoard(there) && takenFor[this.indexOf(there)] <= 1;
    });
  }

  // How many squares the head could get to if the snake stood still.
  roomFrom(snake) {
    const seen = new Array(this.cols * this.rows).fill(false);
    for (const square of snake) seen[this.indexOf(square)] = true;
    const reached = [snake[0]];
    // A list can be added to while it is read, so this visits each square once.
    for (const square of reached) {
      for (const direction of DIRECTIONS) {
        const there = stepFrom(square, direction);
        if (!this.isOnBoard(there) || seen[this.indexOf(there)]) continue;
        seen[this.indexOf(there)] = true;
        reached.push(there);
      }
    }
    return reached.length;
  }

  isOnBoard({ x, y }) {
    return x >= 0 && y >= 0 && x < this.cols && y < this.rows;
  }

  // A square's place in a list of every square on the board, row by row.
  indexOf({ x, y }) {
    return y * this.cols + x;
  }
}

// ----- vision.js -----

// Reads the game's picture into squares: where the head is, where the body is,
// and where the apples are.
//
// Everything here works from colour. The board is a checkerboard of two light
// greens, the snake is blue with white eyes, and an apple is red.
//
// A picture is what getImageData gives: { width, height, data }, with four
// numbers for each dot (red, green, blue and how solid it is).
//
// A square is { x, y }, counted from the top left.

// The lighter green of the checkerboard has this much green in it or more. The darker has less.
const LIGHT_GRASS = 212;
// A stretch of one green shorter than this many dots is only the blur where two squares meet.
const SHORTEST_STRETCH = 6;
// A board has at least this many dots along each side, and at least this many squares.
const SMALLEST_BOARD = 100;
const FEWEST_SQUARES = 3;
// Looking at every second dot, across and down, is plenty, and four times quicker.
const DOTS_APART = 2;

// The snake is on a square when this much of it is blue. It is a small share because the snake is thin at the tail.
const SNAKE_SHARE = 0.2;
// An apple fills over half of its square. The snake's red tongue is a sliver, far less than this.
const APPLE_SHARE = 0.25;
// The white of the two eyes covers about a seventh of a square. The mouth, open for an apple, has white
// teeth in it that cover about a fiftieth. With the eyes shut, the teeth must not be taken for them.
const EYES_SHARE = 0.08;

const isGrass = (red, green, blue) => green >= 190 && green > red + 25 && red > blue + 60;
const isSnake = (red, green, blue) => blue >= 130 && blue > green + 40 && blue > red + 60;
const isApple = (red, green, blue) => red >= 150 && red > green * 2 && red > blue * 2;
const isWhite = (red, green, blue) => red >= 225 && green >= 225 && blue >= 225;

// Finds the board, or returns null when there is none in the picture.
//
// Returns { left, top, square, cols, rows }. `square` is the side of a square in
// dots. The squares are measured, not assumed, because the game has boards of
// several sizes and draws them smaller in a small window.
function findBoard(picture) {
  const edges = findEdges(picture);
  if (!edges) return null;

  const width = edges.right - edges.left;
  const height = edges.bottom - edges.top;
  if (width < SMALLEST_BOARD || height < SMALLEST_BOARD) return null;

  const side = usualStretch(picture, edges);
  if (!side) return null;
  const cols = Math.round(width / side);
  const rows = Math.round(height / side);
  if (cols < FEWEST_SQUARES || rows < FEWEST_SQUARES) return null;

  return { left: edges.left, top: edges.top, square: width / cols, cols, rows };
}

// The edges of the board: the first and last lines that are mostly board, across and down.
function findEdges({ width, height, data }) {
  const inRow = new Array(height).fill(0);
  const inCol = new Array(width).fill(0);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      if (!isPartOfBoard(data[at], data[at + 1], data[at + 2])) continue;
      inRow[y]++;
      inCol[x]++;
    }
  }
  const top = inRow.findIndex((count) => count > width / 2);
  const left = inCol.findIndex((count) => count > height / 2);
  if (top < 0 || left < 0) return null;
  const bottom = inRow.findLastIndex((count) => count > width / 2) + 1;
  const right = inCol.findLastIndex((count) => count > height / 2) + 1;
  return { left, top, right, bottom };
}

// The snake and the apples lie on the board, so their dots are board too.
const isPartOfBoard = (red, green, blue) =>
  isGrass(red, green, blue) || isSnake(red, green, blue) || isApple(red, green, blue);

// The side of a square: the usual length of a stretch of one green, along lines across the board.
function usualStretch({ width, data }, { left, top, right, bottom }) {
  const stretches = [];
  for (let y = top + 3; y < bottom; y += 7) {
    let shade = null;
    let start = left;
    for (let x = left; x < right; x++) {
      const at = (y * width + x) * 4;
      const now = shadeOf(data[at], data[at + 1], data[at + 2]);
      if (now === shade) continue;
      // A stretch next to the snake or an apple is cut short, so only whole ones count: green on both sides.
      const whole = shade && now && start > left;
      if (whole && x - start >= SHORTEST_STRETCH) stretches.push(x - start);
      // After something that is not grass, the next stretch may start part of the way through a square.
      start = shade === null ? left : x;
      shade = now;
    }
  }
  return middleOf(stretches);
}

function shadeOf(red, green, blue) {
  if (!isGrass(red, green, blue)) return null;
  return green >= LIGHT_GRASS ? 'light' : 'dark';
}

function middleOf(numbers) {
  if (numbers.length === 0) return null;
  return numbers.sort((a, b) => a - b)[Math.floor(numbers.length / 2)];
}

// Reads one picture of the game. Returns:
//   eyes    the middle of the snake's two eyes, in squares and parts of a square,
//           or null when they are shut or hidden
//   snake   every square the snake is drawn on
//   apples  every square with an apple on it
function readPicture({ width, data }, board) {
  const { left, top, square, cols, rows } = board;
  const blueDots = new Array(cols * rows).fill(0);
  const redDots = new Array(cols * rows).fill(0);
  let whiteDots = 0;
  let whiteX = 0;
  let whiteY = 0;

  for (let y = 0; y < Math.floor(rows * square); y += DOTS_APART) {
    const row = Math.floor(y / square);
    for (let x = 0; x < Math.floor(cols * square); x += DOTS_APART) {
      const at = ((top + y) * width + left + x) * 4;
      const red = data[at];
      const green = data[at + 1];
      const blue = data[at + 2];
      if (isGrass(red, green, blue)) continue;
      const index = row * cols + Math.floor(x / square);
      if (isSnake(red, green, blue)) blueDots[index]++;
      else if (isApple(red, green, blue)) redDots[index]++;
      else if (isWhite(red, green, blue)) {
        whiteDots++;
        whiteX += x;
        whiteY += y;
      }
    }
  }

  const dotsInSquare = (square / DOTS_APART) ** 2;
  const squaresWith = (dots, share) =>
    dots.flatMap((count, index) =>
      count >= share * dotsInSquare ? [{ x: index % cols, y: Math.floor(index / cols) }] : []
    );
  const eyesOpen = whiteDots >= EYES_SHARE * dotsInSquare;
  return {
    eyes: eyesOpen ? { x: whiteX / whiteDots / square, y: whiteY / whiteDots / square } : null,
    snake: squaresWith(blueDots, SNAKE_SHARE),
    apples: squaresWith(redDots, APPLE_SHARE),
  };
}

// ----- page.js -----

// Everything the bot does to the web page: finds the game on it, takes its
// picture, presses its Play button and presses the arrow keys.


const KEYS = new Map([
  [UP, { key: 'ArrowUp', keyCode: 38 }],
  [DOWN, { key: 'ArrowDown', keyCode: 40 }],
  [LEFT, { key: 'ArrowLeft', keyCode: 37 }],
  [RIGHT, { key: 'ArrowRight', keyCode: 39 }],
]);

// The canvas the game is drawn on and the board drawn on it: { canvas, board }.
// Returns null when no canvas on the page shows a board the bot can read.
function findGame() {
  for (const canvas of document.querySelectorAll('canvas')) {
    const picture = takePicture(canvas);
    const board = picture && findBoard(picture);
    if (board) return { canvas, board };
  }
  return null;
}

// The dots of a canvas, or null when it has none or the page does not let them be read.
function takePicture(canvas) {
  if (canvas.width === 0 || canvas.height === 0) return null;
  try {
    return canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height) ?? null;
  } catch {
    return null;
  }
}

// The Play button on the card shown before a game and after one, or null while a game is on.
function findPlayButton() {
  const buttons = [...document.querySelectorAll('[role="button"][aria-label="Play"]')];
  return (
    buttons.find((button) =>
      button.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) ?? null
  );
}

function pressKey(direction) {
  const { key, keyCode } = KEYS.get(direction);
  document.dispatchEvent(
    new KeyboardEvent('keydown', { key, code: key, keyCode, which: keyCode, bubbles: true })
  );
}

// ----- follower.js -----

// Follows the snake from picture to picture and keeps a list of its squares.
//
// Three things about the real game shape this file. All were measured.
//
// The picture runs one square behind the game. The game moves the snake a
// whole square at a time, and then draws the head sliding there. So when the
// head is drawn passing the middle of one square, the game has already moved
// it to the next.
//
// A key is used at the game's next move, so the best time to press it is
// straight after the last one. This file's job is to say when that is.
//
// The snake blinks. For a tenth of a second no eyes are drawn. The game's moves
// are as regular as a clock, so while the eyes are shut the clock is used.


// The snake's length when a game starts, in squares.
const START_LENGTH = 4;
// How far past the middle of a square the eyes must be, in squares, for the game to have moved.
// Keys pressed at 0.08 past were still used for the old move, and at 0.14 past for the new one.
const PAST_THE_MIDDLE = 0.22;
// A turn is counted only once the eyes are this close to the corner, in squares. In a tight U-turn
// they are past the middle sideways before the snake has got there.
const NEAR_THE_CORNER = 0.3;
// How much further on the eyes must be to say that the snake missed a turn and went straight on.
const MISSED_THE_TURN = 0.45;
// Eyes drawn further than this from the head's square, in squares, do not fit this snake. No move is counted
// from them, so that a mistake shows as a snake that has stopped, and the last moves are kept to study it.
const TOO_FAR_AWAY = 2;
// With the eyes shut, a move is counted after this many times the usual time since the last move was seen.
// A move is seen a little after the game makes it, so the usual time is already late enough to be safe.
// Waiting longer made the next key late, and next to the snake's own body a late key loses the game.
const WITHOUT_EYES_WAIT = 1;
// A blink is over within two moves. Eyes unseen for longer than this many mean something else, such as a crash.
const MOST_MOVES_WITHOUT_EYES = 3;
// How many of the last moves are timed, to know how long a move takes.
const MOVES_TIMED = 10;

class Follower {
  // Made while the snake waits at rest for the first key. `eyes` is where its eyes
  // are drawn, and `drawnOn` is every square it is drawn on.
  constructor(eyes, drawnOn) {
    const head = { x: Math.floor(eyes.x), y: Math.floor(eyes.y) };
    this.heading = directionFaced(head, drawnOn);
    // Every square of the snake, head first, one move ahead of the picture.
    this.snake = [head];
    while (this.snake.length < START_LENGTH)
      this.snake.push(stepBack(this.snake.at(-1), this.heading));
    this.movesSeenAt = []; // when each of the last moves was seen
    this.movesWithoutEyes = 0; // how many moves in a row have been counted by the clock
  }

  // How long the game takes over a move, in thousandths of a second, or null until a few have been timed.
  get moveTime() {
    if (this.movesSeenAt.length < 4) return null;
    return (this.movesSeenAt.at(-1) - this.movesSeenAt[0]) / (this.movesSeenAt.length - 1);
  }

  // Says which way the game has moved the snake since the last move, or null if it has not moved yet.
  // `turn` is the direction of the last key pressed.
  directionMoved(eyes, turn, now) {
    if (!eyes) {
      if (!this.isMoveDue(now)) return null;
      this.movesWithoutEyes++;
      return turn;
    }

    const moved = this.directionSeen(eyes, turn);
    // Only a move that was seen ends the count. A snake that has crashed goes on blinking where it lies.
    if (moved) this.movesWithoutEyes = 0;
    return moved;
  }

  directionSeen(eyes, turn) {
    const corner = this.snake[0];
    if (Math.hypot(eyes.x - corner.x - 0.5, eyes.y - corner.y - 0.5) > TOO_FAR_AWAY) return null;
    const ahead = howFarPast(eyes, corner, this.heading);
    if (ahead > -NEAR_THE_CORNER && howFarPast(eyes, corner, turn) > PAST_THE_MIDDLE) return turn;
    if (ahead > MISSED_THE_TURN) return this.heading;
    return null;
  }

  isMoveDue(now) {
    if (this.moveTime === null || this.movesWithoutEyes >= MOST_MOVES_WITHOUT_EYES) return false;
    return now - this.movesSeenAt.at(-1) >= this.moveTime * WITHOUT_EYES_WAIT;
  }

  // Moves the snake one square. It grows when there is an apple on that square. Returns whether it ate.
  move(direction, apples, now) {
    const head = stepFrom(this.snake[0], direction);
    const ate = apples.some((apple) => isSame(apple, head));
    this.snake = [head, ...(ate ? this.snake : this.snake.slice(0, -1))];
    this.heading = direction;
    this.timeTheMove(now);
    return ate;
  }

  // Checks the list of squares against the snake as it is drawn, and makes it longer if it has fallen short.
  // Returns how many squares were added.
  //
  // A new apple can appear right in front of the head and be eaten before it is drawn large enough to be
  // seen. The list is then a square shorter than the real snake, and the bot would in time walk into a tail
  // it did not know about. The drawn snake is the truth. While the snake slides its count of squares can be
  // one out either way, so only two or more, on two moves running, is believed. The squares added are the
  // drawn ones that carry on from the tail.
  measure(drawnOn) {
    const missing = drawnOn.length - this.snake.length;
    this.movesTooShort = missing >= 2 ? (this.movesTooShort ?? 0) + 1 : 0;
    if (this.movesTooShort < 2) return 0;
    const isDrawn = (square) => drawnOn.some((drawn) => isSame(drawn, square));
    const isTaken = (square) => this.snake.some((taken) => isSame(taken, square));
    let added = 0;
    while (added < missing - 1) {
      const more = DIRECTIONS.map((direction) => stepFrom(this.snake.at(-1), direction)).find(
        (square) => isDrawn(square) && !isTaken(square)
      );
      if (!more) break;
      this.snake.push(more);
      added++;
    }
    this.movesTooShort = 0;
    return added;
  }

  timeTheMove(now) {
    this.movesSeenAt.push(now);
    if (this.movesSeenAt.length > MOVES_TIMED) this.movesSeenAt.shift();
  }
}

// At rest the snake lies in a straight line, so it faces away from the square furthest from its head.
function directionFaced(head, drawnOn) {
  const away = drawnOn.map((square) => ({ x: head.x - square.x, y: head.y - square.y }));
  const furthest = away.reduce((one, other) =>
    Math.hypot(other.x, other.y) > Math.hypot(one.x, one.y) ? other : one
  );
  return (
    DIRECTIONS.find(({ x, y }) => x === Math.sign(furthest.x) && y === Math.sign(furthest.y)) ??
    RIGHT
  );
}

const stepBack = (square, direction) => ({ x: square.x - direction.x, y: square.y - direction.y });

// How far a point is past the middle of a square, measured in one direction.
const howFarPast = (point, square, direction) =>
  (point.x - square.x - 0.5) * direction.x + (point.y - square.y - 0.5) * direction.y;

// ----- bot.js -----

// The bot: it looks at every picture the game draws, and after each of the
// game's moves it chooses the next one and presses its key.


// The planner treats each square of the snake as taken for this many moves longer than it should be.
const SPARE_MOVES = 1;
// After Play is pressed the card slides away. The first key is pressed once it has gone, in thousandths of a second.
const CARD_SLIDES_AWAY = 900;
// The game is over when the snake has not moved for this long, in thousandths of a second.
const STOPPED_MOVING = 1000;
// How many of the last moves are kept, to study a lost game.
const MOVES_KEPT = 60;

class Bot {
  // `tell` is called with { status, board, moveTime, eaten } whenever there is news for the panel.
  constructor(tell) {
    this.tell = tell;
    this.running = false;
    this.lastMoves = [];
  }

  start() {
    if (this.running) return;
    const game = findGame();
    if (!game) {
      this.tell({
        status:
          'I cannot see the game. Open Google Snake. If it is open, choose Settings, then Reset, for the usual colours.',
      });
      return;
    }
    this.canvas = game.canvas;
    this.board = game.board;
    this.measuredWidth = null; // the game may draw another size of board once Play is pressed, so measure again then
    this.follower = null;
    this.eaten = 0;
    this.movesWithoutApple = 0;
    this.lastMoves = [];
    this.running = true;
    this.readyAt = performance.now();

    const playButton = findPlayButton();
    if (playButton) {
      playButton.click();
      this.readyAt += CARD_SLIDES_AWAY;
    }
    this.tell({ status: 'Starting.', board: this.board, moveTime: null, eaten: 0 });
    this.lookAgain();
  }

  stop(status = 'Stopped. The keyboard is yours.') {
    if (!this.running) return;
    this.running = false;
    this.tell({ status });
  }

  // The browser calls this back just before it next draws, so no picture is missed.
  lookAgain() {
    requestAnimationFrame(() => {
      if (!this.running) return;
      this.look(performance.now());
      this.lookAgain();
    });
  }

  look(now) {
    if (now < this.readyAt) return;
    const picture = takePicture(this.canvas);
    if (!picture || !this.isBoardMeasured(picture)) return;
    const seen = readPicture(picture, this.board);
    if (this.follower) this.followTheSnake(seen, now);
    else if (seen.eyes) this.makeTheFirstMove(seen, now);
  }

  // Resizing the window makes the game change the size of its canvas, so the board is measured again.
  isBoardMeasured(picture) {
    if (this.measuredWidth === picture.width && this.measuredHeight === picture.height) return true;
    const board = findBoard(picture);
    if (!board) return false; // the game has not drawn it again yet
    this.board = board;
    this.measuredWidth = picture.width;
    this.measuredHeight = picture.height;
    return true;
  }

  // The snake waits at rest until the first key, and then moves at once.
  makeTheFirstMove(seen, now) {
    this.planner = new Planner(this.board.cols, this.board.rows, SPARE_MOVES);
    this.follower = new Follower(seen.eyes, seen.snake);
    this.turn = this.follower.heading;
    this.chooseTheNextMove(seen.apples, true);
    this.follower.move(this.turn, this.apples, now);
    this.chooseTheNextMove(seen.apples);
    this.tell({ status: 'Playing. Press Escape to stop.' });
  }

  followTheSnake(seen, now) {
    const { follower } = this;
    const moved = follower.directionMoved(seen.eyes, this.turn, now);
    if (!moved) {
      if (now - follower.movesSeenAt.at(-1) > STOPPED_MOVING)
        this.stop(`Game over, or I lost track of the snake. Apples eaten: ${this.eaten}.`);
      return;
    }
    const missedTheTurn = moved !== this.turn;
    this.movesWithoutApple++;
    // An apple stops being drawn as the head reaches it, so the apples of the move before are the ones that count.
    if (follower.move(moved, this.apples, now)) {
      this.eaten++;
      this.movesWithoutApple = 0;
    }
    // A meal the bot did not see still shows in the length of the drawn snake.
    this.eaten += follower.measure(seen.snake);
    // A key that came too late is still waiting in the game, and will be used for the next move.
    if (!missedTheTurn) this.chooseTheNextMove(seen.apples);
    this.keepForStudy(seen, now, missedTheTurn);
    this.tell({ moveTime: follower.moveTime, eaten: this.eaten });
  }

  chooseTheNextMove(apples, pressAnyway = false) {
    const { snake, heading } = this.follower;
    // An apple stays drawn for a moment after the game has counted it. The snake is on it then, so it is left out.
    this.apples = apples.filter((apple) => !this.isOnSnake(apple));
    this.turn = this.planner.nextMove(snake, this.apples, this.movesWithoutApple) ?? heading;
    if (pressAnyway || this.turn !== heading) pressKey(this.turn);
  }

  isOnSnake(square) {
    return this.follower.snake.some((taken) => isSame(taken, square));
  }

  keepForStudy(seen, now, missedTheTurn) {
    this.lastMoves.push({
      now,
      seen,
      snake: this.follower.snake,
      turn: this.turn,
      missedTheTurn,
      eaten: this.eaten,
    });
    if (this.lastMoves.length > MOVES_KEPT) this.lastMoves.shift();
  }
}

// ----- panel.js -----

// The small panel in the corner of the page: Start, Stop, and what the bot sees.
//
// It is built piece by piece, not from a string of HTML, because Google's
// pages may refuse HTML that a script writes.

const PANEL_STYLE = {
  position: 'fixed',
  top: '12px',
  right: '12px',
  zIndex: '2147483647',
  width: '190px',
  padding: '12px',
  borderRadius: '10px',
  background: '#1f2a1a',
  color: '#ffffff',
  font: '14px/1.4 system-ui, sans-serif',
  textAlign: 'left',
  boxShadow: '0 4px 16px rgba(0, 0, 0, 0.35)',
};
const BUTTON_STYLE = {
  width: '100%',
  margin: '8px 0',
  padding: '8px',
  border: '0',
  borderRadius: '6px',
  cursor: 'pointer',
  background: '#aad751',
  color: '#1f2a1a',
  font: 'bold 14px system-ui, sans-serif',
};
const ROW_STYLE = { display: 'flex', justifyContent: 'space-between' };

class Panel {
  constructor({ onStart, onStop }) {
    this.running = false;
    this.box = make('div', PANEL_STYLE);
    this.box.id = 'snake-bot-panel';
    this.box.append(make('strong', {}, 'CodeOni Snake Bot'));

    this.button = make('button', BUTTON_STYLE, 'Start');
    this.button.addEventListener('click', () => {
      this.button.blur(); // or the space bar would press it again during the game
      if (this.running) onStop();
      else onStart();
    });
    this.box.append(this.button);

    this.board = this.addRow('Board');
    this.speed = this.addRow('Speed');
    this.eaten = this.addRow('Apples eaten');
    this.status = make(
      'div',
      { marginTop: '8px' },
      'Choose your settings in the game, then press Start.'
    );
    this.status.setAttribute('role', 'status');
    this.box.append(this.status);
    document.body.append(this.box);
  }

  addRow(name) {
    const row = make('div', ROW_STYLE);
    const value = make('span', {}, '–');
    row.append(make('span', { opacity: '0.75' }, name), value);
    this.box.append(row);
    return value;
  }

  // Shows whatever parts of the news there are, and leaves the rest of the panel as it was.
  show({ status, board, moveTime, eaten }, running) {
    this.running = running;
    this.button.textContent = running ? 'Stop' : 'Start';
    if (status !== undefined) this.status.textContent = status;
    if (board) this.board.textContent = `${board.cols} by ${board.rows}`;
    if (moveTime !== undefined)
      this.speed.textContent = moveTime ? `${(1000 / moveTime).toFixed(1)} squares a second` : '–';
    if (eaten !== undefined) this.eaten.textContent = String(eaten);
  }

  remove() {
    this.box.remove();
  }
}

function make(tag, style, words = '') {
  const element = document.createElement(tag);
  Object.assign(element.style, style);
  element.textContent = words;
  return element;
}

// ----- main.js -----

// Puts the panel on the page and joins it to the bot.


// Running the file twice replaces the old panel with a new one.
window.snakeBot?.close();

const panel = new Panel({ onStart: () => bot.start(), onStop: () => bot.stop() });
const bot = new Bot((news) => panel.show(news, bot.running));

function stopOnEscape(event) {
  if (event.key === 'Escape') bot.stop();
}
// `true` means this hears the key before the game does, whatever the game does with it.
window.addEventListener('keydown', stopOnEscape, true);

function close() {
  bot.stop();
  panel.remove();
  window.removeEventListener('keydown', stopOnEscape, true);
}

// So that the bot can be looked at from the browser's console.
window.snakeBot = { bot, close };
})();
