// The visitor's own record against Oni: games won, lost and drawn, kept in the
// browser for each game and each of Oni's levels. Nothing is sent anywhere.
const RECORDS_KEY = 'codeoni-records';
const LEVEL_KEY = 'codeoni-oni-level';

// Storage can be blocked by the browser. The games work the same without it.
function recall(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function remember(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* not saved */
  }
}

function allRecords() {
  try {
    const records = JSON.parse(recall(RECORDS_KEY) || '{}');
    return records && typeof records === 'object' ? records : {};
  } catch {
    return {};
  }
}

/* The record for one game at one level, such as { won: 3, lost: 5, drawn: 1 }. */
export function recordFor(gameId, level) {
  const record = (allRecords()[gameId] || {})[level] || {};
  return {
    won: Number(record.won) || 0,
    lost: Number(record.lost) || 0,
    drawn: Number(record.drawn) || 0,
  };
}

/* Adds one finished game. "outcome" is 'won', 'lost' or 'drawn', from the visitor's side. */
export function addToRecord(gameId, level, outcome) {
  const records = allRecords();
  const record = recordFor(gameId, level);
  record[outcome]++;
  records[gameId] = { ...records[gameId], [level]: record };
  remember(RECORDS_KEY, JSON.stringify(records));
  return record;
}

/* The words shown under the scores, or '' before the first finished game. */
export function recordText(record) {
  if (!record.won && !record.lost && !record.drawn) return '';
  const drawn = record.drawn ? ' · Drawn ' + record.drawn : '';
  return 'Your record: Won ' + record.won + ' · Lost ' + record.lost + drawn;
}

/* How well Oni plays: 'easy' or 'hard'. Hard until the visitor chooses otherwise. */
export function savedLevel() {
  return recall(LEVEL_KEY) === 'easy' ? 'easy' : 'hard';
}
export function saveLevel(level) {
  remember(LEVEL_KEY, level);
}
