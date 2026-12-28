// Finds a path for the mouse that needs few lives to start with.
//
// The idea: work backwards. Standing on the cheese, the mouse needs 1 life and
// nothing more. From there the search spreads outwards, one square at a time,
// and writes on each square the answer to one question:
//
//   "How many lives must the mouse have while standing here, to still reach
//    the cheese alive?"
//
// A square's answer comes from the neighbour the mouse would step onto next.
// Stepping onto a cat means she needed 3 more lives before the step. Stepping
// onto a crumb means she needed 1 fewer. She can never need fewer than 1.
//
// When the search has spread as far as it can, the number written on the
// mouse's own square is the answer, and following "next step" from square to
// square gives the path.
//
// A Board (see board.js) is all the solver knows about the puzzle.

export class FewestLivesSolver {
  constructor(board) {
    this.board = board;
    this.livesNeededAt = new Map(); // square -> lives needed while standing on it
    this.nextStepFrom = new Map(); // square -> the square to step onto next
  }

  // Returns { lives, path }: the lives the mouse starts with, and every square
  // she walks, from her own square to the cheese.
  solve() {
    const { board } = this;
    const cheese = board.cheese;
    const mouse = board.mouse;

    this.livesNeededAt.set(nameOf(cheese), 1);
    const squaresToSpreadFrom = [cheese];

    while (squaresToSpreadFrom.length > 0) {
      const square = squaresToSpreadFrom.shift();

      // The mouse starts on her square and never comes back to it, so no
      // route to the cheese runs through it.
      if (sameSquare(square, mouse)) continue;

      const livesNeededBeforeStep = Math.max(
        1,
        this.livesNeededAt.get(nameOf(square)) + this.livesLostEntering(square)
      );

      for (const neighbour of board.neighbours(square.x, square.y)) {
        if (sameSquare(neighbour, cheese)) continue;
        if (livesNeededBeforeStep >= this.livesNeededFrom(neighbour)) continue; // not a better way
        if (this.routePassesThrough(square, neighbour)) continue; // she would step back onto a square

        this.livesNeededAt.set(nameOf(neighbour), livesNeededBeforeStep);
        this.nextStepFrom.set(nameOf(neighbour), square);
        squaresToSpreadFrom.push(neighbour); // its own neighbours may now do better too
      }
    }

    return { lives: this.livesNeededFrom(mouse), path: this.routeFrom(mouse) };
  }

  // What stepping onto a square costs: a cat takes lives, a crumb gives one
  // back (so it costs less than nothing), and an empty square costs nothing.
  livesLostEntering(square) {
    if (this.board.isCat(square.x, square.y)) return this.board.catCost;
    if (this.board.isCrumb(square.x, square.y)) return -this.board.crumbGain;
    return 0;
  }

  // The best answer written on a square so far. A square the search has not
  // reached yet needs "more than any number".
  livesNeededFrom(square) {
    return this.livesNeededAt.get(nameOf(square)) ?? Infinity;
  }

  // Every square from `start` to the cheese, following the next steps.
  routeFrom(start) {
    const route = [];
    for (let square = start; square; square = this.nextStepFrom.get(nameOf(square))) {
      route.push(square);
    }
    return route;
  }

  // Whether the route from `start` to the cheese steps on `square`.
  //
  // Without this check a crumb could be eaten twice: the mouse would step off
  // it and back on, and the search would count the extra life each time.
  routePassesThrough(start, square) {
    return this.routeFrom(start).some((step) => sameSquare(step, square));
  }
}

function nameOf(square) {
  return square.x + ',' + square.y;
}

function sameSquare(a, b) {
  return a.x === b.x && a.y === b.y;
}
