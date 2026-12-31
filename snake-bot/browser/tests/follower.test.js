// The follower, checked on made-up positions of the eyes. Run with:  node --test

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Follower } from '../src/follower.js';
import { DOWN, LEFT, RIGHT, UP } from '../src/planner.js';

const at = (x, y) => ({ x, y });

// The snake as it waits at the start: its head on (3, 7), facing right, and drawn a little into (4, 7).
const atRest = () => new Follower(at(3.55, 7.45), [at(1, 7), at(2, 7), at(3, 7), at(4, 7)]);

function afterMoves(count, direction, apples = []) {
  const follower = atRest();
  for (let move = 1; move <= count; move++) follower.move(direction, apples, move * 100);
  return follower;
}

test('the snake at rest is laid out behind its head', () => {
  const follower = atRest();
  assert.equal(follower.heading, RIGHT);
  assert.deepEqual(follower.snake, [at(3, 7), at(2, 7), at(1, 7), at(0, 7)]);
});

test('it moves one square, and grows only when it eats', () => {
  const follower = atRest();
  assert.equal(follower.move(RIGHT, [at(5, 7)], 100), false);
  assert.equal(follower.snake.length, 4);
  assert.equal(follower.move(RIGHT, [at(5, 7)], 200), true);
  assert.deepEqual(follower.snake, [at(5, 7), at(4, 7), at(3, 7), at(2, 7), at(1, 7)]);
});

test('a move is counted once the eyes are past the middle of the square', () => {
  const follower = afterMoves(1, RIGHT); // the head is now being drawn on its way to (4, 7)
  assert.equal(follower.directionMoved(at(4.6, 7.5), RIGHT, 150), null);
  assert.equal(follower.directionMoved(at(4.75, 7.5), RIGHT, 150), RIGHT);
});

test('in a U-turn, the second turn waits until the head is near the corner', () => {
  const follower = afterMoves(1, RIGHT);
  follower.move(UP, [], 200); // to (4, 6), and the next key pressed is Left
  assert.equal(follower.directionMoved(at(4.1, 7.4), LEFT, 210), null);
  assert.equal(follower.directionMoved(at(4.2, 6.6), LEFT, 290), LEFT);
});

test('a key that came too late shows as going straight on', () => {
  const follower = afterMoves(1, RIGHT);
  assert.equal(follower.directionMoved(at(4.98, 7.5), DOWN, 250), RIGHT);
});

test('while the eyes are shut it counts by the clock, but only for a few moves', () => {
  const follower = afterMoves(5, RIGHT);
  assert.equal(follower.moveTime, 100);
  assert.equal(follower.directionMoved(null, RIGHT, 590), null);
  for (const now of [620, 740, 860]) {
    assert.equal(follower.directionMoved(null, RIGHT, now), RIGHT);
    follower.move(RIGHT, [], now);
  }
  assert.equal(follower.directionMoved(null, RIGHT, 5000), null);
});

test('a crashed snake that goes on blinking does not start the clock again', () => {
  const follower = afterMoves(5, RIGHT);
  let moves = 0;
  for (let now = 600; now < 20000; now += 50) {
    const eyes = now % 1000 < 500 ? null : at(6.9, 7.5); // blinking, on the square it crashed on
    if (!follower.directionMoved(eyes, RIGHT, now)) continue;
    follower.move(RIGHT, [], now);
    moves++;
  }
  assert.ok(moves <= 3, `${moves} moves were counted`);
});

test('eyes far from where the head should be are not believed', () => {
  assert.equal(afterMoves(1, RIGHT).directionMoved(at(12, 7.5), RIGHT, 150), null);
});

test('a snake drawn two squares longer than the list, on two moves running, makes the list longer', () => {
  const follower = atRest();
  const tail = follower.snake.at(-1);
  const behind = [1, 2].map((steps) => ({
    x: tail.x - steps * follower.heading.x,
    y: tail.y - steps * follower.heading.y,
  }));
  const drawnOn = [...follower.snake, ...behind];
  assert.equal(follower.measure(drawnOn), 0, 'once is not believed');
  assert.equal(follower.measure(drawnOn), 1, 'twice is, and one square of doubt is left');
  assert.deepEqual(follower.snake.at(-1), behind[0]);
});
