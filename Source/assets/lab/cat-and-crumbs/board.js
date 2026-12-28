import { CAT, CAT_COST, CRUMB, CRUMB_GAIN, EMPTY, cellAt, inBounds } from './puzzle.js';

// What a solver is allowed to know about the puzzle. It is a read-only snapshot:
// nothing a solver does to it changes the board on screen.
//
// Squares are { x, y }, with x counted from the left and y from the top, both from 0.
export class Board {
  #puzzle;

  constructor(puzzle) {
    this.#puzzle = structuredClone(puzzle);
  }

  get cols() {
    return this.#puzzle.cols;
  }

  get rows() {
    return this.#puzzle.rows;
  }

  // Where the mouse starts.
  get mouse() {
    return { ...this.#puzzle.mouse };
  }

  // Where the cheese is.
  get cheese() {
    return { ...this.#puzzle.cheese };
  }

  // Lives a cat takes each time the mouse enters its square.
  get catCost() {
    return CAT_COST;
  }

  // Lives a crumb gives, the first time the mouse enters its square.
  get crumbGain() {
    return CRUMB_GAIN;
  }

  inBounds(x, y) {
    return inBounds(this.#puzzle, x, y);
  }

  // "empty", "cat" or "crumb". Squares off the grid are "empty".
  kindAt(x, y) {
    return this.inBounds(x, y) ? cellAt(this.#puzzle, x, y) : EMPTY;
  }

  isCat(x, y) {
    return this.kindAt(x, y) === CAT;
  }

  isCrumb(x, y) {
    return this.kindAt(x, y) === CRUMB;
  }

  isMouse(x, y) {
    return x === this.#puzzle.mouse.x && y === this.#puzzle.mouse.y;
  }

  isCheese(x, y) {
    return x === this.#puzzle.cheese.x && y === this.#puzzle.cheese.y;
  }

  // The squares one step up, right, down and left of (x, y) that are on the grid.
  neighbours(x, y) {
    return [
      { x, y: y - 1 },
      { x: x + 1, y },
      { x, y: y + 1 },
      { x: x - 1, y },
    ].filter((square) => this.inBounds(square.x, square.y));
  }

  // Every cat's square, and every crumb's square.
  get cats() {
    return this.#squaresOf(CAT);
  }

  get crumbs() {
    return this.#squaresOf(CRUMB);
  }

  #squaresOf(kind) {
    const found = [];
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        if (this.kindAt(x, y) === kind) found.push({ x, y });
      }
    }
    return found;
  }
}
