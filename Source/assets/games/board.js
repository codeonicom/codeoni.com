// What the game boards are made of, and moving round them with the keyboard.
// Shared by game-table.js and, through its toolkit, the three rules files.
//
// A board is one stop for the Tab key. The arrow keys move between its buttons,
// Home and End go to the ends of a row (with Ctrl, of the board), and Enter or
// Space presses the button, as on any button.
export const PLAYER_ONE = 1; // the visitor, or the first of two players
export const PLAYER_TWO = 2; // Oni, or the second of two players

const BOARD_KEYS = ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];

let tabStop = null; // { row, column } of the one button that Tab reaches
let goalColumn = null; // the column that Up and Down keep to

export function createElement(tagName, className) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (tagName === 'button') element.type = 'button';
  return element;
}

export function createDisc(player, withoutAnimation) {
  const disc = createElement('span', 'disc' + (player === PLAYER_TWO ? ' b' : ''));
  if (withoutAnimation) disc.style.animation = 'none';
  return disc;
}

/* Where a button sits on the board, for the arrow keys. */
export function setPlace(control, row, column) {
  control.dataset.row = row;
  control.dataset.column = column;
}

/* True when saved data is a list of rows of the right size, holding only the allowed values. */
export function isGrid(grid, rows, columns, allowed) {
  return (
    Array.isArray(grid) &&
    grid.length === rows &&
    grid.every(
      (row) =>
        Array.isArray(row) &&
        row.length === columns &&
        row.every((value) => allowed.includes(value))
    )
  );
}

function controlsOn(board) {
  return Array.from(board.querySelectorAll('button'));
}

function placeOf(control) {
  return { row: Number(control.dataset.row), column: Number(control.dataset.column) };
}

/* The button Tab reaches: the one last used, or else the first that can be played. */
export function controlAtTabStop(board) {
  const controls = controlsOn(board);
  const kept = controls.find((control) => {
    const place = placeOf(control);
    return tabStop && place.row === tabStop.row && place.column === tabStop.column;
  });
  return (
    kept ||
    controls.find((control) => control.getAttribute('aria-disabled') !== 'true') ||
    controls[0]
  );
}

function setTabStop(board, chosen) {
  for (const control of controlsOn(board)) control.tabIndex = control === chosen ? 0 : -1;
  tabStop = placeOf(chosen);
}

/* After the board is drawn afresh: the same button keeps the Tab stop, and the keyboard if it had it. */
export function keepTabStop(board, hadFocus) {
  const control = controlAtTabStop(board);
  setTabStop(board, control);
  if (hadFocus) control.focus({ preventScroll: true });
}

export function forgetTabStop() {
  tabStop = null;
  goalColumn = null;
}

/* The button an arrow, Home or End key leads to from here, if there is one. */
function controlTowards(board, from, key, wholeBoard) {
  const controls = controlsOn(board);
  const place = placeOf(from);
  const sameRow = controls.filter((control) => placeOf(control).row === place.row);
  const ends = wholeBoard ? controls : sameRow;
  if (key === 'Home') return ends[0];
  if (key === 'End') return ends[ends.length - 1];
  if (key === 'ArrowLeft') return sameRow[sameRow.indexOf(from) - 1];
  if (key === 'ArrowRight') return sameRow[sameRow.indexOf(from) + 1];

  const step = key === 'ArrowDown' ? 1 : -1;
  const rows = [...new Set(controls.map((control) => placeOf(control).row))];
  const nextRow = rows[rows.indexOf(place.row) + step];
  if (goalColumn === null) goalColumn = place.column;
  const distance = (control) => Math.abs(placeOf(control).column - goalColumn);
  return controls
    .filter((control) => placeOf(control).row === nextRow)
    .sort((one, two) => distance(one) - distance(two))[0];
}

function onBoardKey(event) {
  const from = event.target.closest('button');
  if (!from || !BOARD_KEYS.includes(event.key) || event.altKey || event.metaKey) return;
  event.preventDefault();
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') goalColumn = null;
  const to = controlTowards(event.currentTarget, from, event.key, event.ctrlKey);
  if (to) to.focus();
}

export function wireBoard(board) {
  board.addEventListener('keydown', onBoardKey);
  board.addEventListener('focusin', (event) => setTabStop(board, event.target));
  board.addEventListener('pointerdown', () => {
    goalColumn = null;
  });
}
