// The rules of Dots and boxes on a 4 by 4 grid of boxes, and how Oni chooses
// her moves. Fetched by game-table.js only when the game's page is opened.
//
// A move is { direction, row, column }: the line to draw. A horizontal line
// ('h') at (row, column) is the top side of the box at that row and column;
// row 4 is the bottom edge of the board. A vertical line ('v') is the left
// side of its box; column 4 is the right edge.

const BOXES = 4; // boxes along each side of the board
const DOTS = BOXES + 1; // dots along each side
const SIDES_OF_A_BOX = 4;
const NOBODY = 0;

function pickAtRandom(list) {
  return list[Math.floor(Math.random() * list.length)];
}

export default function createDotsAndBoxes(toolkit) {
  const { PLAYER_ONE, PLAYER_TWO, createElement, resultByScore, setPlace, isGrid } = toolkit;

  let lines; // lines.h[row][column] and lines.v[row][column]: 1 when drawn, 0 when open
  let owners; // owners[row][column] is NOBODY or the player who closed that box
  let lastMove; // the newest line, so the board can mark it

  function start() {
    lines = { h: [], v: [] };
    owners = [];
    lastMove = null;
    for (let row = 0; row < DOTS; row++) lines.h.push([0, 0, 0, 0]);
    for (let row = 0; row < BOXES; row++) {
      lines.v.push([0, 0, 0, 0, 0]);
      owners.push([NOBODY, NOBODY, NOBODY, NOBODY]);
    }
  }

  /* There is always an open line until the game ends, so nobody ever has to pass. */
  function canMove() {
    return true;
  }

  /* How many of a box's four sides are drawn. */
  function sidesDrawn(row, column) {
    return (
      lines.h[row][column] +
      lines.h[row + 1][column] +
      lines.v[row][column] +
      lines.v[row][column + 1]
    );
  }

  /* The one or two boxes a line is a side of, as [row, column]. Lines on the edge touch only one. */
  function boxesTouching(move) {
    const boxes =
      move.direction === 'h'
        ? [
            [move.row - 1, move.column],
            [move.row, move.column],
          ]
        : [
            [move.row, move.column - 1],
            [move.row, move.column],
          ];
    return boxes.filter(
      ([row, column]) => row >= 0 && row < BOXES && column >= 0 && column < BOXES
    );
  }

  /* Every line not drawn yet. */
  function openLines() {
    const moves = [];
    for (let row = 0; row < DOTS; row++) {
      for (let column = 0; column < BOXES; column++) {
        if (!lines.h[row][column]) moves.push({ direction: 'h', row, column });
      }
    }
    for (let row = 0; row < BOXES; row++) {
      for (let column = 0; column < DOTS; column++) {
        if (!lines.v[row][column]) moves.push({ direction: 'v', row, column });
      }
    }
    return moves;
  }

  /* Draws the line. Returns true when it closed a box, which earns the player another turn. */
  function play(move, player) {
    lines[move.direction][move.row][move.column] = 1;
    lastMove = move;

    let closedABox = false;
    for (const [row, column] of boxesTouching(move)) {
      if (owners[row][column] === NOBODY && sidesDrawn(row, column) === SIDES_OF_A_BOX) {
        owners[row][column] = player;
        closedABox = true;
      }
    }
    return closedABox;
  }

  /* The number of boxes the player has closed. */
  function score(player) {
    let boxes = 0;
    for (const row of owners) for (const owner of row) if (owner === player) boxes++;
    return boxes;
  }

  /* null until every box is closed; then the winner, or 0 for a draw. */
  function result() {
    const one = score(PLAYER_ONE);
    const two = score(PLAYER_TWO);
    if (one + two < BOXES * BOXES) return null;
    if (one === two) return 0;
    return one > two ? PLAYER_ONE : PLAYER_TWO;
  }

  /*
   * Oni's plan, in order:
   *   1. close a box if she can;
   *   2. otherwise draw a line that does not set up a box for the visitor,
   *      which means not adding the third side to any box;
   *   3. otherwise give away as few boxes as possible.
   * When several lines are equally good she picks one at random.
   * When she goes easy she skips steps 2 and 3: any open line will do.
   */
  function oniMove(goesEasy) {
    const open = openLines();
    /* How many boxes beside this line already have this many sides drawn. */
    const boxesWithSides = (move, sides) =>
      boxesTouching(move).filter(([row, column]) => sidesDrawn(row, column) === sides).length;

    const closesABox = open.filter((move) => boxesWithSides(move, 3) > 0);
    if (closesABox.length) return pickAtRandom(closesABox);
    if (goesEasy) return pickAtRandom(open);

    const givesNothingAway = open.filter((move) => boxesWithSides(move, 2) === 0);
    if (givesNothingAway.length) return pickAtRandom(givesNothingAway);

    const fewestGivenAway = Math.min(...open.map((move) => boxesWithSides(move, 2)));
    return pickAtRandom(open.filter((move) => boxesWithSides(move, 2) === fewestGivenAway));
  }

  /* ---------- words and saved games ---------- */

  /* "horizontal line at row 1, column 2" */
  function lineName({ direction, row, column }) {
    const way = direction === 'h' ? 'horizontal' : 'vertical';
    return way + ' line at row ' + (row + 1) + ', column ' + (column + 1);
  }

  function describeMove(move) {
    return 'drew the ' + lineName(move);
  }

  function save() {
    return { lines, owners, lastMove };
  }

  /* A box has an owner exactly when its four sides are drawn, and until one does the turns alternate. */
  function isPlayable(turn) {
    const isSettled = owners.every((boxes, row) =>
      boxes.every(
        (owner, column) => (owner !== NOBODY) === (sidesDrawn(row, column) === SIDES_OF_A_BOX)
      )
    );
    if (!isSettled) return false;
    if (score(PLAYER_ONE) + score(PLAYER_TWO) > 0) return true;
    const drawn = [...lines.h, ...lines.v].reduce(
      (total, row) => total + row.filter(Boolean).length,
      0
    );
    return turn === (drawn % 2 ? PLAYER_TWO : PLAYER_ONE);
  }

  function load(saved, turn) {
    const isReadable =
      Boolean(saved && saved.lines) &&
      isGrid(saved.lines.h, DOTS, BOXES, [0, 1]) &&
      isGrid(saved.lines.v, BOXES, DOTS, [0, 1]) &&
      isGrid(saved.owners, BOXES, BOXES, [NOBODY, PLAYER_ONE, PLAYER_TWO]) &&
      (saved.lastMove === null || typeof saved.lastMove === 'object');
    if (!isReadable) return false;
    ({ lines, owners, lastMove } = saved);
    return isPlayable(turn);
  }

  /* ---------- drawing ---------- */

  function drawBox(row, column) {
    const owner = owners[row][column];
    return createElement(
      'span',
      'bx' + (owner === PLAYER_ONE ? ' a' : owner === PLAYER_TWO ? ' b' : '')
    );
  }

  function drawLine(direction, row, column, visitorCanMove, onMove) {
    const isDrawn = Boolean(lines[direction][row][column]);
    const isNewest =
      Boolean(lastMove) &&
      lastMove.direction === direction &&
      lastMove.row === row &&
      lastMove.column === column;
    const state = isDrawn ? ' on' : visitorCanMove ? ' free' : ' wait';

    const line = createElement('button', 'ln ' + direction + state + (isNewest ? ' last' : ''));
    const name = lineName({ direction, row, column });
    line.setAttribute(
      'aria-label',
      name[0].toUpperCase() + name.slice(1) + (isDrawn ? ', drawn' : ', open')
    );
    if (isDrawn || !visitorCanMove) line.setAttribute('aria-disabled', 'true');
    else line.addEventListener('click', () => onMove({ direction, row, column }));
    return line;
  }

  /*
   * The board is drawn as a 9 by 9 grid that alternates dots and lines:
   *
   *   dot  line  dot  line  dot      even rows: dots with horizontal lines between
   *   line box   line box   line     odd rows:  vertical lines with boxes between
   *   dot  line  dot  line  dot
   */
  function draw(board, visitorCanMove, player, onMove) {
    const cellsPerSide = 2 * BOXES + 1;
    for (let gridRow = 0; gridRow < cellsPerSide; gridRow++) {
      for (let gridColumn = 0; gridColumn < cellsPerSide; gridColumn++) {
        const row = Math.floor(gridRow / 2);
        const column = Math.floor(gridColumn / 2);
        const onDotRow = gridRow % 2 === 0;
        const onDotColumn = gridColumn % 2 === 0;

        let cell;
        if (onDotRow && onDotColumn) cell = createElement('span', 'pt');
        else if (!onDotRow && !onDotColumn) cell = drawBox(row, column);
        else {
          cell = drawLine(onDotRow ? 'h' : 'v', row, column, visitorCanMove, onMove);
          setPlace(cell, gridRow, gridColumn);
        }
        board.appendChild(cell);
      }
    }
  }

  return {
    id: 'dots',
    name: 'Dots and boxes',
    eyebrow: 'Board game / Dots and boxes',
    title: 'Close the box.',
    blurb:
      'Draw one line per turn. Finish the fourth side of a box to claim it and go again. Most boxes wins. The computer plays as Oni. She never passes up a free box.',
    unit: 'Boxes',
    hint: 'Pick a line between two dots.',
    start,
    canMove,
    play,
    score,
    result,
    endText: resultByScore,
    oniMove,
    draw,
    describeMove,
    save,
    load,
  };
}
