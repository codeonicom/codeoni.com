import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CAT,
  CRUMB,
  EMPTY,
  WALL,
  canReachCheese,
  capacity,
  checkPath,
  countOf,
  createPuzzle,
  evaluatePath,
  indexOf,
  randomize,
  resize,
  samePoint,
  setCount,
  setWalls,
} from '../../../Source/assets/lab/cat-and-crumbs/puzzle.js';

// A 4 x 1 corridor: mouse, then the given cells, then the cheese.
function corridor(...middle) {
  const puzzle = createPuzzle(middle.length + 2, 1);
  middle.forEach((kind, i) => (puzzle.cells[i + 1] = kind));
  return puzzle;
}

const walk = (...xs) => xs.map((x) => ({ x, y: 0 }));

test('a new puzzle puts the mouse top left and the cheese bottom right', () => {
  const puzzle = createPuzzle(8, 5);
  assert.deepEqual(puzzle.mouse, { x: 0, y: 0 });
  assert.deepEqual(puzzle.cheese, { x: 7, y: 4 });
  assert.equal(countOf(puzzle, EMPTY), 40);
});

test('a path with no cats needs one life', () => {
  const result = evaluatePath(corridor(EMPTY, EMPTY), walk(0, 1, 2, 3));
  assert.equal(result.moves, 3);
  assert.equal(result.lives, 1);
});

test('each cat costs three lives and the mouse must keep one', () => {
  assert.equal(evaluatePath(corridor(CAT), walk(0, 1, 2)).lives, 4);
  assert.equal(evaluatePath(corridor(CAT, CAT), walk(0, 1, 2, 3)).lives, 7);
});

test('a crumb before a cat helps pay for it, a crumb after does not', () => {
  assert.equal(evaluatePath(corridor(CRUMB, CAT), walk(0, 1, 2, 3)).lives, 3);
  assert.equal(evaluatePath(corridor(CAT, CRUMB), walk(0, 1, 2, 3)).lives, 4);
});

test('livesAfter tracks the lives left at each step', () => {
  const result = evaluatePath(corridor(CAT, CRUMB), walk(0, 1, 2, 3));
  assert.deepEqual(result.livesAfter, [4, 1, 2, 2]);
});

test('checkPath accepts a legal walk and names what is wrong otherwise', () => {
  const puzzle = corridor(EMPTY, EMPTY);
  assert.equal(checkPath(puzzle, walk(0, 1, 2, 3)), null);
  assert.match(checkPath(puzzle, []), /empty/);
  assert.match(checkPath(puzzle, walk(1, 2, 3)), /start/);
  assert.match(checkPath(puzzle, walk(0, 1, 2)), /end/);
  assert.match(checkPath(puzzle, walk(0, 2, 3)), /one square/);
  assert.match(checkPath(corridor(EMPTY, EMPTY), walk(0, 1, 0, 1, 2, 3)), /already visited/);
  assert.match(
    checkPath(puzzle, [
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 3, y: 0 },
    ]),
    /off the grid/
  );
});

test('randomize places the asked counts and leaves the mouse and cheese clear', () => {
  const puzzle = createPuzzle(8, 5);
  randomize(puzzle, { cats: 14, crumbs: 7 });
  assert.equal(countOf(puzzle, CAT), 14);
  assert.equal(countOf(puzzle, CRUMB), 7);
  assert.equal(puzzle.cells[indexOf(puzzle, 0, 0)], EMPTY);
  assert.equal(puzzle.cells[indexOf(puzzle, 7, 4)], EMPTY);
});

test('randomize with moveTokens keeps the mouse and cheese apart and clear', () => {
  for (let i = 0; i < 50; i++) {
    const puzzle = createPuzzle(2, 2);
    randomize(puzzle, { cats: 1, crumbs: 1, moveTokens: true });
    assert.ok(!samePoint(puzzle.mouse, puzzle.cheese));
    assert.equal(puzzle.cells[indexOf(puzzle, puzzle.mouse.x, puzzle.mouse.y)], EMPTY);
    assert.equal(puzzle.cells[indexOf(puzzle, puzzle.cheese.x, puzzle.cheese.y)], EMPTY);
    assert.equal(countOf(puzzle, CAT), 1);
    assert.equal(countOf(puzzle, CRUMB), 1);
  }
});

test('setCount adds and removes without touching the rest', () => {
  const puzzle = createPuzzle(4, 4);
  setCount(puzzle, CAT, 5);
  const before = [...puzzle.cells];
  setCount(puzzle, CRUMB, 3);
  before.forEach((kind, i) => kind === CAT && assert.equal(puzzle.cells[i], CAT));
  setCount(puzzle, CAT, 2);
  assert.equal(countOf(puzzle, CAT), 2);
  assert.equal(countOf(puzzle, CRUMB), 3);
  setCount(puzzle, CAT, 99);
  assert.equal(countOf(puzzle, CAT), 11);
});

test('resize keeps what fits and keeps a cornered cheese in the corner', () => {
  const puzzle = createPuzzle(4, 4);
  puzzle.cells[indexOf(puzzle, 1, 1)] = CAT;
  puzzle.cells[indexOf(puzzle, 3, 3)] = EMPTY;
  puzzle.cells[indexOf(puzzle, 3, 0)] = CRUMB;

  const bigger = resize(puzzle, 6, 5);
  assert.deepEqual(bigger.cheese, { x: 5, y: 4 });
  assert.equal(bigger.cells[indexOf(bigger, 1, 1)], CAT);
  assert.equal(bigger.cells[indexOf(bigger, 3, 0)], CRUMB);

  const smaller = resize(puzzle, 3, 3);
  assert.deepEqual(smaller.cheese, { x: 2, y: 2 });
  assert.equal(countOf(smaller, CRUMB), 0);
  assert.equal(smaller.cells[indexOf(smaller, 1, 1)], CAT);
});

