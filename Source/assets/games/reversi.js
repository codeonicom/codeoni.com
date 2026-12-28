// The rules of Reversi on a 6 by 6 board, and how Oni chooses her moves.
// Fetched by game-table.js only when the game's page is opened.
//
// A move is { row, column }. Placing a disc flips every straight line of the
// other player's discs that ends up trapped between the new disc and another
// of your own.

const SIZE = 6;
const EMPTY = 0;

// The eight ways a line can run from a square: [rows down, columns right].
const DIRECTIONS = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, -1],
  [0, 1],
  [1, -1],
  [1, 0],
  [1, 1],
];

// How much Oni wants each square. Corners can never be flipped back, so they
// are worth the most. The squares next to a corner hand it to the other player.
const SQUARE_VALUE = [
  [40, -8, 6, 6, -8, 40],
  [-8, -14, 1, 1, -14, -8],
  [6, 1, 2, 2, 1, 6],
  [6, 1, 2, 2, 1, 6],
  [-8, -14, 1, 1, -14, -8],
  [40, -8, 6, 6, -8, 40],
];
// A flipped disc counts for a quarter of the square it sits on.
const FLIPPED_SQUARE_SHARE = 0.25;

function isOnBoard(row, column) {
  return row >= 0 && row < SIZE && column >= 0 && column < SIZE;
}

