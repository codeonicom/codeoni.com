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

import { DIRECTIONS, RIGHT, isSame, stepFrom } from './planner.js';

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

export class Follower {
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