test('resize pulls a placed mouse and cheese back onto the grid without overlap', () => {
  const puzzle = createPuzzle(6, 6);
  puzzle.mouse = { x: 5, y: 2 };
  puzzle.cheese = { x: 4, y: 5 };
  const smaller = resize(puzzle, 3, 3);
  assert.ok(!samePoint(smaller.mouse, smaller.cheese));
  assert.deepEqual(smaller.mouse, { x: 0, y: 0 });
  assert.deepEqual(smaller.cheese, { x: 2, y: 2 });
});

test('checkPath refuses a path that walks into a wall', () => {
  assert.match(checkPath(corridor(EMPTY, WALL), walk(0, 1, 2, 3)), /Step 2 walks into a wall/);
});

test('canReachCheese follows a way round, and sees when there is none', () => {
  // m # .      m mouse, # wall, c cheese
  // . . c
  const puzzle = createPuzzle(3, 2);
  puzzle.cells[indexOf(puzzle, 1, 0)] = WALL;
  assert.ok(canReachCheese(puzzle));
  puzzle.cells[indexOf(puzzle, 1, 1)] = WALL;
  assert.ok(!canReachCheese(puzzle));
  puzzle.cells[indexOf(puzzle, 1, 1)] = CAT;
  assert.ok(canReachCheese(puzzle));
});

test('setCount fits walls round the cats and crumbs', () => {
  const puzzle = createPuzzle(4, 4);
  setCount(puzzle, CAT, 5);
  setCount(puzzle, CRUMB, 3);
  setCount(puzzle, WALL, 99);
  assert.equal(countOf(puzzle, CAT), 5);
  assert.equal(countOf(puzzle, CRUMB), 3);
  assert.equal(countOf(puzzle, WALL), capacity(puzzle) - 8);
  setCount(puzzle, WALL, 0);
  assert.equal(countOf(puzzle, WALL), 0);
  assert.equal(countOf(puzzle, CAT), 5);
});

test('setWalls adds and removes walls without moving the rest', () => {
  const puzzle = createPuzzle(8, 5);
  randomize(puzzle, { cats: 14, crumbs: 7 });
  const before = [...puzzle.cells];
  setWalls(puzzle, 4);
  const withFour = [...puzzle.cells];
  setWalls(puzzle, 6);
  withFour.forEach((kind, i) => kind !== EMPTY && assert.equal(puzzle.cells[i], kind));
  setWalls(puzzle, 0);
  assert.deepEqual(puzzle.cells, before);
});

test('setWalls always leaves a way through, however many walls are asked for', () => {
  for (let i = 0; i < 100; i++) {
    const puzzle = createPuzzle(6, 5);
    randomize(puzzle, { cats: 4, crumbs: 3, moveTokens: true });
    setWalls(puzzle, 99);
    assert.ok(countOf(puzzle, WALL) > 0);
    assert.ok(canReachCheese(puzzle));
  }
});

test('setWalls starts again when the walls already there cut the mouse off', () => {
  for (const target of [1, 2, 4]) {
    const puzzle = createPuzzle(5, 5);
    puzzle.cells[indexOf(puzzle, 1, 0)] = WALL;
    puzzle.cells[indexOf(puzzle, 0, 1)] = WALL;
    setWalls(puzzle, target);
    assert.equal(countOf(puzzle, WALL), target);
    assert.ok(canReachCheese(puzzle));
  }
});

test('randomize places walls that leave a way through, and none unless asked', () => {
  for (let i = 0; i < 200; i++) {
    const puzzle = createPuzzle(8, 5);
    randomize(puzzle, { cats: 14, crumbs: 7, walls: 8, moveTokens: i % 2 === 1 });
    assert.equal(countOf(puzzle, CAT), 14);
    assert.equal(countOf(puzzle, CRUMB), 7);
    assert.ok(countOf(puzzle, WALL) <= 8);
    assert.ok(canReachCheese(puzzle));
    assert.equal(puzzle.cells[indexOf(puzzle, puzzle.mouse.x, puzzle.mouse.y)], EMPTY);
    assert.equal(puzzle.cells[indexOf(puzzle, puzzle.cheese.x, puzzle.cheese.y)], EMPTY);
    randomize(puzzle, { cats: 14, crumbs: 7 });
    assert.equal(countOf(puzzle, WALL), 0);
  }
});

test('resize keeps walls that fit, but never under the mouse or the cheese', () => {
  const puzzle = createPuzzle(4, 4);
  for (const [x, y] of [
    [1, 1],
    [2, 2],
    [3, 0],
  ]) {
    puzzle.cells[indexOf(puzzle, x, y)] = WALL;
  }
  const smaller = resize(puzzle, 3, 3); // the cheese moves to 2, 2
  assert.equal(smaller.cells[indexOf(smaller, 1, 1)], WALL);
  assert.equal(smaller.cells[indexOf(smaller, 2, 2)], EMPTY);
  assert.equal(countOf(smaller, WALL), 1);
});
