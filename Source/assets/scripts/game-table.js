// The game table on a game's page. It runs whichever game is open: whose turn
// it is, the scores, the status line, Oni's moves, the "New game" and "Undo"
// buttons. The board's own parts and its keyboard are in /assets/games/board.js,
// and keeping a game for a reload or for "Undo" is in game-saves.js.
//
// The rules of each game are in their own file under /assets/games/, fetched
// only when that game's page is opened. A rules file exports one function. The
// table calls it with the toolkit below and gets back the game:
//
//   start()                  set up a new game
//   canMove(player)          false when the player has to pass
//   play(move, player)       make a move; returns true if the same player goes again
//   score(player)            the number shown in the score panel
//   result()                 null while playing; then the winner, or 0 for a draw
//   endText(winner)          the end of the "... wins" sentence
//   oniMove(goesEasy)        the move Oni chooses; a weaker one when she goes easy
//   draw(board, visitorCanMove, player, onMove)   fill the board with buttons,
//                            giving each its place with the toolkit's setPlace
//   describeMove(move)       the move in words, such as "played column 4"
//   save()                   the game so far, as plain data
//   load(saved, turn)        take up a saved game; false if it cannot be played
//   resetMatch()             optional: forget scores kept across games
import { byId } from './dom.js';
import {
  PLAYER_ONE,
  PLAYER_TWO,
  controlAtTabStop,
  createDisc,
  createElement,
  forgetTabStop,
  isGrid,
  keepTabStop,
  setPlace,
  wireBoard,
} from '../games/board.js';
import { gameCountName } from './site-pages.js';
import { addOne, showCount } from './counts.js';
import {
  addToRecord,
  levelChangeNote,
  recordFor,
  recordLevel,
  recordText,
  savedLevel,
  saveLevel,
  wentEasy,
} from './game-records.js';
import {
  canUndo,
  forgetUndo,
  hasSomethingToLose,
  keepForUndo,
  savedGame,
  saveGame,
  takeUp,
  undo,
} from './game-saves.js';
import { shareResult } from './game-share.js';

const ONI_THINKING_TIME = 600; // milliseconds

const RULES_FILES = {
  reversi: '/assets/games/reversi.js',
  four: '/assets/games/four-in-a-row.js',
  dots: '/assets/games/dots-and-boxes.js',
};

const loadedGames = {}; // rules that have arrived, by game id
const requestedFiles = {}; // rules files already asked for, by game id
let wantedGameId; // the game the visitor opened last

let game = null; // the rules of the game on the table
let turn; // the player to move
let isOver;
let winner; // a player, or 0 for a draw
let againstOni = true;
let level = savedLevel(); // how well Oni plays: 'easy' or 'hard'
let oniMoveTimer;
let movesMade; // in the game on the table; the first move counts it as played
let playedEasy; // Oni made at least one of this game's moves going easy
let oniMovesInARow = 0; // how many moves Oni has made since the visitor's last one

/* ---------- toolkit handed to each rules file ---------- */

function otherPlayer(player) {
  return player === PLAYER_ONE ? PLAYER_TWO : PLAYER_ONE;
}

function playerName(player) {
  if (againstOni) return player === PLAYER_ONE ? 'You' : 'Oni';
  return player === PLAYER_ONE ? 'Player 1' : 'Player 2';
}

/* The end-of-game words for games won on points, such as " 20 to 16." */
function resultByScore(hasWinner) {
  const one = game.score(PLAYER_ONE);
  const two = game.score(PLAYER_TWO);
  if (!hasWinner) return 'A draw, ' + one + ' each.';
  return ' ' + Math.max(one, two) + ' to ' + Math.min(one, two) + '.';
}

const toolkit = {
  PLAYER_ONE,
  PLAYER_TWO,
  otherPlayer,
  playerName,
  createElement,
  createDisc,
  resultByScore,
  setPlace,
  isGrid,
};

/* ---------- loading a game ---------- */

/* Opens a game by id, fetching its rules file the first time. */
export function openGame(id) {
  wantedGameId = id;
  if (loadedGames[id]) {
    if (game !== loadedGames[id]) putOnTable(id);
    // The game on the table, after its page was left and drawn afresh: it carries on where it was.
    else if (!byId('board').children.length) backOnTable(id);
    return;
  }
  clearTimeout(oniMoveTimer);
  game = null;
  forgetUndo();
  byId('undo-game').hidden = true;
  byId('share-text').hidden = true;
  byId('board').innerHTML = '';
  byId('game-eyebrow').textContent = '';
  byId('game-title').textContent = '';
  byId('game-blurb').textContent = '';
  byId('score-unit').textContent = '';
  byId('status').textContent = 'Loading the game.';

  if (requestedFiles[id]) return;
  requestedFiles[id] = true;
  import(RULES_FILES[id]).then(
    (rulesFile) => {
      loadedGames[id] = rulesFile.default(toolkit);
      // If the page has been left, the game is put on the table when it is next opened.
      if (wantedGameId === id && byId('board')) putOnTable(id);
    },
    () => {
      requestedFiles[id] = false;
      if (wantedGameId === id && byId('status'))
        byId('status').textContent =
          'The game could not be loaded. Check your connection and reload the page.';
    }
  );
}

