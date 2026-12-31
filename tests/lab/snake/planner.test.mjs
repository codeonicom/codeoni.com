// The planner of the Lab's Snake, on small boards and on whole games. Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LEFT, Planner, RIGHT } from '../../../Source/assets/lab/snake/planner.js';
import { SnakeGame } from '../../../Source/assets/lab/snake/game.js';
import { seededRandom } from './seeded-random.mjs';

// [[2, 2], [1, 2]] as squares.
const squares = (pairs) => pairs.map(([x, y]) => ({ x, y }));
const STRAIGHT = squares([
  [2, 2],
  [1, 2],
  [0, 2],
]);
// A snake curled in a 2 by 2 ring: the only way on is where the tail is now.
const CURLED = squares([
  [0, 0],
  [0, 1],
  [1, 1],
  [1, 0],
]);

// Plays a game to its end. `onMove` is given the game and the time the move took to choose, after each move.
function playOut(cols, rows, seed, onMove = () => {}) {
  const planner = new Planner(cols, rows);
  const game = new SnakeGame(cols, rows, seededRandom(seed));
  while (!game.ending) {
    const from = performance.now();
    const { move } = planner.think(game.snake, game.apple);
    const time = performance.now() - from;
    game.move(move);
    game.stopIfCircling();
    onMove(game, time);
  }
  return game;
}

test('it goes straight for an apple in the open', () => {
  const thought = new Planner(6, 6).think(STRAIGHT, { x: 5, y: 2 });
  assert.equal(thought.move, RIGHT);
  assert.equal(thought.choice, 'eat');
  assert.deepEqual(thought.way, [RIGHT, RIGHT, RIGHT]);
});

test('it never turns back onto its own neck', () => {
  assert.notEqual(new Planner(6, 6).think(STRAIGHT, { x: 0, y: 2 }).move, LEFT);
});

test('it may step onto the square the tail is leaving', () => {
  assert.equal(new Planner(2, 2).think(CURLED, null).move, RIGHT);
});

test('with a spare move it waits one more move for the tail', () => {
  assert.equal(new Planner(2, 2, 1).think(CURLED, null).move, null);
});

test('it refuses a shortest way that would trap it', () => {
  // The apple is in a dead end one square wide, walled by the snake's own
  // body. The shortest way in is one step, and there is no way back out.
  const planner = new Planner(4, 3);
  const snake = squares([
    [1, 1],
    [1, 2],
    [2, 2],
    [3, 2],
    [3, 1],
    [3, 0],
    [2, 0],
    [1, 0],
    [0, 0],
  ]);
  const apple = { x: 2, y: 1 };
  assert.deepEqual(planner.shortestWay(snake, apple), [RIGHT]);
  assert.equal(planner.canReachTail(planner.afterWalking(snake, [RIGHT], true)), false);
  assert.deepEqual(planner.think(snake, apple), { move: LEFT, choice: 'wait', way: [RIGHT] });
});

test('no move is given when the snake is boxed in', () => {
  const snake = squares([
    [0, 0],
    [1, 0],
    [2, 0],
  ]);
  assert.equal(new Planner(3, 1).think(snake, null).move, null);
});

test('through the first 600 moves of a game the tail stays in reach', () => {
  // True of this game, not of every game: the gap named at the top of planner.js can open sooner.
  const planner = new Planner(17, 15);
  const game = new SnakeGame(17, 15, seededRandom(2));
  for (let i = 0; i < 600; i++) {
    game.move(planner.think(game.snake, game.apple).move);
    assert.equal(game.ending, null);
    assert.ok(planner.canReachTail(game.snake), 'after move ' + game.moves);
  }
});

test('most games it is boxed in end after waiting on the square the apple is on', () => {
  // The gap named at the top of planner.js.
  const planner = new Planner(8, 7);
  const lastAppleBy = { eat: 0, wait: 0, room: 0 }; // which rule ate the last apple of each game it was boxed in
  for (let seed = 1; seed <= 60; seed++) {
    const game = new SnakeGame(8, 7, seededRandom(seed));
    let last = null;
    while (!game.ending) {
      const { move, choice } = planner.think(game.snake, game.apple);
      const eatenBefore = game.eaten;
      game.move(move);
      game.stopIfCircling();
      if (game.eaten > eatenBefore) last = choice;
    }
    if (game.ending === 'boxed') lastAppleBy[last]++;
  }
  assert.ok(
    lastAppleBy.wait > 4 * (lastAppleBy.eat + lastAppleBy.room),
    JSON.stringify(lastAppleBy)
  );
});

test('every move is legal: a game ends full, circling or with no move left, never in a crash', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const { ending } = playOut(8, 7, seed);
    assert.ok(['full', 'circling', 'boxed'].includes(ending), 'seed ' + seed + ': ' + ending);
  }
});

test('on the usual board it eats most of the apples there are, and thinks quickly', (t) => {
  // 17 by 15 is 255 squares and the snake starts 4 long, so 251 apples fill it.
  let slowest = 0;
  const games = [1, 2, 3, 4].map((seed) =>
    playOut(17, 15, seed, (_, time) => (slowest = Math.max(slowest, time)))
  );
  const average = games.reduce((sum, game) => sum + game.eaten, 0) / games.length;
  t.diagnostic(`average ${average} apples, slowest move ${slowest.toFixed(2)} ms`);
  for (const game of games) assert.ok(!['wall', 'self'].includes(game.ending), game.ending);
  assert.ok(average >= 150, 'average ' + average);
  assert.ok(slowest < 50, slowest + ' ms'); // it takes a few; the rest is room for a busy computer
});

test('the post quotes the planner as it is', () => {
  const read = (path) =>
    readFileSync(new URL('../../../Source/assets/' + path, import.meta.url), 'utf8');
  const planner = read('lab/snake/planner.js').replaceAll(/^ +/gm, '');
  const post = read('pages/post-snake-bot.html');
  const quotes = [...post.matchAll(/<pre data-file="lab \/ snake[^>]*><code>(.*?)<\/code>/gs)];
  assert.equal(quotes.length, 2);
  for (const [, quote] of quotes) {
    const code = quote.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
    assert.ok(planner.includes(code.replaceAll(/^ +/gm, '')), code);
  }
});
