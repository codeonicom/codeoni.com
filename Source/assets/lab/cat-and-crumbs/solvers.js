// The two solvers. Both `solve` methods are empty on purpose: this is the part to write.
//
// A solver is given a Board (see board.js) and nothing else. The board tells it:
//
//   board.cols, board.rows          grid size
//   board.mouse, board.cheese       start and goal squares, as { x, y }
//   board.kindAt(x, y)              "empty" | "cat" | "crumb"
//   board.isCat(x, y), board.isCrumb(x, y), board.isCheese(x, y), board.isMouse(x, y)
//   board.neighbours(x, y)          the squares one step away that are on the grid
//   board.cats, board.crumbs        lists of squares
//   board.catCost, board.crumbGain  lives a cat takes (3) and a crumb gives (1)
//
// `solve` returns the answer:
//
//   {
//     lives,   // the lives the mouse starts with
//     path,    // every square in order, as { x, y }, mouse first and cheese last
//   }
//
// Each step of the path moves one square up, down, left or right, and a square may
// be visited again. The mouse dies if its lives fall below 1, so it must reach the
// cheese with at least 1. Return null while a solver is not written. `solve` may
// also be async.

class Solver {
  constructor(board) {
    this.board = board;
  }
}

// Finds the path that lets the mouse start with the fewest lives.
export class FewestLivesSolver extends Solver {
  solve() {
    return null;
  }
}

// Finds the path with the fewest moves. A move is a step to the next square.
export class FewestMovesSolver extends Solver {
  solve() {
    return null;
  }
}
