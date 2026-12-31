// Finds a short path for the mouse that needs few lives to start with.
//
// The idea: work backwards. On the cheese, the mouse needs 1 life and nothing
// more. From there the search spreads outwards one ring at a time: first the
// squares one step from the cheese, then the squares two steps away, and so
// on. On each square it writes the answer to one question:
//
//   "How many lives must the mouse arrive here with, to still reach the
//    cheese alive?"
//
// A square's number comes from the square the mouse would step onto next:
//
//   an empty square   the same number
//   a cat             3 more, because the cat takes 3 as she arrives
//   a crumb           1 fewer, because the crumb gives her 1 as she arrives
//
// and never fewer than 1, because she has to be alive to arrive at all.
//
// A square may be offered a number by more than one square of the ring before
// it. It keeps the lowest. As soon as a ring reaches the mouse the search
// stops: the number on her square is the lives she starts with, and following
// "next step" from square to square is her path.
//
// The search never spreads onto a wall. If walls cut the mouse off, the rings
// run out of squares before they reach her, and there is no path.
//
// A Board (see board.js) is all the solver knows about the puzzle.

export class FewestLivesSolver {
  constructor(board) {
    this.board = board;
    this.livesNeededAt = new Map(); // square -> lives she must arrive with
    this.nextStepFrom = new Map(); // square -> the square to step onto next
    this.ringOf = new Map(); // square -> how many steps it is from the cheese
    this.writes = []; // every number written, in order, so the page can replay the search
  }

  // Returns { lives, path, writes }: the lives the mouse starts with, every
  // square she walks from her own square to the cheese, and the search itself.
  // When walls cut her off from the cheese, `lives` and `path` are null.
  solve() {
    const { board } = this;
    const mouse = board.mouse;

    this.write(board.cheese, 1, null, 0);
    let ring = [board.cheese];

    for (let steps = 1; ring.length > 0 && !this.hasReached(mouse); steps++) {
      const nextRing = [];

      for (const square of ring) {
        for (const neighbour of board.neighbours(square.x, square.y)) {
          if (board.isWall(neighbour.x, neighbour.y)) continue; // the search never spreads onto a wall

          const livesNeeded = Math.max(
            1,
            this.livesNeededAt.get(nameOf(square)) + this.livesLostArrivingAt(neighbour)
          );

          if (!this.hasReached(neighbour)) {
            nextRing.push(neighbour);
          } else {
            const isInNextRing = this.ringOf.get(nameOf(neighbour)) === steps;
            const isBetter = livesNeeded < this.livesNeededAt.get(nameOf(neighbour));
            if (!isInNextRing || !isBetter) continue; // an earlier ring, or no improvement
          }
          this.write(neighbour, livesNeeded, square, steps);
        }
      }

      ring = nextRing;
    }

    if (!this.hasReached(mouse)) return { lives: null, path: null, writes: this.writes };

    return {
      lives: this.livesNeededAt.get(nameOf(mouse)),
      path: this.routeFrom(mouse),
      writes: this.writes,
    };
  }

  // Writes a number on a square, and remembers which square offered it.
  write(square, lives, nextStep, steps) {
    this.livesNeededAt.set(nameOf(square), lives);
    this.nextStepFrom.set(nameOf(square), nextStep);
    this.ringOf.set(nameOf(square), steps);
    this.writes.push({ square, lives, nextStep });
  }

  hasReached(square) {
    return this.livesNeededAt.has(nameOf(square));
  }

  // What arriving on a square costs: a cat takes lives, a crumb gives one
  // back (so it costs less than nothing), and an empty square costs nothing.
  livesLostArrivingAt(square) {
    if (this.board.isCat(square.x, square.y)) return this.board.catCost;
    if (this.board.isCrumb(square.x, square.y)) return -this.board.crumbGain;
    return 0;
  }

  // Every square from `start` to the cheese, following the next steps.
  routeFrom(start) {
    const route = [];
    for (let square = start; square; square = this.nextStepFrom.get(nameOf(square))) {
      route.push(square);
    }
    return route;
  }
}

function nameOf(square) {
  return square.x + ',' + square.y;
}
