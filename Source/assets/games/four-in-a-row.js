// The rules of Four in a row, 7 columns by 6 rows, and how Oni chooses her
// moves. Fetched by game-table.js only when the game's page is opened.
//
// A move is a column number, 0 to 6. The board is one list of 42 squares,
// read left to right and top to bottom, so the top-left square is 0 and the
// square at (row, column) is row * 7 + column.

const ROWS = 6;
const COLUMNS = 7;
const EMPTY = 0;

function squareAt(row, column) {
  return row * COLUMNS + column;
}

// Every set of four squares in a straight line: across, down and both diagonals.
const LINES_OF_FOUR = [];
for (const [rowStep, columnStep] of [
  [0, 1],
  [1, 0],
  [1, 1],
  [1, -1],
]) {
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      const endRow = row + 3 * rowStep;
      const endColumn = column + 3 * columnStep;
      const fitsOnBoard = endRow < ROWS && endColumn >= 0 && endColumn < COLUMNS;
      if (fitsOnBoard) {
        LINES_OF_FOUR.push(
          [0, 1, 2, 3].map((step) => squareAt(row + step * rowStep, column + step * columnStep))
        );
      }
    }
  }
}

// Oni tries the middle columns first: they are part of the most lines.
const COLUMNS_MIDDLE_FIRST = [3, 2, 4, 1, 5, 0, 6];
const MIDDLE_COLUMN = 3;
const MIDDLE_COLUMN_BONUS = 3;
// What a line is worth to its owner with 0, 1, 2 or 3 discs in it.
const LINE_VALUE = [0, 1, 6, 40, 0];
const WIN_VALUE = 100000;
// How many moves Oni looks ahead after her own.
const MOVES_AHEAD = 4;
const MOVES_AHEAD_WHEN_EASY = 1;

/* The row a disc dropped into this column lands on, or -1 when the column is full. */
function landingRow(squares, column) {
  for (let row = ROWS - 1; row >= 0; row--) {
    if (squares[squareAt(row, column)] === EMPTY) return row;
  }
  return -1;
}

/* The player's first complete line of four, or null. */
function winningLine(squares, player) {
  for (const line of LINES_OF_FOUR) {
    if (line.every((square) => squares[square] === player)) return line;
  }
  return null;
}

