// The rules of Snake: the board, the snake and the apple. It knows nothing of
// who is steering or how the board is drawn. The planner is in planner.js.
import { RIGHT, stepFrom } from './planner.js';

export const MIN_SIZE = 6;
export const MAX_SIZE = 24;
const START_LENGTH = 4;

export const sameSquare = (a, b) => a.x === b.x && a.y === b.y;

/*
 * One game. `random` gives a number from 0 up to 1, as Math.random does; a
 * test hands in its own, so that a game can be played again.
 *
 *   snake    its squares, head first
 *   apple    the square the apple is on, or null when the board is full
 *   heading  the direction of the last move
 *   eaten    how many apples it has eaten
 *   moves    how many moves it has made
 *   ending   null while the game is on, then why it is over:
 *              'full'     every square is snake: the game is won
 *              'wall'     it ran off the board
 *              'self'     it ran into itself
 *              'boxed'    it had no move left that was not one of those two
 *              'circling' it came back to exactly where it was, the apple untouched
 */
export class SnakeGame {
  constructor(cols, rows, random = Math.random) {
    this.cols = cols;
    this.rows = rows;
    this.random = random;
    const middleRow = Math.floor(rows / 2);
    this.snake = [];
    for (let x = START_LENGTH - 1; x >= 0; x--) this.snake.push({ x, y: middleRow });
    this.heading = RIGHT;
    this.eaten = 0;
    this.moves = 0;
    this.ending = null;
    this.positions = new Set(); // where the snake has been since its last apple, for stopIfCircling
    this.apple = { x: cols - 5, y: middleRow };
    if (this.isSnake(this.apple)) this.placeApple(); // a board too narrow for the usual place
  }

  isSnake(square) {
    return this.snake.some((part) => sameSquare(part, square));
  }

  /* Moves the snake one square. No direction means there is no move left to make. */
  move(direction) {
    if (this.ending) return;
    if (!direction) {
      this.ending = 'boxed';
      return;
    }
    const head = stepFrom(this.snake[0], direction);
    const ate = Boolean(this.apple) && sameSquare(head, this.apple);
    // The tail moves on as the head arrives, unless the snake has just grown.
    const body = ate ? this.snake : this.snake.slice(0, -1);
    this.ending = this.whatStops(head, body);
    if (this.ending) return;

    this.snake = [head, ...body];
    this.heading = direction;
    this.moves++;
    if (ate) {
      this.eaten++;
      this.positions.clear();
      this.placeApple();
    }
  }

  /*
   * Ends the game when the snake lies exactly as it did before, with the apple
   * still where it was. Called after each of the planner's moves: the planner
   * always chooses the same move in the same position, so it would go round for ever.
   */
  stopIfCircling() {
    if (this.ending) return;
    const position = this.snake.map(({ x, y }) => x + ',' + y).join(' ');
    if (this.positions.has(position)) this.ending = 'circling';
    this.positions.add(position);
  }

  /* What the head runs into on this square, or null. */
  whatStops(head, body) {
    if (head.x < 0 || head.y < 0 || head.x >= this.cols || head.y >= this.rows) return 'wall';
    return body.some((part) => sameSquare(part, head)) ? 'self' : null;
  }

  /* Puts the apple on a free square, each as likely as the next. With none left, the game is won. */
  placeApple() {
    const free = [];
    for (let x = 0; x < this.cols; x++)
      for (let y = 0; y < this.rows; y++) if (!this.isSnake({ x, y })) free.push({ x, y });
    this.apple = free.length > 0 ? free[Math.floor(this.random() * free.length)] : null;
    if (!this.apple) this.ending = 'full';
  }
}
