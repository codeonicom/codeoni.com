// Moving round a game board with the keyboard, and which button Tab reaches. Run with:  npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  controlAtTabStop,
  forgetTabStop,
  keepTabStop,
  wireBoard,
} from '../Source/assets/games/board.js';

/* A board of buttons at the given [row, column] places, as far as board.js uses one. */
function boardOf(places, unplayable = []) {
  const listeners = {};
  const board = {
    focused: null,
    addEventListener: (name, listener) => (listeners[name] = listener),
    querySelectorAll: () => board.buttons,
    buttons: places.map(([row, column]) => {
      const button = {
        name: row + ',' + column,
        dataset: { row: String(row), column: String(column) },
        tabIndex: 0,
        getAttribute: () => (unplayable.includes(row + ',' + column) ? 'true' : null),
        closest: () => button,
        focus() {
          board.focused = button;
          listeners.focusin({ target: button });
        },
      };
      return button;
    }),
  };
  board.press = (key, ctrlKey = false) => {
    let isPrevented = false;
    listeners.keydown({
      key,
      ctrlKey,
      target: board.focused,
      currentTarget: board,
      preventDefault: () => (isPrevented = true),
    });
    return isPrevented;
  };
  board.at = (name) => board.buttons.find((button) => button.name === name);
  board.stops = () =>
    board.buttons.filter((button) => button.tabIndex === 0).map((button) => button.name);
  wireBoard(board);
  return board;
}

/* A grid of three rows and three columns. */
const SQUARES = [0, 1, 2].flatMap((row) => [0, 1, 2].map((column) => [row, column]));
/* The lines of Dots and boxes, two boxes a side: across and upright lines on alternate rows. */
const LINES = [0, 1, 2, 3, 4].flatMap((row) =>
  (row % 2 ? [0, 2, 4] : [1, 3]).map((column) => [row, column])
);

beforeEach(forgetTabStop);

/* Presses the keys one by one and says where each leaves the keyboard. */
function walk(board, keys) {
  return keys.map((key) => {
    board.press(key);
    return board.focused.name;
  });
}

test('one button takes Tab: at first the first that can be played', () => {
  const board = boardOf(SQUARES, ['0,0', '0,1']);
  keepTabStop(board, false);
  assert.deepEqual(board.stops(), ['0,2']);
  assert.equal(board.focused, null);
});

test('with nothing to play, Tab reaches the first button', () => {
  const board = boardOf([[0, 0], [0, 1]], ['0,0', '0,1']); // prettier-ignore
  assert.equal(controlAtTabStop(board).name, '0,0');
});

test('the Tab stop follows the keyboard and stays through a redraw', () => {
  const board = boardOf(SQUARES);
  keepTabStop(board, false);
  board.at('1,2').focus();
  assert.deepEqual(board.stops(), ['1,2']);
  const redrawn = boardOf(SQUARES);
  keepTabStop(redrawn, true);
  assert.equal(redrawn.focused.name, '1,2');
  assert.deepEqual(redrawn.stops(), ['1,2']);
});

test('arrows move between squares and stop at the edges', () => {
  const board = boardOf(SQUARES);
  board.at('0,0').focus();
  assert.deepEqual(walk(board, ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown']), [
    '0,0',
    '0,0',
    '0,1',
    '1,1',
  ]);
  assert.deepEqual(board.stops(), ['1,1']);
});

test('Home and End go to the ends of the row, and with Ctrl of the board', () => {
  const board = boardOf(SQUARES);
  board.at('1,1').focus();
  assert.deepEqual(walk(board, ['Home', 'End']), ['1,0', '1,2']);
  board.press('Home', true);
  assert.equal(board.focused.name, '0,0');
  board.press('End', true);
  assert.equal(board.focused.name, '2,2');
});

test('Up and Down between lines keep to the column they started in', () => {
  const board = boardOf(LINES);
  board.at('1,4').focus();
  assert.deepEqual(walk(board, ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowUp', 'ArrowUp']), [
    '2,3',
    '3,4',
    '2,3',
    '1,4',
    '0,3',
  ]);
  assert.deepEqual(walk(board, ['ArrowLeft', 'ArrowDown']), ['0,1', '1,0']);
});

test('other keys are left to the browser', () => {
  const board = boardOf(SQUARES);
  board.at('1,1').focus();
  assert.equal(board.press('Tab'), false);
  assert.equal(board.press('Enter'), false);
  assert.equal(board.press('ArrowUp'), true);
});