/* The words beside the board: what the game is called and how it is scored. */
function showGameWords(id) {
  byId('game-eyebrow').textContent = game.eyebrow;
  byId('game-title').textContent = game.title;
  byId('game-blurb').textContent = game.blurb;
  byId('score-unit').textContent = game.unit;
  byId('board').setAttribute(
    'aria-label',
    game.name + ' board. Arrow keys move, Enter or Space plays.'
  );
  readTitleAgain();
  byId('game-plays').dataset.count = gameCountName(id);
  showCount(gameCountName(id));
}

function putOnTable(id) {
  clearTimeout(oniMoveTimer);
  game = loadedGames[id];
  forgetUndo();
  forgetTabStop();
  showGameWords(id);
  const match = takeUp(game, savedGame(id));
  if (match) {
    setMatch(match);
    drawTable('');
    letOniMove();
    return;
  }
  if (game.resetMatch) game.resetMatch();
  startNewGame();
}

/* The page's heading is read out on arrival, often before the game's name has come: it is read again. */
function readTitleAgain() {
  const title = byId('game-title');
  if (document.activeElement !== title) return;
  title.blur();
  title.focus({ preventScroll: true });
}

/* The table's side of the game, to be kept with what the rules hold. */
function currentMatch() {
  return { againstOni, turn, movesMade, playedEasy };
}

/* Sets the table as it was for a game that has been taken up again. */
function setMatch(match) {
  ({ againstOni, turn, movesMade, playedEasy, isOver, winner } = match);
  oniMovesInARow = 0;
  showMode();
}

function backOnTable(id) {
  showGameWords(id);
  drawTable('');
  letOniMove();
}

/* When it is Oni's turn, she moves after a pause. Nothing happens if the visitor has left the game's page by then. */
function letOniMove() {
  clearTimeout(oniMoveTimer);
  if (isOver || !isOnisTurn()) return;
  oniMoveTimer = setTimeout(() => {
    if (byId('board')) playMove(game.oniMove(level === 'easy'));
  }, ONI_THINKING_TIME);
}

/* ---------- playing ---------- */

function startNewGame(note = '') {
  if (!game) return;
  clearTimeout(oniMoveTimer);
  game.start();
  turn = PLAYER_ONE;
  isOver = false;
  winner = null;
  movesMade = 0;
  playedEasy = false;
  oniMovesInARow = 0;
  forgetTabStop();
  drawTable(note);
}

/* Starts again, keeping the game it replaces for "Undo" if there was anything to lose. */
function replaceGame(somethingToLose, change) {
  if (somethingToLose) keepForUndo(game, currentMatch());
  if (change) change();
  startNewGame(canUndo() ? 'New game. Undo brings the last one back. ' : '');
}

function undoNewGame() {
  const match = game && undo(game);
  if (!match) return;
  setMatch(match);
  forgetTabStop();
  drawTable('Your last game is back. ');
  letOniMove();
  controlAtTabStop(byId('board')).focus();
}

function isOnisTurn() {
  return againstOni && turn === PLAYER_TWO;
}

/* Plays one move for the player whose turn it is, then hands the turn on. */
function playMove(move) {
  if (isOver) return;
  const player = turn;
  const byOni = isOnisTurn();
  if (movesMade === 0) addOne(gameCountName(game.id)); // the first move makes it a game played
  movesMade++;
  forgetUndo();
  oniMovesInARow = byOni ? oniMovesInARow + 1 : 0;
  playedEasy = wentEasy(playedEasy, byOni, level);
  const movesAgain = game.play(move, player);
  const result = game.result(); // null while the game is still going
  let note = byOni ? oniMoveWords(move) : '';

  if (result !== null) {
    isOver = true;
    winner = result;
    if (againstOni) addToRecord(game.id, recordLevel(playedEasy), outcomeForVisitor());
  } else if (!movesAgain) {
    const next = otherPlayer(player);
    if (game.canMove(next)) turn = next;
    else
      note +=
        playerName(next) +
        (playerName(next) === 'You' ? ' have no move and pass. ' : ' has no move and passes. ');
  }

  drawTable(note);
  letOniMove();
}

