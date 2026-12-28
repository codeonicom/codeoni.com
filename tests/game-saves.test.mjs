// The games kept and taken up again, Undo, and how a game counts in the record. Run with:  npm test
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { PLAYER_ONE, PLAYER_TWO, isGrid } from '../Source/assets/games/board.js';
import createReversi from '../Source/assets/games/reversi.js';
import createFourInARow from '../Source/assets/games/four-in-a-row.js';
import createDotsAndBoxes from '../Source/assets/games/dots-and-boxes.js';
import {
  canUndo,
  forgetUndo,
  hasSomethingToLose,
  keepForUndo,
  savedGame,
  saveGame,
  takeUp,
  undo,
} from '../Source/assets/scripts/game-saves.js';
import { levelChangeNote, recordLevel, wentEasy } from '../Source/assets/scripts/game-records.js';

const otherPlayer = (player) => (player === PLAYER_ONE ? PLAYER_TWO : PLAYER_ONE);
const toolkit = { PLAYER_ONE, PLAYER_TWO, otherPlayer, isGrid };

/* The browser's storage, as far as the games use it. */
const kept = new Map();
globalThis.sessionStorage = {
  setItem: (key, value) => kept.set(key, String(value)),
  getItem: (key) => (kept.has(key) ? kept.get(key) : null),
};

beforeEach(() => {
  kept.clear();
  forgetUndo();
});

/* A new game with these moves played, the players taking turns, and the table's side of it. */
function played(create, moves, againstOni = true) {
  const game = create(toolkit);
  game.start();
  let turn = PLAYER_ONE;
  for (const [index, move] of moves.entries()) {
    const movesAgain = game.play(move, turn);
    const isLast = index === moves.length - 1 && game.result() !== null;
    if (!movesAgain && !isLast) turn = otherPlayer(turn);
  }
  return { game, match: { againstOni, turn, movesMade: moves.length, playedEasy: false } };
}

const GAMES = [
  { create: createReversi, move: { row: 1, column: 2 }, words: 'played row 2, column 3' },
  { create: createFourInARow, move: 3, words: 'played column 4' },
  {
    create: createDotsAndBoxes,
    move: { direction: 'h', row: 0, column: 1 },
    words: 'drew the horizontal line at row 1, column 2',
  },
];

for (const { create, move, words } of GAMES) {
  const { game, match } = played(create, [move]);

  test(game.name + ': a saved game is taken up where it was left', () => {
    saveGame(game, match);
    const fresh = create(toolkit);
    fresh.start();
    const taken = takeUp(fresh, savedGame(game.id));
    assert.deepEqual(taken, { ...match, isOver: false, winner: null });
    assert.deepEqual(fresh.save(), JSON.parse(JSON.stringify(game.save())));
  });

  test(game.name + ': data that cannot be a game is refused', () => {
    const fresh = create(toolkit);
    fresh.start();
    for (const rules of [null, 7, 'x', {}, { squares: [], lines: {} }, { squares: [[9]] }])
      assert.equal(takeUp(fresh, { ...match, rules }), null, JSON.stringify(rules));
    for (const saved of [null, 7, {}, { ...match, turn: 3, rules: game.save() }])
      assert.equal(takeUp(fresh, saved), null, JSON.stringify(saved));
  });

  test(game.name + ': a move is put into words', () => {
    assert.equal(game.describeMove(move), words);
  });
}

test('storage that cannot be read gives no saved game', () => {
  kept.set('codeoni-game-four', '{broken');
  assert.equal(savedGame('four'), null);
  assert.equal(savedGame('dots'), null);
});

/* Takes a played game, changes what is saved of it and offers it to a fresh game. */
function refuses(create, moves, change) {
  const { game, match } = played(create, moves);
  const saved = structuredClone({ ...match, rules: game.save() });
  change(saved);
  const fresh = create(toolkit);
  fresh.start();
  assert.equal(takeUp(fresh, saved), null);
}

