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

export const UP = { x: 0, y: -1 };
export const RIGHT = { x: 1, y: 0 };
export const DOWN = { x: 0, y: 1 };
export const LEFT = { x: -1, y: 0 };
export const DIRECTIONS = [UP, RIGHT, DOWN, LEFT];

// How many moves without an apple are a long time, and a very long time, for each square of the board.
const WANDER_AFTER = 1;
const TAKE_A_RISK_AFTER = 8;

export const stepFrom = (square, direction) => ({
  x: square.x + direction.x,
  y: square.y + direction.y,
});

export const isSame = (one, other) => one.x === other.x && one.y === other.y;

export class Planner {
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
