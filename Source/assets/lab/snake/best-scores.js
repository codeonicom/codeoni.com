// The most apples eaten on each size of board, by the bot and by the visitor.
// They are kept in the visitor's own browser. Nothing is sent anywhere.
const BEST_KEY = 'codeoni-snake-best';

let best = null; // { '17x15': { bot: 231, you: 14 } }, read the first time it is needed

// Storage can be blocked by the browser. The scores then last until the page is closed.
function readSaved() {
  try {
    const saved = JSON.parse(localStorage.getItem(BEST_KEY) || '{}');
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
}
function save() {
  try {
    localStorage.setItem(BEST_KEY, JSON.stringify(best));
  } catch {
    /* not saved */
  }
}

/* The best scores on one size of board, such as { bot: 231, you: 14 }. Nought until there is one. */
export function bestOn(cols, rows) {
  best ??= readSaved();
  const scores = best[cols + 'x' + rows] || {};
  return { bot: Number(scores.bot) || 0, you: Number(scores.you) || 0 };
}

/* Notes a score by 'bot' or 'you', and keeps it when it is the best so far. */
export function noteScore(cols, rows, driver, apples) {
  const scores = bestOn(cols, rows);
  if (apples <= scores[driver]) return;
  best[cols + 'x' + rows] = { ...scores, [driver]: apples };
  save();
}
