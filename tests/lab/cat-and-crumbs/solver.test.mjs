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
  EMPTY,
  WALL,
  canReachCheese,
  cellAt,
  checkPath,
  createPuzzle,
  evaluatePath,
  indexOf,
  randomize,
  setCount,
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

// The fewest moves from the mouse to the cheese.
function fewestMoves({ mouse, cheese }) {
  return Math.abs(mouse.x - cheese.x) + Math.abs(mouse.y - cheese.y);
}

// The same when there may be walls to go round, or Infinity when there is no way.
function fewestMovesRoundWalls(puzzle) {
  const moves = new Map([[indexOf(puzzle, puzzle.mouse.x, puzzle.mouse.y), 0]]);
  // A Map can be added to while it is read, so this visits each square once, nearest first.
  for (const [index, count] of moves) {
    const x = index % puzzle.cols;
    const y = Math.floor(index / puzzle.cols);
    if (x === puzzle.cheese.x && y === puzzle.cheese.y) return count;
    for (const [nx, ny] of [
      [x, y - 1],
      [x + 1, y],
      [x, y + 1],
      [x - 1, y],
    ]) {
      if (nx < 0 || ny < 0 || nx >= puzzle.cols || ny >= puzzle.rows) continue;
      const next = indexOf(puzzle, nx, ny);
      if (puzzle.cells[next] !== WALL && !moves.has(next)) moves.set(next, count + 1);
    }
  }
  return Infinity;
}

