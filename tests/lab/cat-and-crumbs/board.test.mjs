import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board } from '../../../Source/assets/lab/cat-and-crumbs/board.js';
import {
  CAT,
  CRUMB,
  WALL,
  createPuzzle,
  indexOf,
} from '../../../Source/assets/lab/cat-and-crumbs/puzzle.js';

function sample() {
  const puzzle = createPuzzle(3, 2);
  puzzle.cells[indexOf(puzzle, 1, 0)] = CAT;
  puzzle.cells[indexOf(puzzle, 1, 1)] = CRUMB;
  return puzzle;
}

test('the board reports size, ends and rule values', () => {
  const board = new Board(sample());
  assert.equal(board.cols, 3);
  assert.equal(board.rows, 2);
  assert.deepEqual(board.mouse, { x: 0, y: 0 });
  assert.deepEqual(board.cheese, { x: 2, y: 1 });
  assert.equal(board.catCost, 3);
  assert.equal(board.crumbGain, 1);
});

test('the board says what is on each square', () => {
  const board = new Board(sample());
  assert.equal(board.kindAt(1, 0), 'cat');
  assert.ok(board.isCat(1, 0));
  assert.ok(board.isCrumb(1, 1));
  assert.ok(board.isMouse(0, 0));
  assert.ok(board.isCheese(2, 1));
  assert.equal(board.kindAt(0, 1), 'empty');
  assert.equal(board.kindAt(9, 9), 'empty');
  assert.ok(!board.inBounds(-1, 0));
  assert.deepEqual(board.cats, [{ x: 1, y: 0 }]);
  assert.deepEqual(board.crumbs, [{ x: 1, y: 1 }]);
});

test('neighbours stay on the grid', () => {
  const board = new Board(sample());
  assert.deepEqual(board.neighbours(0, 0), [
    { x: 1, y: 0 },
    { x: 0, y: 1 },
  ]);
  assert.equal(board.neighbours(1, 0).length, 3);
});

test('the board is a snapshot a solver cannot use to change the puzzle', () => {
  const puzzle = sample();
  const board = new Board(puzzle);
  board.mouse.x = 2;
  assert.deepEqual(board.mouse, { x: 0, y: 0 });
  puzzle.cells[indexOf(puzzle, 1, 0)] = CRUMB;
  assert.ok(board.isCat(1, 0));
});

test('the board says where the walls are, and leaves them among the neighbours', () => {
  const puzzle = sample();
  puzzle.cells[indexOf(puzzle, 0, 1)] = WALL;
  const board = new Board(puzzle);
  assert.equal(board.kindAt(0, 1), 'wall');
  assert.ok(board.isWall(0, 1));
  assert.ok(!board.isWall(1, 0));
  assert.ok(!board.isWall(-1, 0));
  assert.deepEqual(board.walls, [{ x: 0, y: 1 }]);
  assert.equal(board.neighbours(0, 0).length, 2);
});
