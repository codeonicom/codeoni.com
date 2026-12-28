// The solver of Cat and Crumbs, checked on boards small enough to try every path. Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board } from '../../../Source/assets/lab/cat-and-crumbs/board.js';
import { FewestLivesSolver } from '../../../Source/assets/lab/cat-and-crumbs/solver.js';
import {
  CAT,
  CAT_COST,
  CRUMB,
  CRUMB_GAIN,
  cellAt,
  checkPath,
  createPuzzle,
  evaluatePath,
  indexOf,
  randomize,
} from '../../../Source/assets/lab/cat-and-crumbs/puzzle.js';

const solve = (puzzle) => new FewestLivesSolver(new Board(puzzle)).solve();

// A one-row board: mouse, then the given squares, then the cheese.
function corridor(...middle) {
  const puzzle = createPuzzle(middle.length + 2, 1);
  middle.forEach((kind, i) => (puzzle.cells[i + 1] = kind));
  return puzzle;
}

// The same numbers every run, so a failure can be repeated.
function seededRandom(seed) {
  let state = seed;
  return () => (state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32;
}

// The true fewest lives, found by walking every path that visits no square twice.
function fewestLivesByTryingEveryPath(puzzle) {
  let best = Infinity;
  const visited = new Set();
  const walk = (x, y, balance, lowest) => {
    if (1 - lowest >= best) return;
    if (x === puzzle.cheese.x && y === puzzle.cheese.y) {
      best = 1 - lowest;
      return;
    }
    visited.add(indexOf(puzzle, x, y));
    for (const [dx, dy] of [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= puzzle.cols || ny >= puzzle.rows) continue;
      if (visited.has(indexOf(puzzle, nx, ny))) continue;
      const kind = cellAt(puzzle, nx, ny);
      const after = balance + (kind === CAT ? -CAT_COST : kind === CRUMB ? CRUMB_GAIN : 0);
      walk(nx, ny, after, Math.min(lowest, after));
    }
    visited.delete(indexOf(puzzle, x, y));
  };
  walk(puzzle.mouse.x, puzzle.mouse.y, 0, 0);
  return best;
}

test('an empty board needs one life', () => {
  const answer = solve(createPuzzle(4, 3));
  assert.equal(answer.lives, 1);
  assert.equal(checkPath(createPuzzle(4, 3), answer.path), null);
});

test('a cat that cannot be avoided costs three lives', () => {
  assert.equal(solve(corridor(CAT)).lives, 4);
  assert.equal(solve(corridor(CAT, CAT)).lives, 7);
});

test('a crumb before a cat helps pay for it', () => {
  assert.equal(solve(corridor(CRUMB, CAT)).lives, 3);
  assert.equal(solve(corridor(CAT, CRUMB)).lives, 4);
});

test('a crumb is never eaten twice by stepping off it and back on', () => {
  const answer = solve(corridor(CRUMB, CAT));
  assert.deepEqual(
    answer.path.map((square) => square.x),
    [0, 1, 2, 3]
  );
});

test('the mouse walks round a cat when there is a way round', () => {
  const puzzle = createPuzzle(3, 2);
  puzzle.cells[indexOf(puzzle, 1, 0)] = CAT;
  puzzle.cells[indexOf(puzzle, 2, 0)] = CAT;
  assert.equal(solve(puzzle).lives, 1);
});

test('the mouse takes a longer way to pick up crumbs before a cat', () => {
  // m . c      the cheese is behind a wall of cats; the crumbs are out of the way
  // o o C      (o crumb, C cat, c cheese is bottom right)
  // . C x
  const puzzle = createPuzzle(3, 3);
  puzzle.cells[indexOf(puzzle, 0, 1)] = CRUMB;
  puzzle.cells[indexOf(puzzle, 1, 1)] = CRUMB;
  puzzle.cells[indexOf(puzzle, 2, 1)] = CAT;
  puzzle.cells[indexOf(puzzle, 1, 2)] = CAT;
  const answer = solve(puzzle);
  assert.equal(answer.lives, 2);
  assert.equal(answer.lives, fewestLivesByTryingEveryPath(puzzle));
});

test('on random boards the path is legal and the lives are exactly what it needs', () => {
  const random = seededRandom(7);
  for (let i = 0; i < 200; i++) {
    const puzzle = createPuzzle(7, 6);
    randomize(puzzle, { cats: 14, crumbs: 8, moveTokens: i % 2 === 1 }, random);
    const answer = solve(puzzle);
    assert.equal(checkPath(puzzle, answer.path), null);
    assert.equal(answer.lives, evaluatePath(puzzle, answer.path).lives);
  }
});

// The search is quick but not perfect: now and then a path with fewer lives
// exists. These numbers are quoted in the blog post, so a change to the solver
// that moves them should change the post too.
test('against every path on 500 small boards: never too low, and right on most', () => {
  const random = seededRandom(2026);
  let right = 0;
  let furthestOff = 0;
  for (let i = 0; i < 500; i++) {
    const puzzle = createPuzzle(5, 5);
    randomize(puzzle, { cats: 9, crumbs: 5 }, random);
    const found = solve(puzzle).lives;
    const best = fewestLivesByTryingEveryPath(puzzle);
    assert.ok(found >= best);
    if (found === best) right++;
    furthestOff = Math.max(furthestOff, found - best);
  }
  assert.equal(right, 478);
  assert.equal(furthestOff, 2);
});

test('a board of the largest size is solved quickly', () => {
  const puzzle = createPuzzle(30, 30);
  randomize(puzzle, { cats: 300, crumbs: 150 }, seededRandom(1));
  const started = Date.now();
  const answer = solve(puzzle);
  assert.equal(checkPath(puzzle, answer.path), null);
  assert.ok(Date.now() - started < 2000);
});
