// The game table on a game's page. It runs whichever game is open: whose turn
// it is, the scores, the status line, Oni's moves and the "New game" button.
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
//   draw(board, visitorCanMove, player, onMove)   fill the board with buttons
//   resetMatch()             optional: forget scores kept across games
import { byId } from './dom.js';
import { gameCountName } from './site-pages.js';
import { addOne, showCount } from './counts.js';
import { addToRecord, recordFor, recordText, savedLevel, saveLevel } from './game-records.js';

const PLAYER_ONE = 1; // the visitor, or the first of two players
const PLAYER_TWO = 2; // Oni, or the second of two players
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

/* ---------- toolkit handed to each rules file ---------- */

function otherPlayer(player) {
  return player === PLAYER_ONE ? PLAYER_TWO : PLAYER_ONE;
}

function playerName(player) {
  if (againstOni) return player === PLAYER_ONE ? 'You' : 'Oni';
  return player === PLAYER_ONE ? 'Player 1' : 'Player 2';
}

function createElement(tagName, className) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (tagName === 'button') element.type = 'button';
  return element;
}

function createDisc(player, withoutAnimation) {
  const disc = createElement('span', 'disc' + (player === PLAYER_TWO ? ' b' : ''));
  if (withoutAnimation) disc.style.animation = 'none';
  return disc;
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
      if (wantedGameId === id) putOnTable(id);
    },
    () => {
      requestedFiles[id] = false;
      if (wantedGameId === id)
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
  byId('game-plays').dataset.count = gameCountName(id);
  showCount(gameCountName(id));
}

function putOnTable(id) {
  game = loadedGames[id];
  if (game.resetMatch) game.resetMatch();
  showGameWords(id);
  startNewGame();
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

function startNewGame() {
  if (!game) return;
  clearTimeout(oniMoveTimer);
  game.start();
  turn = PLAYER_ONE;
  isOver = false;
  winner = null;
  movesMade = 0;
  drawTable('');
}

function isOnisTurn() {
  return againstOni && turn === PLAYER_TWO;
}

/* Plays one move for the player whose turn it is, then hands the turn on. */
function playMove(move) {
  if (isOver) return;
  const player = turn;
  if (movesMade === 0) addOne(gameCountName(game.id)); // the first move makes it a game played
  movesMade++;
  const movesAgain = game.play(move, player);
  const result = game.result(); // null while the game is still going
  let note = '';

  if (result !== null) {
    isOver = true;
    winner = result;
    if (againstOni) addToRecord(game.id, level, outcomeForVisitor());
  } else if (!movesAgain) {
    const next = otherPlayer(player);
    if (game.canMove(next)) turn = next;
    else
      note =
        playerName(next) +
        (playerName(next) === 'You' ? ' have' : ' has') +
        ' no move and passes. ';
  }

  drawTable(note);
  letOniMove();
}

/* Redraws the board, the scores and the status line. */
function drawTable(note) {
  const board = byId('board');
  board.className = 'board ' + game.id;
  board.innerHTML = '';
  const visitorCanMove = !isOver && !isOnisTurn();
  game.draw(board, visitorCanMove, turn, playMove);

  byId('count-a').textContent = game.score(PLAYER_ONE);
  byId('count-b').textContent = game.score(PLAYER_TWO);
  byId('name-a').textContent = playerName(PLAYER_ONE);
  byId('name-b').textContent = playerName(PLAYER_TWO);
  byId('score-a').classList.toggle('turn', !isOver && turn === PLAYER_ONE);
  byId('score-b').classList.toggle('turn', !isOver && turn === PLAYER_TWO);
  byId('status').textContent = statusText(note);
  drawRecord();
}
/* How the finished game went for the visitor, when playing Oni. */
function outcomeForVisitor() {
  if (!winner) return 'drawn';
  return winner === PLAYER_ONE ? 'won' : 'lost';
}
/* The visitor's record against Oni at this level, and the button to share a finished game. */
function drawRecord() {
  const record = byId('record');
  const text = againstOni ? recordText(recordFor(game.id, level)) : '';
  record.textContent = text;
  record.hidden = !text;
  byId('level').hidden = !againstOni;
  byId('share-result').hidden = !(isOver && againstOni);
}
/* The sentence a visitor shares after a game against Oni. */
function resultToShare() {
  const how = { won: 'I beat Oni at ', lost: 'Oni beat me at ', drawn: 'I drew with Oni at ' };
  return how[outcomeForVisitor()] + game.name + '. Can you beat her?';
}
/* Hands the result to the phone's share sheet, or copies it where there is none. */
async function shareResult() {
  if (!game || !isOver) return;
  const button = byId('share-result');
  const text = resultToShare();
  const address = location.origin + location.pathname;
  try {
    if (navigator.share) await navigator.share({ text, url: address });
    else {
      await navigator.clipboard.writeText(text + ' ' + address);
      button.textContent = 'Copied';
    }
  } catch {
    // The visitor closed the share sheet, or copying is not allowed here.
    return;
  }
  setTimeout(() => {
    button.textContent = 'Share the result';
  }, 1800);
}
function setLevel(newLevel) {
  level = newLevel;
  saveLevel(level);
  showLevel();
  startNewGame();
}
function showLevel() {
  byId('level-easy').setAttribute('aria-pressed', String(level === 'easy'));
  byId('level-hard').setAttribute('aria-pressed', String(level === 'hard'));
}

function statusText(note) {
  if (isOver) {
    if (!winner) return game.endText(0);
    return (
      playerName(winner) + (playerName(winner) === 'You' ? ' win' : ' wins') + game.endText(winner)
    );
  }
  if (isOnisTurn()) return note + 'Oni is thinking.';
  const whoMoves = againstOni ? 'Your move. ' : playerName(turn) + ' to move. ';
  return note + whoMoves + game.hint;
}

function setOpponent(playAgainstOni) {
  againstOni = playAgainstOni;
  if (game && game.resetMatch) game.resetMatch();
  byId('mode-cpu').setAttribute('aria-pressed', String(playAgainstOni));
  byId('mode-two').setAttribute('aria-pressed', String(!playAgainstOni));
  startNewGame();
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
  byId('share-result').addEventListener('click', shareResult);
  newGame.addEventListener('click', startNewGame);
  byId('mode-cpu').setAttribute('aria-pressed', String(againstOni));
  byId('mode-two').setAttribute('aria-pressed', String(!againstOni));
  showLevel();
}
