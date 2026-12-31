// Everything the bot does to the web page: finds the game on it, takes its
// picture, presses its Play button and presses the arrow keys.

import { findBoard } from './vision.js';
import { DOWN, LEFT, RIGHT, UP } from './planner.js';

const KEYS = new Map([
  [UP, { key: 'ArrowUp', keyCode: 38 }],
  [DOWN, { key: 'ArrowDown', keyCode: 40 }],
  [LEFT, { key: 'ArrowLeft', keyCode: 37 }],
  [RIGHT, { key: 'ArrowRight', keyCode: 39 }],
]);

// The canvas the game is drawn on and the board drawn on it: { canvas, board }.
// Returns null when no canvas on the page shows a board the bot can read.
export function findGame() {
  for (const canvas of document.querySelectorAll('canvas')) {
    const picture = takePicture(canvas);
    const board = picture && findBoard(picture);
    if (board) return { canvas, board };
  }
  return null;
}

// The dots of a canvas, or null when it has none or the page does not let them be read.
export function takePicture(canvas) {
  if (canvas.width === 0 || canvas.height === 0) return null;
  try {
    return canvas.getContext('2d')?.getImageData(0, 0, canvas.width, canvas.height) ?? null;
  } catch {
    return null;
  }
}

// The Play button on the card shown before a game and after one, or null while a game is on.
export function findPlayButton() {
  const buttons = [...document.querySelectorAll('[role="button"][aria-label="Play"]')];
  return (
    buttons.find((button) =>
      button.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    ) ?? null
  );
}

export function pressKey(direction) {
  const { key, keyCode } = KEYS.get(direction);
  document.dispatchEvent(
    new KeyboardEvent('keydown', { key, code: key, keyCode, which: keyCode, bubbles: true })
  );
}
