// The game on a table, kept and taken up again: in the browser's storage, so a
// reload does not lose it, and in memory, for "Undo" after it has been replaced.
// Nothing here touches the page. game-table.js does that.
//
// A "match" is what the table knows that the rules of the game do not:
// { againstOni, turn, movesMade, playedEasy }. One taken up again also has
// isOver and winner, which the rules work out.
import { PLAYER_ONE, PLAYER_TWO } from '../games/board.js';

const GAME_KEY_PREFIX = 'codeoni-game-';

let discarded = null; // the game just replaced, as text, until a move is made in the new one

function snapshotOf(game, { againstOni, turn, movesMade, playedEasy }) {
  return { againstOni, turn, movesMade, playedEasy, rules: game.save() };
}

/*
 * Puts a kept game back into the rules. Returns its match, or null when there is
 * none or it cannot be played. The rules may then be part loaded: start them again.
 */
export function takeUp(game, saved) {
  const isReadable =
    Boolean(saved) &&
    typeof saved.againstOni === 'boolean' &&
    typeof saved.playedEasy === 'boolean' &&
    [PLAYER_ONE, PLAYER_TWO].includes(saved.turn) &&
    Number.isInteger(saved.movesMade) &&
    saved.movesMade >= 0;
  if (!isReadable || !game.load(saved.rules, saved.turn)) return null;
  const winner = game.result();
  if (winner === null && !game.canMove(saved.turn)) return null;
  const { againstOni, turn, movesMade, playedEasy } = saved;
  return { againstOni, turn, movesMade, playedEasy, isOver: winner !== null, winner };
}

/* Kept until the tab is closed. Storage can be blocked: the games work the same without it. */
export function saveGame(game, match) {
  try {
    sessionStorage.setItem(GAME_KEY_PREFIX + game.id, JSON.stringify(snapshotOf(game, match)));
  } catch {
    /* not saved */
  }
}

/* What saveGame kept for this game, or null when there is none or it cannot be read. */
export function savedGame(gameId) {
  try {
    return JSON.parse(sessionStorage.getItem(GAME_KEY_PREFIX + gameId));
  } catch {
    return null;
  }
}

/* ---------- Undo ---------- */

/*
 * Whether starting again would lose anything: moves in this game, or, when the
 * opponent is being changed, rounds won in the games before it.
 */
export function hasSomethingToLose(game, movesMade, isChangingOpponent) {
  if (movesMade > 0) return true;
  const hasRounds = Boolean(game.resetMatch) && game.score(PLAYER_ONE) + game.score(PLAYER_TWO) > 0;
  return isChangingOpponent && hasRounds;
}

export function keepForUndo(game, match) {
  discarded = JSON.stringify(snapshotOf(game, match));
}

export function canUndo() {
  return discarded !== null;
}

export function forgetUndo() {
  discarded = null;
}

/* Takes the replaced game up again. Returns its match, or null when there is none. */
export function undo(game) {
  if (!canUndo()) return null;
  const match = takeUp(game, JSON.parse(discarded));
  forgetUndo();
  return match;
}
