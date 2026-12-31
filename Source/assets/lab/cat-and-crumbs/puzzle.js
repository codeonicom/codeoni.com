// The puzzle model: the grid, what sits on it, and the rules for scoring a path.
// Nothing in this file looks for the best path. That is the job of solver.js.

export const EMPTY = 'empty';
export const CAT = 'cat';
export const CRUMB = 'crumb';
export const WALL = 'wall'; // the mouse can never step onto one

// Lives a cat takes when the mouse enters its square, and lives a crumb gives.
export const CAT_COST = 3;
export const CRUMB_GAIN = 1;

export const MIN_SIZE = 2;
export const MAX_SIZE = 30;

export function createPuzzle(cols, rows) {
  return {
    cols,
    rows,
    mouse: { x: 0, y: 0 },
    cheese: { x: cols - 1, y: rows - 1 },
    cells: new Array(cols * rows).fill(EMPTY),
  };
}

export const indexOf = (puzzle, x, y) => y * puzzle.cols + x;

export const inBounds = (puzzle, x, y) => x >= 0 && y >= 0 && x < puzzle.cols && y < puzzle.rows;

export const cellAt = (puzzle, x, y) => puzzle.cells[indexOf(puzzle, x, y)];

export const samePoint = (a, b) => a.x === b.x && a.y === b.y;

export const countOf = (puzzle, kind) => puzzle.cells.filter((cell) => cell === kind).length;

// Squares that can hold a cat, a crumb or a wall: everything except the mouse and the cheese.
export const capacity = (puzzle) => puzzle.cols * puzzle.rows - 2;

function indexesOf(puzzle, kind) {
  const mouse = indexOf(puzzle, puzzle.mouse.x, puzzle.mouse.y);
  const cheese = indexOf(puzzle, puzzle.cheese.x, puzzle.cheese.y);
  const found = [];
  puzzle.cells.forEach((cell, index) => {
    if (cell === kind && index !== mouse && index !== cheese) found.push(index);
  });
  return found;
}

function takeRandom(list, rng) {
  const at = Math.floor(rng() * list.length);
  return list.splice(at, 1)[0];
}

// Adds or removes cats, crumbs or walls at random until there are exactly `target` of them.
// Everything already on the grid stays where it is.
export function setCount(puzzle, kind, target, rng = Math.random) {
  const have = indexesOf(puzzle, kind);
  const free = indexesOf(puzzle, EMPTY);
  while (have.length > target) puzzle.cells[takeRandom(have, rng)] = EMPTY;
  while (have.length < target && free.length > 0) {
    const index = takeRandom(free, rng);
    puzzle.cells[index] = kind;
    have.push(index);
  }
}

// Whether the mouse can get to the cheese at all, however many lives it takes.
export function canReachCheese(puzzle) {
  const seen = new Set([indexOf(puzzle, puzzle.mouse.x, puzzle.mouse.y)]);
  const toVisit = [puzzle.mouse];
  while (toVisit.length > 0) {
    const { x, y } = toVisit.pop();
    if (samePoint({ x, y }, puzzle.cheese)) return true;
    for (const next of [
      { x, y: y - 1 },
      { x: x + 1, y },
      { x, y: y + 1 },
      { x: x - 1, y },
    ]) {
      const index = indexOf(puzzle, next.x, next.y);
      if (!inBounds(puzzle, next.x, next.y) || seen.has(index)) continue;
      if (puzzle.cells[index] === WALL) continue;
      seen.add(index);
      toVisit.push(next);
    }
  }
  return false;
}

// Adds or removes walls at random until there are `target` of them, and always
// leaves the mouse a way to the cheese. A wall that would cut her off is not put
// up, so there may be fewer than `target`. Walls already on the grid stay where
// they are, unless they cut her off: then they all come down first.
export function setWalls(puzzle, target, rng = Math.random) {
  if (!canReachCheese(puzzle)) setCount(puzzle, WALL, 0, rng);
  let count = countOf(puzzle, WALL);
  if (count >= target) return setCount(puzzle, WALL, target, rng);
  const free = indexesOf(puzzle, EMPTY);
  while (count < target && free.length > 0) {
    const index = takeRandom(free, rng);
    puzzle.cells[index] = WALL;
    if (canReachCheese(puzzle)) count++;
    else puzzle.cells[index] = EMPTY;
  }
}

