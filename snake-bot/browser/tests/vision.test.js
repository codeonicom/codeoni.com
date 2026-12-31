// The bot's eyes, checked on pictures saved from the real game. Run with:  node --test

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { findBoard, readPicture } from '../src/vision.js';

// The files are made from PNGs by save_picture.py.
function picture(name) {
  const file = gunzipSync(readFileSync(new URL(`pictures/${name}.dots.gz`, import.meta.url)));
  return { width: file.readUInt32LE(0), height: file.readUInt32LE(4), data: file.subarray(8) };
}

function look(name) {
  const shown = picture(name);
  const board = findBoard(shown);
  const seen = readPicture(shown, board);
  return {
    board,
    ...seen,
    isOn: (x, y) => seen.snake.some((square) => square.x === x && square.y === y),
  };
}

const squareOf = ({ x, y }) => ({ x: Math.floor(x), y: Math.floor(y) });

test('the board is found and its squares counted', () => {
  const { board } = look('start');
  assert.deepEqual([board.cols, board.rows], [17, 15]);
  assert.equal(Math.round(board.square), 35);
});

for (const [name, cols, rows] of [
  ['size-1', 10, 9],
  ['size-2', 24, 21],
  ['small-window', 17, 15],
]) {
  test(`the board is measured in the picture ${name}`, () => {
    const { board, eyes, apples } = look(name);
    assert.deepEqual([board.cols, board.rows], [cols, rows]);
    assert.ok(eyes);
    assert.equal(apples.length, 1);
  });
}

test('there is no board in a picture without one', () => {
  assert.equal(
    findBoard({ width: 200, height: 200, data: new Uint8ClampedArray(200 * 200 * 4).fill(255) }),
    null
  );
});

test('the start shows the head, the body and the apple', () => {
  const { eyes, apples, isOn } = look('start');
  assert.deepEqual(squareOf(eyes), { x: 3, y: 7 });
  assert.deepEqual(apples, [{ x: 12, y: 7 }]);
  assert.ok(isOn(2, 7) && isOn(3, 7));
  assert.ok(!isOn(3, 6) && !isOn(12, 7));
});

test('the head is followed round a turn', () => {
  const { eyes, isOn } = look('turning');
  assert.deepEqual(squareOf(eyes), { x: 5, y: 6 });
  assert.ok(isOn(5, 7));
});

test('a long snake is seen to the end of its thin tail, and its tongue is not an apple', () => {
  const { board, eyes, apples, snake, isOn } = look('long');
  assert.deepEqual([board.cols, board.rows], [17, 15]);
  assert.deepEqual(squareOf(eyes), { x: 15, y: 13 });
  assert.deepEqual(apples, [{ x: 16, y: 0 }]);
  assert.ok(isOn(6, 4) && isOn(7, 5), 'the last squares before the tip of the tail');
  assert.ok(snake.length >= 39);
});

test('shut eyes are not reported as eyes', () => {
  assert.equal(look('eyes-shut').eyes, null);
});