// The true fewest lives, found by walking every path that visits no square twice
// and takes no more than `mostMoves` moves.
function fewestLivesByTryingEveryPath(puzzle, mostMoves = Infinity) {
  let best = Infinity;
  const visited = new Set();
  const walk = (x, y, balance, lowest) => {
    if (1 - lowest >= best || visited.size > mostMoves) return;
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
      if (kind === WALL) continue;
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

test('a crumb next to the cheese still needs one life, not none', () => {
  const { lives, writes } = solve(corridor(CRUMB));
  assert.equal(lives, 1);
  assert.deepEqual(
    writes.map((write) => write.lives),
    [1, 1, 1]
  );
});

test('the mouse walks round a cat when the way round is no longer', () => {
  const puzzle = createPuzzle(3, 2);
  puzzle.cells[indexOf(puzzle, 1, 0)] = CAT;
  puzzle.cells[indexOf(puzzle, 2, 0)] = CAT;
  assert.equal(solve(puzzle).lives, 1);
});

test('the mouse does not take a longer way, even to save lives', () => {
  // m C c      m mouse, C cat, c cheese
  // . . .
  const puzzle = createPuzzle(3, 2);
  puzzle.cheese = { x: 2, y: 0 };
  puzzle.cells[indexOf(puzzle, 1, 0)] = CAT;
  const answer = solve(puzzle);
  assert.equal(answer.path.length - 1, 2);
  assert.equal(answer.lives, 4);
  assert.equal(fewestLivesByTryingEveryPath(puzzle), 1);
});

test('of the shortest paths, the mouse takes the one that needs the fewest lives', () => {
  // m o .      m mouse, o crumb, C cat, c cheese
  // . C C      every shortest path meets a cat, and one eats a crumb first
  // C . c
  const puzzle = createPuzzle(3, 3);
  puzzle.cells[indexOf(puzzle, 1, 0)] = CRUMB;
  puzzle.cells[indexOf(puzzle, 1, 1)] = CAT;
  puzzle.cells[indexOf(puzzle, 2, 1)] = CAT;
  puzzle.cells[indexOf(puzzle, 0, 2)] = CAT;
  const answer = solve(puzzle);
  assert.equal(answer.lives, 3);
  assert.deepEqual(answer.path[1], { x: 1, y: 0 });
});

test('a square offered two numbers by the ring before it keeps the lower', () => {
  // m C        the cat's square offers the mouse 4, the empty one offers her 1
  // . c
  for (const cat of [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
  ]) {
    const puzzle = createPuzzle(2, 2);
    puzzle.cells[indexOf(puzzle, cat.x, cat.y)] = CAT;
    const answer = solve(puzzle);
    assert.equal(answer.lives, 1);
    assert.notDeepEqual(answer.path[1], cat);
  }
});

test('the writes replay the search, from the cheese to the mouse', () => {
  const random = seededRandom(11);
  for (let i = 0; i < 50; i++) {
    const puzzle = createPuzzle(6, 5);
    randomize(puzzle, { cats: 10, crumbs: 6, moveTokens: true }, random);
    const { lives, path, writes } = solve(puzzle);
    assert.deepEqual(writes[0], { square: puzzle.cheese, lives: 1, nextStep: null });

    // Every other number comes from a square that already has one.
    const numbers = new Map();
    for (const { square, lives, nextStep } of writes) {
      if (nextStep) assert.ok(numbers.has(indexOf(puzzle, nextStep.x, nextStep.y)));
      const index = indexOf(puzzle, square.x, square.y);
      assert.ok(!(numbers.get(index) <= lives), 'a square is only written again to lower it');
      numbers.set(index, lives);
    }
    assert.equal(numbers.get(indexOf(puzzle, puzzle.mouse.x, puzzle.mouse.y)), lives);
    assert.ok(path.every((square) => numbers.has(indexOf(puzzle, square.x, square.y))));
  }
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

test('on random boards no shortest path needs fewer lives', () => {
  const random = seededRandom(5);
  for (let i = 0; i < 200; i++) {
    const puzzle = createPuzzle(6, 5);
    randomize(puzzle, { cats: 10, crumbs: 6, moveTokens: i % 2 === 1 }, random);
    const answer = solve(puzzle);
    assert.equal(answer.path.length - 1, fewestMoves(puzzle));
    assert.equal(answer.lives, fewestLivesByTryingEveryPath(puzzle, fewestMoves(puzzle)));
  }
});

// The search is quick but not perfect: it only looks at the shortest paths, and
// a longer one may need fewer lives. These numbers are quoted in the blog post, so a change to the solver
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
  assert.equal(right, 414);
  assert.equal(furthestOff, 4);
});

test('a board of the largest size is solved quickly', () => {
  const puzzle = createPuzzle(30, 30);
  randomize(puzzle, { cats: 300, crumbs: 150 }, seededRandom(1));
  const started = Date.now();
  const answer = solve(puzzle);
  assert.equal(checkPath(puzzle, answer.path), null);
  assert.ok(Date.now() - started < 2000);
});

test('the mouse goes round a wall', () => {
  // m # c      m mouse, # wall, c cheese
  // . . .
  const puzzle = createPuzzle(3, 2);
  puzzle.cheese = { x: 2, y: 0 };
  puzzle.cells[indexOf(puzzle, 1, 0)] = WALL;
  const answer = solve(puzzle);
  assert.equal(answer.lives, 1);
  assert.deepEqual(answer.path, [
    { x: 0, y: 0 },
    { x: 0, y: 1 },
    { x: 1, y: 1 },
    { x: 2, y: 1 },
    { x: 2, y: 0 },
  ]);
});

test('when walls cut the mouse off there is no path, and the search so far is kept', () => {
  const { lives, path, writes } = solve(corridor(EMPTY, WALL, CAT));
  assert.equal(lives, null);
  assert.equal(path, null);
  assert.deepEqual(
    writes.map((write) => [write.square.x, write.lives]),
    [
      [4, 1],
      [3, 4],
    ]
  );
  assert.equal(solve(corridor(WALL)).writes.length, 1); // the cheese's own number
});

test('on random walled boards the path is legal, as short as can be, and scored honestly', () => {
  const random = seededRandom(13);
  for (let i = 0; i < 300; i++) {
    const puzzle = createPuzzle(7, 6);
    randomize(puzzle, { cats: 10, crumbs: 6, walls: 12, moveTokens: i % 2 === 1 }, random);
    const { lives, path, writes } = solve(puzzle);
    assert.equal(checkPath(puzzle, path), null); // which also refuses a wall
    assert.equal(path.length - 1, fewestMovesRoundWalls(puzzle));
    assert.equal(lives, evaluatePath(puzzle, path).lives);
    assert.ok(writes.every(({ square }) => cellAt(puzzle, square.x, square.y) !== WALL));
  }
});

test('against every path on small walled boards: never too low, and no path only when there is none', () => {
  const random = seededRandom(17);
  let cutOff = 0;
  for (let i = 0; i < 300; i++) {
    const puzzle = createPuzzle(5, 5);
    randomize(puzzle, { cats: 6, crumbs: 4 }, random);
    setCount(puzzle, WALL, 6, random); // placed blindly, so some of these cut the mouse off
    const answer = solve(puzzle);
    const best = fewestLivesByTryingEveryPath(puzzle);
    assert.equal(answer.path !== null, canReachCheese(puzzle));
    if (answer.path === null) {
      assert.equal(best, Infinity);
      cutOff++;
      continue;
    }
    assert.ok(answer.lives >= best);
    const shortest = fewestLivesByTryingEveryPath(puzzle, fewestMovesRoundWalls(puzzle));
    assert.equal(answer.lives, shortest);
  }
  assert.ok(cutOff > 0 && cutOff < 300);
});