// Clears the grid and places fresh cats, crumbs and walls. The walls always leave a
// way through. With moveTokens, the mouse and the cheese also land on random squares.
export function randomize(
  puzzle,
  { cats, crumbs, walls = 0, moveTokens = false },
  rng = Math.random
) {
  puzzle.cells.fill(EMPTY);
  if (moveTokens) {
    const all = puzzle.cells.map((_, index) => index);
    const toPoint = (index) => ({ x: index % puzzle.cols, y: Math.floor(index / puzzle.cols) });
    puzzle.mouse = toPoint(takeRandom(all, rng));
    puzzle.cheese = toPoint(takeRandom(all, rng));
  }
  setCount(puzzle, CAT, cats, rng);
  setCount(puzzle, CRUMB, crumbs, rng);
  setWalls(puzzle, walls, rng);
}

// Returns a new puzzle of the given size. Cats, crumbs and walls that still fit are kept.
// A cheese sitting in the bottom right corner stays in the corner.
export function resize(puzzle, cols, rows) {
  const next = createPuzzle(cols, rows);
  const clamp = (point) => ({ x: Math.min(point.x, cols - 1), y: Math.min(point.y, rows - 1) });
  const cheeseInCorner = samePoint(puzzle.cheese, { x: puzzle.cols - 1, y: puzzle.rows - 1 });
  next.mouse = clamp(puzzle.mouse);
  if (!cheeseInCorner) next.cheese = clamp(puzzle.cheese);
  if (samePoint(next.mouse, next.cheese)) {
    next.cheese = { x: cols - 1, y: rows - 1 };
    if (samePoint(next.mouse, next.cheese)) next.mouse = { x: 0, y: 0 };
  }
  for (let y = 0; y < Math.min(rows, puzzle.rows); y++) {
    for (let x = 0; x < Math.min(cols, puzzle.cols); x++) {
      next.cells[indexOf(next, x, y)] = cellAt(puzzle, x, y);
    }
  }
  next.cells[indexOf(next, next.mouse.x, next.mouse.y)] = EMPTY;
  next.cells[indexOf(next, next.cheese.x, next.cheese.y)] = EMPTY;
  return next;
}

// Says what is wrong with a path, or returns null when it is a legal walk from the
// mouse to the cheese: one square at a time, never onto a wall or a square it has been on.
// A path is a list of { x, y } squares, both ends included.
export function checkPath(puzzle, path) {
  if (!Array.isArray(path) || path.length === 0) return 'The path is empty.';
  if (!samePoint(path[0], puzzle.mouse)) return 'The path does not start at the mouse.';
  if (!samePoint(path[path.length - 1], puzzle.cheese))
    return 'The path does not end at the cheese.';
  const visited = new Set();
  for (let i = 0; i < path.length; i++) {
    const step = path[i];
    if (!inBounds(puzzle, step.x, step.y)) return `Step ${i} is off the grid.`;
    if (cellAt(puzzle, step.x, step.y) === WALL) return `Step ${i} walks into a wall.`;
    const index = indexOf(puzzle, step.x, step.y);
    if (visited.has(index)) return `Step ${i} goes back to a square already visited.`;
    visited.add(index);
    if (i === 0) continue;
    const distance = Math.abs(step.x - path[i - 1].x) + Math.abs(step.y - path[i - 1].y);
    if (distance !== 1)
      return `Step ${i} is not one square up, down, left or right of the step before.`;
  }
  return null;
}

// Scores a path under the rules of the game:
//   - entering a cat's square costs CAT_COST lives
//   - entering a crumb's square gives CRUMB_GAIN lives
//   - the mouse must always have at least one life
//   - no square is visited twice (checkPath is what refuses a path that does)
// `lives` is the smallest number of starting lives that survives the path, and
// `livesAfter[i]` is how many lives are left after step i when starting with that many.
export function evaluatePath(puzzle, path) {
  const balance = [0];
  let lowest = 0;
  for (let i = 1; i < path.length; i++) {
    const kind = cellAt(puzzle, path[i].x, path[i].y);
    const change = kind === CAT ? -CAT_COST : kind === CRUMB ? CRUMB_GAIN : 0;
    balance.push(balance[i - 1] + change);
    lowest = Math.min(lowest, balance[i]);
  }
  const lives = 1 - lowest;
  return { moves: path.length - 1, lives, livesAfter: balance.map((value) => lives + value) };
}
