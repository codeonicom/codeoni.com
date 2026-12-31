// The rules of the Lab's Snake, its best scores and its sentences. Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOWN, LEFT, RIGHT, UP } from '../../../Source/assets/lab/snake/planner.js';
import { MAX_SIZE, MIN_SIZE, SnakeGame } from '../../../Source/assets/lab/snake/game.js';
import { bestOn, noteScore } from '../../../Source/assets/lab/snake/best-scores.js';
import { endingFor, reasonFor } from '../../../Source/assets/lab/snake/words.js';
import { seededRandom } from './seeded-random.mjs';

const newGame = (cols = 17, rows = 15) => new SnakeGame(cols, rows, seededRandom(1));
const moveTimes = (game, direction, times) => {
  for (let i = 0; i < times; i++) game.move(direction);
};

test('a game starts with a snake of four on the middle row, and the apple ahead of it', () => {
  const game = newGame();
  assert.deepEqual(game.snake, [
    { x: 3, y: 7 },
    { x: 2, y: 7 },
    { x: 1, y: 7 },
    { x: 0, y: 7 },
  ]);
  assert.deepEqual(game.apple, { x: 12, y: 7 });
});

test('on every size of board the apple starts on a free square', () => {
  for (let cols = MIN_SIZE; cols <= MAX_SIZE; cols++) {
    const game = newGame(cols, MIN_SIZE);
    assert.ok(!game.isSnake(game.apple), cols + ' wide');
  }
});

test('a move takes the head on and the tail with it', () => {
  const game = newGame();
  game.move(UP);
  assert.deepEqual(game.snake[0], { x: 3, y: 6 });
  assert.deepEqual(game.snake.at(-1), { x: 1, y: 7 });
  assert.equal(game.snake.length, 4);
  assert.equal(game.moves, 1);
});

test('an apple makes the snake one longer, and another appears on a free square', () => {
  const game = newGame();
  moveTimes(game, RIGHT, 9);
  assert.equal(game.eaten, 1);
  assert.equal(game.snake.length, 5);
  assert.ok(!game.isSnake(game.apple));
});

test('the wall and its own body end the game, and nothing moves after that', () => {
  const intoWall = newGame();
  moveTimes(intoWall, UP, 8);
  assert.equal(intoWall.ending, 'wall');
  assert.equal(intoWall.moves, 7);
  intoWall.move(RIGHT);
  assert.equal(intoWall.moves, 7);

  const intoItself = newGame();
  intoItself.move(LEFT);
  assert.equal(intoItself.ending, 'self');
});

test('the head may follow onto the square the tail is leaving', () => {
  const game = newGame();
  for (const direction of [UP, LEFT, DOWN, RIGHT, UP]) game.move(direction);
  assert.equal(game.ending, null);
});

test('no direction means no move left', () => {
  const game = newGame();
  game.move(null);
  assert.equal(game.ending, 'boxed');
});

test('the last free square wins the game', () => {
  const game = newGame(6, 6);
  // The snake fills the board but for one corner, up and down the columns, with its head beside the apple.
  const squares = [];
  for (let x = 0; x < 6; x++)
    for (let i = 0; i < 6; i++) squares.push({ x, y: x % 2 === 0 ? i : 5 - i });
  [game.apple, ...game.snake] = squares;
  game.move(UP);
  assert.equal(game.ending, 'full');
  assert.equal(game.apple, null);
  assert.equal(game.snake.length, 36);
});

test('coming back to the same position with the apple untouched is going in circles', () => {
  const game = newGame();
  for (const direction of [UP, LEFT, DOWN, RIGHT, UP, LEFT]) {
    assert.equal(game.ending, null);
    game.move(direction);
    game.stopIfCircling();
  }
  assert.equal(game.ending, 'circling');
});

test('the best score is kept for each size of board and each driver, without storage too', () => {
  assert.deepEqual(bestOn(17, 15), { bot: 0, you: 0 });
  noteScore(17, 15, 'bot', 30);
  noteScore(17, 15, 'bot', 12);
  noteScore(17, 15, 'you', 9);
  assert.deepEqual(bestOn(17, 15), { bot: 30, you: 9 });
  assert.deepEqual(bestOn(8, 8), { bot: 0, you: 0 });
});

test('each choice of the planner has its reason', () => {
  const way = [RIGHT, RIGHT];
  assert.match(reasonFor({ move: RIGHT, choice: 'eat', way }, false), /^Going .* 2 moves,/);
  assert.match(reasonFor({ move: RIGHT, choice: 'eat', way: [RIGHT] }, true), / 1 move,/);
  assert.match(reasonFor({ move: UP, choice: 'wait', way }, false), /^Not yet/);
  assert.match(reasonFor({ move: UP, choice: 'wait', way: null }, false), /^No way/);
  assert.match(reasonFor({ move: UP, choice: 'wait', way }, true), /led over the apple/);
  assert.match(reasonFor({ move: UP, choice: 'room', way: null }, false), /^No safe move/);
  assert.match(reasonFor({ move: null, choice: 'room', way: null }, false), /^No move left/);
});

test('the ending says why, and compares the visitor with the bot', () => {
  const over = (ending, eaten) => ({ ending, eaten, moves: 40 });
  assert.match(endingFor(over('full', 251), 'bot', 0), /The bot won, with 251 apples in 40 moves/);
  assert.match(endingFor(over('boxed', 1), 'bot', 0), /boxed in after 1 apple:/);
  assert.match(endingFor(over('circling', 8), 'bot', 0), /in circles/);
  assert.match(endingFor(over('wall', 8), 'you', 0), /the wall after 8 apples\. Let the bot play/);
  assert.match(endingFor(over('self', 8), 'you', 7), /beats the bot, whose best here is 7/);
  assert.match(endingFor(over('self', 8), 'you', 8), /equals/);
  assert.match(endingFor(over('self', 8), 'you', 90), /best here is 90/);
});
