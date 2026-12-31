// Remembers the visitor's puzzle between visits: the board as they left it,
// the level, and the path they were walking. It is kept in their own browser.
// Nothing is sent anywhere.
import {
  CAT,
  CRUMB,
  EMPTY,
  MAX_SIZE,
  MIN_SIZE,
  WALL,
  cellAt,
  inBounds,
  samePoint,
} from './puzzle.js';

const KEY = 'codeoni-cat-and-crumbs';
const KINDS = [EMPTY, CAT, CRUMB, WALL];
const LEVELS = ['basic', 'advanced'];

const isWhole = (value, least, most) => Number.isInteger(value) && value >= least && value <= most;

const isSquareOf = (puzzle, square) =>
  Boolean(square) &&
  Number.isInteger(square.x) &&
  Number.isInteger(square.y) &&
  inBounds(puzzle, square.x, square.y);

/* Whether this is a puzzle the page can show. What was saved may be old, or changed by hand. */
function isPuzzle(puzzle) {
  return (
    Boolean(puzzle) &&
    isWhole(puzzle.cols, MIN_SIZE, MAX_SIZE) &&
    isWhole(puzzle.rows, MIN_SIZE, MAX_SIZE) &&
    Array.isArray(puzzle.cells) &&
    puzzle.cells.length === puzzle.cols * puzzle.rows &&
    puzzle.cells.every((kind) => KINDS.includes(kind)) &&
    isSquareOf(puzzle, puzzle.mouse) &&
    isSquareOf(puzzle, puzzle.cheese) &&
    !samePoint(puzzle.mouse, puzzle.cheese)
  );
}

/* Whether this is a path the visitor could have walked: from the mouse, a square at a time, never twice, never onto a wall. */
function isWalk(puzzle, path) {
  if (
    !Array.isArray(path) ||
    path.length < 2 ||
    !path.every((square) => isSquareOf(puzzle, square))
  )
    return false;
  if (!samePoint(path[0], puzzle.mouse)) return false;
  return path.every((square, place) => {
    if (place === 0) return true;
    const before = path[place - 1];
    const isNextDoor = Math.abs(square.x - before.x) + Math.abs(square.y - before.y) === 1;
    const isNew = !path.slice(0, place).some((earlier) => samePoint(earlier, square));
    return isNextDoor && isNew && cellAt(puzzle, square.x, square.y) !== WALL;
  });
}

/* Makes sense of what was saved. Returns { puzzle, level, yours }, or null when it cannot be used. */
export function fromSaved(saved) {
  if (!saved || !isPuzzle(saved.puzzle) || !LEVELS.includes(saved.level)) return null;
  const { cols, rows, cells, mouse, cheese } = saved.puzzle;
  const puzzle = { cols, rows, cells: [...cells], mouse: { ...mouse }, cheese: { ...cheese } };
  // Walls belong to the advanced level only.
  if (saved.level === 'basic' && puzzle.cells.includes(WALL)) return null;
  return { puzzle, level: saved.level, yours: isWalk(puzzle, saved.yours) ? saved.yours : null };
}

/* The puzzle as the visitor left it, or null on a first visit. Storage can be blocked by the browser. */
export function recall() {
  try {
    return fromSaved(JSON.parse(localStorage.getItem(KEY)));
  } catch {
    return null;
  }
}

export function remember(puzzle, level, yours) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ puzzle, level, yours }));
  } catch {
    /* not saved: the puzzle then lasts until the page is closed */
  }
}
