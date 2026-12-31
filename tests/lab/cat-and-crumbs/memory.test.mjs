import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fromSaved } from '../../../Source/assets/lab/cat-and-crumbs/memory.js';
import {
  CAT,
  WALL,
  createPuzzle,
  indexOf,
} from '../../../Source/assets/lab/cat-and-crumbs/puzzle.js';

const saved = (change = () => {}) => {
  const puzzle = createPuzzle(4, 3);
  puzzle.cells[indexOf(puzzle, 1, 0)] = CAT;
  const all = {
    puzzle,
    level: 'basic',
    yours: [
      { x: 0, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 1 },
    ],
  };
  change(all);
  return JSON.parse(JSON.stringify(all)); // as it comes back out of storage
};

test('a puzzle that was saved comes back as it was, with the path being walked', () => {
  const back = fromSaved(saved());
  assert.equal(back.level, 'basic');
  assert.equal(back.puzzle.cells[1], CAT);
  assert.equal(back.yours.length, 3);
});

test('nothing saved, or something that is not a puzzle, gives nothing', () => {
  assert.equal(fromSaved(null), null);
  assert.equal(fromSaved({}), null);
  assert.equal(fromSaved(saved((all) => all.puzzle.cells.pop())), null);
  assert.equal(fromSaved(saved((all) => (all.puzzle.cols = 400))), null);
  assert.equal(fromSaved(saved((all) => (all.puzzle.cells[2] = 'dog'))), null);
  assert.equal(fromSaved(saved((all) => (all.puzzle.cheese = { x: 0, y: 0 }))), null);
  assert.equal(fromSaved(saved((all) => (all.level = 'expert'))), null);
});

test('walls are only believed on the level that has them', () => {
  const withWall = (level) =>
    saved((all) => {
      all.level = level;
      all.puzzle.cells[indexOf(all.puzzle, 3, 0)] = WALL;
    });
  assert.equal(fromSaved(withWall('basic')), null);
  assert.equal(fromSaved(withWall('advanced')).level, 'advanced');
});

test('a path that could not have been walked is dropped, and the puzzle is kept', () => {
  const jumps = fromSaved(
    saved(
      (all) =>
        (all.yours = [
          { x: 0, y: 0 },
          { x: 2, y: 2 },
        ])
    )
  );
  assert.equal(jumps.yours, null);
  assert.equal(jumps.puzzle.cols, 4);
  const twice = [
    { x: 0, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: 0 },
  ];
  assert.equal(fromSaved(saved((all) => (all.yours = twice))).yours, null);
  const elsewhere = [
    { x: 1, y: 1 },
    { x: 1, y: 2 },
  ];
  assert.equal(fromSaved(saved((all) => (all.yours = elsewhere))).yours, null);
});