export default function createFourInARow(toolkit) {
  const { PLAYER_ONE, PLAYER_TWO, otherPlayer, playerName, createElement, createDisc } = toolkit;
  const { setPlace, isGrid } = toolkit;

  let squares; // the 42 squares: EMPTY or the player whose disc is there
  let newestSquare; // where the last disc landed, so it can be drawn falling
  let wonLine; // the four winning squares, once somebody has won
  let roundsWon = { [PLAYER_ONE]: 0, [PLAYER_TWO]: 0 };

  /* Forgets the rounds won. Used when the visitor switches opponent or comes back to the game. */
  function resetMatch() {
    roundsWon = { [PLAYER_ONE]: 0, [PLAYER_TWO]: 0 };
  }

  function start() {
    squares = [];
    for (let square = 0; square < ROWS * COLUMNS; square++) squares.push(EMPTY);
    newestSquare = -1;
    wonLine = null;
  }

  /* Any open column may be played, so nobody ever has to pass. */
  function canMove() {
    return true;
  }

  /* Drops the player's disc into the column. Returns false: the turn always passes on. */
  function play(column, player) {
    newestSquare = squareAt(landingRow(squares, column), column);
    squares[newestSquare] = player;

    wonLine = winningLine(squares, PLAYER_ONE) || winningLine(squares, PLAYER_TWO);
    if (wonLine) roundsWon[player]++;
    return false;
  }

  /* The number of rounds the player has won. */
  function score(player) {
    return roundsWon[player];
  }

  /* null while the round is still going; then the winner, or 0 for a full board. */
  function result() {
    if (wonLine) return squares[wonLine[0]];
    const topRowIsFull = squares.slice(0, COLUMNS).every(Boolean);
    return topRowIsFull ? 0 : null;
  }

  function endText(winner) {
    return winner ? ' with four in a row.' : 'A draw. The board is full.';
  }

  /* ---------- how Oni thinks ---------- */

  /*
   * How good the board looks for the player, without looking ahead. Each line
   * only one player has discs in counts for its owner, more the fuller it is,
   * and discs in the middle column count a little extra.
   */
  function positionValue(board, player) {
    const opponent = otherPlayer(player);
    let value = 0;

    for (const line of LINES_OF_FOUR) {
      let mine = 0;
      let theirs = 0;
      for (const square of line) {
        if (board[square] === player) mine++;
        else if (board[square] === opponent) theirs++;
      }
      const nobodyCanWinHere = mine && theirs;
      if (nobodyCanWinHere) continue;
      value += mine ? LINE_VALUE[mine] : -LINE_VALUE[theirs];
    }

    for (let row = 0; row < ROWS; row++) {
      const owner = board[squareAt(row, MIDDLE_COLUMN)];
      if (owner === player) value += MIDDLE_COLUMN_BONUS;
      else if (owner === opponent) value -= MIDDLE_COLUMN_BONUS;
    }
    return value;
  }

  /*
   * The best result the player to move can force, looking movesLeft moves
   * ahead. Each side is assumed to pick its best reply, and what is good for
   * one is equally bad for the other, hence the minus signs.
   *
   * atLeast and atMost are the results already known to be available
   * elsewhere. Once a column cannot change the answer, the rest are skipped.
   */
  function bestOutcome(board, player, movesLeft, atLeast, atMost) {
    const opponent = otherPlayer(player);
    // The opponent has just won. Losing sooner is worse than losing later.
    if (winningLine(board, opponent)) return -WIN_VALUE - movesLeft;

    const openColumns = COLUMNS_MIDDLE_FIRST.filter((column) => board[column] === EMPTY);
    if (!openColumns.length) return 0;
    if (movesLeft === 0) return positionValue(board, player);

    let best = -1e9;
    for (const column of openColumns) {
      const square = squareAt(landingRow(board, column), column);
      board[square] = player;
      const value = -bestOutcome(board, opponent, movesLeft - 1, -atMost, -atLeast);
      board[square] = EMPTY;

      if (value > best) best = value;
      if (best > atLeast) atLeast = best;
      if (atLeast >= atMost) break;
    }
    return best;
  }

  /*
   * Oni tries each open column and keeps the one that leaves the visitor worst off.
   * When she goes easy she looks only one move ahead: she still takes a win and
   * blocks a line of three, but can be led into a trap.
   */
  function oniMove(goesEasy) {
    const movesAhead = goesEasy ? MOVES_AHEAD_WHEN_EASY : MOVES_AHEAD;
    let bestColumn = -1;
    let bestValue = -1e9;
    for (const column of COLUMNS_MIDDLE_FIRST) {
      if (squares[column] !== EMPTY) continue;
      const square = squareAt(landingRow(squares, column), column);
      squares[square] = PLAYER_TWO;
      const value = -bestOutcome(squares, PLAYER_ONE, movesAhead, -1e9, 1e9);
      squares[square] = EMPTY;

      if (value > bestValue) {
        bestValue = value;
        bestColumn = column;
      }
    }
    return bestColumn;
  }

  /* ---------- words and saved games ---------- */

  function describeMove(column) {
    return 'played column ' + (column + 1);
  }

  function save() {
    return { squares, newestSquare, roundsWon: [roundsWon[PLAYER_ONE], roundsWon[PLAYER_TWO]] };
  }

  /*
   * No disc floats above a gap. Player one starts and the two take turns, so the
   * counts say who moved last; only that player can have a line, and the newest
   * disc is theirs and on top. A finished round leaves the turn with them.
   */
  function isPlayable(turn) {
    const floats = squares.some((owner, square) => owner && squares[square + COLUMNS] === EMPTY);
    const count = (player) => squares.filter((owner) => owner === player).length;
    const ahead = count(PLAYER_ONE) - count(PLAYER_TWO);
    if (floats || (ahead !== 0 && ahead !== 1)) return false;

    const movedLast = ahead ? PLAYER_ONE : PLAYER_TWO; // on an empty board, as if player two had
    if (winningLine(squares, otherPlayer(movedLast))) return false;
    const isNewestSound = squares.some(Boolean)
      ? squares[newestSquare] === movedLast && !squares[newestSquare - COLUMNS]
      : newestSquare === -1;
    return isNewestSound && turn === (result() === null ? otherPlayer(movedLast) : movedLast);
  }

  function load(saved, turn) {
    const values = [EMPTY, PLAYER_ONE, PLAYER_TWO];
    const isReadable =
      Boolean(saved) &&
      isGrid([saved.squares], 1, ROWS * COLUMNS, values) &&
      Number.isInteger(saved.newestSquare) &&
      Array.isArray(saved.roundsWon) &&
      saved.roundsWon.length === 2 &&
      saved.roundsWon.every((rounds) => Number.isInteger(rounds) && rounds >= 0);
    if (!isReadable) return false;
    ({ squares, newestSquare } = saved);
    roundsWon = { [PLAYER_ONE]: saved.roundsWon[0], [PLAYER_TWO]: saved.roundsWon[1] };
    wonLine = winningLine(squares, PLAYER_ONE) || winningLine(squares, PLAYER_TWO);
    return isPlayable(turn);
  }

  /* ---------- drawing ---------- */

  /* "Column 4, from the bottom: You, Oni. 4 empty" */
  function columnDescription(column) {
    const discs = [];
    for (let row = ROWS - 1; row >= 0; row--) {
      const owner = squares[squareAt(row, column)];
      if (owner) discs.push(playerName(owner));
    }
    const name = 'Column ' + (column + 1);
    if (!discs.length) return name + ', empty';
    const space = discs.length < ROWS ? ROWS - discs.length + ' empty' : 'full';
    return name + ', from the bottom: ' + discs.join(', ') + '. ' + space;
  }

  function drawSquare(row, column, visitorCanMove) {
    const index = squareAt(row, column);
    const owner = squares[index];
    const isLandingSquare = visitorCanMove && landingRow(squares, column) === row;
    const isInWonLine = Boolean(wonLine) && wonLine.includes(index);
    const square = createElement(
      'span',
      'cell' + (isLandingSquare ? ' ok' : '') + (isInWonLine ? ' win' : '')
    );
    if (owner) {
      const isNewest = index === newestSquare;
      const disc = createDisc(owner, !isNewest);
      if (isNewest) {
        // The newest disc falls from above the board. It needs to know how many rows down it lands.
        disc.classList.add('fall');
        disc.style.setProperty('--rows', row + 1);
      }
      square.appendChild(disc);
    }
    return square;
  }

  /* Draws one button per column, holding its squares. Clicking anywhere in an open column drops a disc into it. */
  function draw(board, visitorCanMove, player, onMove) {
    for (let column = 0; column < COLUMNS; column++) {
      const isOpen = visitorCanMove && landingRow(squares, column) >= 0;
      const button = createElement('button', 'column' + (isOpen ? ' open' : ''));
      setPlace(button, 0, column);
      button.setAttribute('aria-label', columnDescription(column));
      if (isOpen) button.addEventListener('click', () => onMove(column));
      else button.setAttribute('aria-disabled', 'true');
      for (let row = 0; row < ROWS; row++)
        button.appendChild(drawSquare(row, column, visitorCanMove));
      board.appendChild(button);
    }
    // The distance between two rows, measured from the page, so the fall covers the right height.
    const [first, second] = board.children[0].children;
    board.style.setProperty('--pitch', second.offsetTop - first.offsetTop + 'px');
  }

  return {
    id: 'four',
    name: 'Four in a row',
    eyebrow: 'Board game / Four in a row',
    title: 'Four in a row.',
    blurb:
      'Drop a disc into a column. First to line up four across, down or diagonally wins. The computer plays as Oni. She looks five moves ahead.',
    unit: 'Rounds won',
    hint: 'Pick any column.',
    start,
    canMove,
    play,
    score,
    result,
    endText,
    oniMove,
    draw,
    describeMove,
    save,
    load,
    resetMatch,
  };
}