/* What Oni has just done, for the status line. */
function oniMoveWords(move) {
  const again = oniMovesInARow > 1 ? 'went ' + oniMovesInARow + ' times and last ' : '';
  return 'Oni ' + again + game.describeMove(move) + '. ';
}

/* Redraws the board, the scores and the status line. The keyboard stays on the square it was on. */
function drawTable(note) {
  const board = byId('board');
  const boardHadFocus = board.contains(document.activeElement);
  board.className = 'board ' + game.id;
  board.innerHTML = '';
  const visitorCanMove = !isOver && !isOnisTurn();
  game.draw(board, visitorCanMove, turn, playMove);
  keepTabStop(board, boardHadFocus);
  byId('undo-game').hidden = !canUndo();
  byId('share-text').hidden = true;

  byId('count-a').textContent = game.score(PLAYER_ONE);
  byId('count-b').textContent = game.score(PLAYER_TWO);
  byId('name-a').textContent = playerName(PLAYER_ONE);
  byId('name-b').textContent = playerName(PLAYER_TWO);
  byId('score-a').classList.toggle('turn', !isOver && turn === PLAYER_ONE);
  byId('score-b').classList.toggle('turn', !isOver && turn === PLAYER_TWO);
  byId('status').textContent = statusText(note);
  drawRecord();
  saveGame(game, currentMatch());
}

/* How the finished game went for the visitor, when playing Oni. */
function outcomeForVisitor() {
  if (!winner) return 'drawn';
  return winner === PLAYER_ONE ? 'won' : 'lost';
}

/* The visitor's record against Oni at this level, and the button to share a finished game. */
function drawRecord() {
  const record = byId('record');
  const shownLevel = isOver ? recordLevel(playedEasy) : level;
  const text = againstOni ? recordText(recordFor(game.id, shownLevel)) : '';
  record.textContent = text;
  record.hidden = !text;
  byId('level').hidden = !againstOni;
  byId('share-result').hidden = !(isOver && againstOni);
}

/* Changing the level keeps the game: Oni plays the new way from her next move. */
function setLevel(newLevel) {
  if (newLevel === level) return;
  level = newLevel;
  saveLevel(level);
  showLevel();
  if (!game) return;
  byId('status').textContent = statusText(levelChangeNote(level, movesMade, isOver));
  drawRecord();
}

function showLevel() {
  byId('level-easy').setAttribute('aria-pressed', String(level === 'easy'));
  byId('level-hard').setAttribute('aria-pressed', String(level === 'hard'));
}

function statusText(note) {
  if (isOver) {
    if (!winner) return note + game.endText(0);
    const wins = playerName(winner) === 'You' ? ' win' : ' wins';
    return note + playerName(winner) + wins + game.endText(winner);
  }
  if (isOnisTurn()) return note + 'Oni is thinking.';
  const whoMoves = againstOni ? 'Your move. ' : playerName(turn) + ' to move. ';
  return note + whoMoves + game.hint;
}

function showMode() {
  byId('mode-cpu').setAttribute('aria-pressed', String(againstOni));
  byId('mode-two').setAttribute('aria-pressed', String(!againstOni));
}

function setOpponent(playAgainstOni) {
  if (playAgainstOni === againstOni) return;
  const change = () => {
    againstOni = playAgainstOni;
    if (game && game.resetMatch) game.resetMatch();
    showMode();
  };
  if (!game) return change();
  replaceGame(hasSomethingToLose(game, movesMade, true), change);
}

/* Wires up the buttons beside the board. Called each time the playground is drawn; a table already wired is left alone. */
export function startGameTable() {
  const newGame = byId('new-game');
  if (newGame.dataset.wired) return;
  newGame.dataset.wired = 'yes';
  byId('mode-cpu').addEventListener('click', () => setOpponent(true));
  byId('mode-two').addEventListener('click', () => setOpponent(false));
  byId('level-easy').addEventListener('click', () => setLevel('easy'));
  byId('level-hard').addEventListener('click', () => setLevel('hard'));
  byId('share-result').addEventListener('click', () => {
    if (game && isOver) shareResult(outcomeForVisitor(), game.name);
  });
  newGame.addEventListener('click', () => {
    if (game) replaceGame(hasSomethingToLose(game, movesMade, false));
  });
  byId('undo-game').addEventListener('click', undoNewGame);
  wireBoard(byId('board'));
  showMode();
  showLevel();
}