test('Dots and boxes: boxes and their sides have to agree', () => {
  const line = [{ direction: 'h', row: 0, column: 0 }];
  // Every line drawn and no box owned, with Oni to move: she would have nothing to play.
  refuses(createDotsAndBoxes, line, (saved) => {
    for (const rows of [saved.rules.lines.h, saved.rules.lines.v])
      for (const row of rows) row.fill(1);
  });
  refuses(createDotsAndBoxes, line, (saved) => (saved.rules.owners[2][2] = PLAYER_ONE));
  refuses(createDotsAndBoxes, line, (saved) => (saved.turn = PLAYER_ONE));
});

test('Four in a row: discs cannot float, and their number says whose turn it is', () => {
  refuses(createFourInARow, [3], (saved) => (saved.turn = PLAYER_ONE));
  refuses(createFourInARow, [3], (saved) => {
    saved.rules.squares[38] = 0;
    saved.rules.squares[3] = PLAYER_ONE;
    saved.rules.newestSquare = 3;
  });
  refuses(createFourInARow, [3, 3], (saved) => (saved.rules.squares[31] = PLAYER_ONE));
  refuses(createFourInARow, [3], (saved) => (saved.rules.newestSquare = 0));
});

test('Reversi: every disc is joined to the four in the middle', () => {
  const move = [{ row: 1, column: 2 }];
  refuses(createReversi, move, (saved) => (saved.rules.squares[5][5] = PLAYER_ONE));
  refuses(createReversi, move, (saved) => (saved.rules.squares[2][2] = 0));
  refuses(createReversi, [], (saved) => (saved.turn = PLAYER_TWO));
});

test('Undo brings back the replaced game, once', () => {
  const { game, match } = played(createFourInARow, [3, 2], false);
  const before = structuredClone(game.save());
  assert.equal(canUndo(), false);
  keepForUndo(game, match);
  game.start();
  assert.equal(canUndo(), true);
  assert.deepEqual(undo(game), { ...match, isOver: false, winner: null });
  assert.deepEqual(game.save(), before);
  assert.equal(canUndo(), false);
  assert.equal(undo(game), null);
});

test('Undo while Oni is thinking leaves it her turn', () => {
  const { game, match } = played(createReversi, [{ row: 1, column: 2 }]);
  keepForUndo(game, match);
  game.start();
  const back = undo(game);
  assert.equal(back.turn, PLAYER_TWO);
  assert.equal(back.againstOni, true);
  assert.equal(back.isOver, false);
  assert.ok(game.oniMove(false));
});

test('Undo on a finished game brings it back finished, with its winner and rounds', () => {
  const { game, match } = played(createFourInARow, [0, 1, 0, 1, 0, 1, 0]);
  assert.equal(game.result(), PLAYER_ONE);
  keepForUndo(game, match);
  game.start();
  const back = undo(game);
  assert.equal(back.isOver, true);
  assert.equal(back.winner, PLAYER_ONE);
  assert.equal(game.score(PLAYER_ONE), 1);
});

test('there is something to lose after a move, or when changing opponent would drop rounds', () => {
  const { game } = played(createFourInARow, [0, 1, 0, 1, 0, 1, 0]);
  assert.equal(hasSomethingToLose(game, 7, false), true);
  game.start();
  assert.equal(hasSomethingToLose(game, 0, false), false);
  assert.equal(hasSomethingToLose(game, 0, true), true);
  game.resetMatch();
  assert.equal(hasSomethingToLose(game, 0, true), false);
});

test('a change of level in the middle of a game is said, and not otherwise', () => {
  assert.equal(levelChangeNote('easy', 3, false), 'Oni goes easy from her next move. ');
  assert.equal(levelChangeNote('hard', 3, false), 'Oni plays hard from her next move. ');
  assert.equal(levelChangeNote('easy', 0, false), '');
  assert.equal(levelChangeNote('easy', 9, true), '');
});

test('a game counts as easy if Oni went easy for any of her moves', () => {
  const countsAs = (moves) =>
    recordLevel(moves.reduce((soFar, [byOni, level]) => wentEasy(soFar, byOni, level), false));
  const oni = true;
  const visitor = false;
  assert.equal(countsAs([[oni, 'hard']]), 'hard');
  assert.equal(countsAs([[oni, 'hard'], [oni, 'easy'], [oni, 'hard']]), 'easy'); // prettier-ignore
  assert.equal(countsAs([[oni, 'hard'], [visitor, 'easy']]), 'hard'); // prettier-ignore
});
