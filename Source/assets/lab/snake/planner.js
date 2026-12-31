// Chooses the snake's next move.
//
// The plan is the one most people arrive at, with one safety rule added:
//
//   1. Find the shortest way to the apple.
//   2. Before taking it, imagine the snake after it has eaten. If its head
//      could still reach its own tail, the way is safe: a snake that can reach
//      its tail can follow it for ever and is never trapped. Take the first step.
//   3. If the way is not safe, or there is no way, do not go for the apple yet.
//      Step to whichever square keeps the tail in reach and is furthest from
//      it, which uses up room slowly while the board opens up.
//   4. If nothing keeps the tail in reach, step into the largest open space.
//
// One gap is left. Rule 3 does not look at the apple. When the square it steps
// to has the apple on it, the snake grows without having planned to, and can
// find its tail out of reach. Nearly every game it is boxed in, that is why.
//
// A square is { x, y }, counted from the top left. A snake is a list of
// squares, head first. A way is a list of directions, one for each move.

export const UP = { x: 0, y: -1 };
export const RIGHT = { x: 1, y: 0 };
export const DOWN = { x: 0, y: 1 };
export const LEFT = { x: -1, y: 0 };
const DIRECTIONS = [UP, RIGHT, DOWN, LEFT];

export const stepFrom = (square, direction) => ({
  x: square.x + direction.x,
  y: square.y + direction.y,
});

export class Planner {
  // `spare` is how many extra moves a square of the snake is treated as taken
  // after the tail should have left it. Here it is 0. The bot that plays by
  // watching a screen uses 1, because it cannot be sure how long its snake is.
  constructor(cols, rows, spare = 0) {
    this.cols = cols;
    this.rows = rows;
    this.spare = spare;
  }

  // Returns { move, choice, way }: the direction to move in, or null when
  // every move is fatal; which rule chose it, 'eat', 'wait' or 'room'; and
  // the shortest way to the apple, or null when there is none.
  think(snake, apple) {
    const way = apple && this.shortestWay(snake, apple);
    if (way && this.canReachTail(this.afterWalking(snake, way, true)))
      return { move: way[0], choice: 'eat', way };

    const safeMove = this.staySafe(snake);
    if (safeMove) return { move: safeMove, choice: 'wait', way };

    return { move: this.mostRoom(snake), choice: 'room', way };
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

  // The snake after its head has walked `way`. It is one longer if it ate at the end.
  afterWalking(snake, way, eats = false) {
    const walked = [snake[0]];
    for (const direction of way) walked.push(stepFrom(walked[walked.length - 1], direction));
    const length = snake.length + (eats ? 1 : 0);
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
  staySafe(snake) {
    let best = null;
    let bestDistance = -1;
    for (const direction of this.legalMoves(snake)) {
      const distance = this.movesToTail(this.afterWalking(snake, [direction]));
      if (distance !== null && distance > bestDistance) {
        best = direction;
        bestDistance = distance;
      }
    }
    return best;
  }

  // The move into the largest open space, or null when there is no move: the last resort.
  mostRoom(snake) {
    let best = null;
    let bestRoom = -1;
    for (const direction of this.legalMoves(snake)) {
      const room = this.roomFrom(this.afterWalking(snake, [direction]));
      if (room > bestRoom) {
        best = direction;
        bestRoom = room;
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
