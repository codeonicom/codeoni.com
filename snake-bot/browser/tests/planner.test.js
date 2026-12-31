// The planner, checked on small boards and on whole practice games. Run with:  node --test

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DOWN, LEFT, Planner, RIGHT, UP, isSame, stepFrom } from '../src/planner.js';

const at = (x, y) => ({ x, y });
const snakeOf = (...squares) => squares.map(([x, y]) => at(x, y));

// Plays a plain Snake game in memory and returns the apples eaten and how the game ended.
function practise(planner, applesAtOnce, mostMoves, random) {
  let snake = snakeOf([3, 1], [2, 1], [1, 1], [0, 1]);
  const apples = [];
  let eaten = 0;
  let movesWithoutApple = 0;
  for (let moves = 0; moves < mostMoves; moves++) {
    addApples(planner, snake, apples, applesAtOnce, random);
    if (apples.length === 0) return { eaten, ending: 'board full' };
    const move = planner.nextMove(snake, apples, movesWithoutApple++);
    if (!move) return { eaten, ending: 'no move left' };
    const head = stepFrom(snake[0], move);
    const ate = apples.findIndex((apple) => isSame(apple, head));
    if (ate >= 0) {
      apples.splice(ate, 1);
      eaten++;
      movesWithoutApple = 0;
    } else snake = snake.slice(0, -1);
    assert.ok(planner.isOnBoard(head), 'the snake left the board');
    assert.ok(!snake.some((square) => isSame(square, head)), 'the snake ran into itself');
    snake = [head, ...snake];
  }
  return { eaten, ending: 'out of moves' };
}

function addApples(planner, snake, apples, wanted, random) {
  const taken = [...snake, ...apples];
  const free = [];
  for (let y = 0; y < planner.rows; y++)
    for (let x = 0; x < planner.cols; x++)
      if (!taken.some((square) => isSame(square, at(x, y)))) free.push(at(x, y));
  while (apples.length < wanted && free.length > 0)
    apples.push(...free.splice(Math.floor(random() * free.length), 1));
}

// The same "random" numbers every time, so that a test that passes once always passes.
function numbersFrom(seed) {
  let last = seed;
  return () => {
    last = (last * 48271) % 2147483647;
    return last / 2147483647;
  };
}

test('it goes straight for an apple in the open', () => {
  assert.equal(new Planner(6, 6).nextMove(snakeOf([2, 2], [1, 2], [0, 2]), [at(5, 2)]), RIGHT);
});

test('it goes for the nearest of several apples', () => {
  assert.equal(
    new Planner(9, 9).nextMove(snakeOf([4, 4], [3, 4], [2, 4]), [at(8, 4), at(4, 6)]),
    DOWN
  );
});

test('it never turns back onto its own neck', () => {
  assert.notEqual(new Planner(6, 6).nextMove(snakeOf([2, 2], [1, 2], [0, 2]), [at(0, 2)]), LEFT);
});

test('it steps onto the square the tail is leaving when that is the only way on', () => {
  const curled = snakeOf([0, 0], [0, 1], [1, 1], [1, 0]);
  assert.equal(new Planner(2, 2).nextMove(curled, []), RIGHT);
  assert.equal(new Planner(2, 2, 1).nextMove(curled, []), RIGHT);
});

test('with a spare move asked for, it keeps off the tail while there is another way', () => {
  const curled = snakeOf([1, 1], [1, 2], [2, 2], [2, 1]);
  assert.notEqual(new Planner(5, 5, 1).nextMove(curled, []), RIGHT);
});

test('it says so when every move is fatal', () => {
  assert.equal(new Planner(3, 1).nextMove(snakeOf([0, 0], [1, 0], [2, 0]), []), null);
});

test('it refuses a shortest way that would trap it', () => {
  // The apple is in a dead end one square wide, walled by the snake's own body.
  const planner = new Planner(4, 3);
  const snake = snakeOf([1, 1], [1, 2], [2, 2], [3, 2], [3, 1], [3, 0], [2, 0], [1, 0], [0, 0]);
  const apples = [at(2, 1)];
  assert.deepEqual(planner.shortestWay(snake, apples[0]), [RIGHT]);
  assert.equal(planner.nextMove(snake, apples), LEFT);
});

test('walking over apples makes the snake longer by one for each', () => {
  const walked = new Planner(9, 9).afterWalking(
    snakeOf([1, 1], [0, 1]),
    [RIGHT, RIGHT, UP],
    [at(2, 1), at(3, 1)]
  );
  assert.deepEqual(walked, snakeOf([3, 0], [3, 1], [2, 1], [1, 1]));
});

for (const [cols, rows, applesAtOnce, fewest] of [
  [17, 15, 1, 200],
  [10, 9, 1, 70],
  [17, 15, 3, 200],
]) {
  test(`practice games on ${cols} by ${rows} with ${applesAtOnce} at once go well`, () => {
    for (const seed of [1, 2, 3]) {
      const { eaten, ending } = practise(
        new Planner(cols, rows, 1),
        applesAtOnce,
        30000,
        numbersFrom(seed)
      );
      assert.notEqual(ending, 'out of moves', 'the snake circled for ever');
      assert.ok(eaten >= fewest, `only ${eaten} eaten: ${ending}`);
    }
  });
}