export default function createReversi(toolkit) {
  const { PLAYER_ONE, PLAYER_TWO, playerName, createElement, createDisc, resultByScore } = toolkit;
  const { setPlace, isGrid } = toolkit;

  let squares; // squares[row][column] is EMPTY or the player whose disc is there
  let lastMove; // the newest disc, so the board can mark it

  function start() {
    squares = [];
    for (let row = 0; row < SIZE; row++) squares.push([EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY]);
    squares[2][2] = PLAYER_TWO;
    squares[3][3] = PLAYER_TWO;
    squares[2][3] = PLAYER_ONE;
    squares[3][2] = PLAYER_ONE;
    lastMove = null;
  }

  /* The squares that would flip if the player put a disc here. Empty when the move is not allowed. */
  function discsFlippedBy(row, column, player) {
    let flipped = [];
    if (squares[row][column] !== EMPTY) return flipped;

    for (const [rowStep, columnStep] of DIRECTIONS) {
      // Walk away from the square over the other player's discs...
      const line = [];
      let r = row + rowStep;
      let c = column + columnStep;
      while (isOnBoard(r, c) && squares[r][c] !== EMPTY && squares[r][c] !== player) {
        line.push([r, c]);
        r += rowStep;
        c += columnStep;
      }
      // ...and they flip only if the walk ends on one of the player's own discs.
      const endsOnOwnDisc = isOnBoard(r, c) && squares[r][c] === player;
      if (line.length && endsOnOwnDisc) flipped = flipped.concat(line);
    }
    return flipped;
  }

  /* Every move the player may make, each with the squares it would flip. */
  function allowedMoves(player) {
    const moves = [];
    for (let row = 0; row < SIZE; row++) {
      for (let column = 0; column < SIZE; column++) {
        const flips = discsFlippedBy(row, column, player);
        if (flips.length) moves.push({ row, column, flips });
      }
    }
    return moves;
  }

  function canMove(player) {
    return allowedMoves(player).length > 0;
  }

  /* Places the disc and flips the trapped ones. Returns false: the turn always passes on. */
  function play(move, player) {
    for (const [row, column] of discsFlippedBy(move.row, move.column, player))
      squares[row][column] = player;
    squares[move.row][move.column] = player;
    lastMove = move;
    return false;
  }

  /* The number of discs the player has on the board. */
  function score(player) {
    let discs = 0;
    for (const row of squares) for (const square of row) if (square === player) discs++;
    return discs;
  }

  /* null while someone can still move; then the winner, or 0 for a draw. */
  function result() {
    if (canMove(PLAYER_ONE) || canMove(PLAYER_TWO)) return null;
    const one = score(PLAYER_ONE);
    const two = score(PLAYER_TWO);
    if (one === two) return 0;
    return one > two ? PLAYER_ONE : PLAYER_TWO;
  }

  /*
   * Oni takes the move worth the most: a good square, and many discs flipped on good squares.
   * When she goes easy, every other move is any allowed move, picked at random.
   */
  function oniMove(goesEasy) {
    const allowed = allowedMoves(PLAYER_TWO);
    if (goesEasy && Math.random() < 0.5) return allowed[Math.floor(Math.random() * allowed.length)];
    let bestMove = null;
    let bestValue = -1e9;
    for (const move of allowed) {
      let value = SQUARE_VALUE[move.row][move.column] + move.flips.length;
      for (const [row, column] of move.flips)
        value += SQUARE_VALUE[row][column] * FLIPPED_SQUARE_SHARE;
      if (value > bestValue) {
        bestValue = value;
        bestMove = move;
      }
    }
    return bestMove;
  }

  function describeMove(move) {
    return 'played row ' + (move.row + 1) + ', column ' + (move.column + 1);
  }

  function save() {
    return { squares, lastMove: lastMove && { row: lastMove.row, column: lastMove.column } };
  }

  /*
   * Discs are never taken off and each is put beside another, so the four in the
   * middle are filled and every disc is joined to them. Player one starts.
   */
  function isPlayable(turn) {
    const reached = new Set();
    const waiting = [[2, 2]];
    while (waiting.length) {
      const [row, column] = waiting.pop();
      const key = row * SIZE + column;
      if (!isOnBoard(row, column) || squares[row][column] === EMPTY || reached.has(key)) continue;
      reached.add(key);
      for (const [rowStep, columnStep] of DIRECTIONS)
        waiting.push([row + rowStep, column + columnStep]);
    }
    const discs = score(PLAYER_ONE) + score(PLAYER_TWO);
    const middle = [squares[2][2], squares[2][3], squares[3][2], squares[3][3]];
    const isStart = discs === middle.length;
    return middle.every(Boolean) && reached.size === discs && (!isStart || turn === PLAYER_ONE);
  }

  function load(saved, turn) {
    if (!saved || !isGrid(saved.squares, SIZE, SIZE, [EMPTY, PLAYER_ONE, PLAYER_TWO])) return false;
    const last = saved.lastMove;
    if (last !== null && !(last && isOnBoard(last.row, last.column))) return false;
    squares = saved.squares;
    lastMove = last;
    return isPlayable(turn);
  }

  function squareDescription(row, column, isAllowed) {
    const owner = squares[row][column];
    const contents = owner ? playerName(owner) : isAllowed ? 'empty, playable' : 'empty';
    return 'Row ' + (row + 1) + ', column ' + (column + 1) + ', ' + contents;
  }

  /* Draws one button per square. Squares the player may take are clickable. */
  function draw(board, visitorCanMove, player, onMove) {
    const allowed = visitorCanMove ? allowedMoves(player) : [];

    for (let row = 0; row < SIZE; row++) {
      for (let column = 0; column < SIZE; column++) {
        const owner = squares[row][column];
        const isAllowed = allowed.some((move) => move.row === row && move.column === column);
        const isNewest = Boolean(lastMove) && lastMove.row === row && lastMove.column === column;

        const square = createElement(
          'button',
          'cell' + (isAllowed ? ' ok' : '') + (isNewest ? ' last' : '')
        );
        setPlace(square, row, column);
        square.setAttribute('aria-label', squareDescription(row, column, isAllowed));
        if (!isAllowed) square.setAttribute('aria-disabled', 'true');
        // Only the newest disc pops in; the rest are drawn still.
        if (owner) square.appendChild(createDisc(owner, !isNewest));
        if (isAllowed) square.addEventListener('click', () => onMove({ row, column }));
        board.appendChild(square);
      }
    }
  }

  return {
    id: 'reversi',
    name: 'Reversi',
    eyebrow: 'Board game / Reversi 6x6',
    title: 'Can you beat Oni?',
    blurb:
      'Trap a line of the other colour between two of yours and it flips. Most discs at the end wins. The computer plays as Oni. She likes corners.',
    unit: 'Discs',
    hint: 'Dashed circles show where you can play.',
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
