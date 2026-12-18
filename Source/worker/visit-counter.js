// Counts page loads by people and by bots, and keeps the two totals in the
// database table "visits": one row for "human", one row for "bot".
import { SITE_ADDRESS } from '../assets/scripts/site-pages.js';

// Words that appear in the User-Agent header of automated visitors.
const BOT_WORDS =
  /bot|crawl|spider|slurp|preview|fetch|curl|wget|python|java|http|monitor|headless|scan|lighthouse|facebookexternalhit|whatsapp/i;

const CREATE_TABLE =
  'CREATE TABLE IF NOT EXISTS visits (kind TEXT PRIMARY KEY, n INTEGER NOT NULL)';
const READ_TOTALS = 'SELECT kind, n FROM visits';
// Starts the row at 1, or adds 1 when the row is already there.
const ADD_ONE_VISIT =
  'INSERT INTO visits (kind, n) VALUES (?, 1) ON CONFLICT (kind) DO UPDATE SET n = n + 1';

/* 'bot' for automated visitors, 'human' for everyone else. A guess, based on how the visitor names itself. */
export function visitorKind(request) {
  const userAgent = request.headers.get('User-Agent') || '';
  return !userAgent || BOT_WORDS.test(userAgent) ? 'bot' : 'human';
}

/* Reads both totals. Creates the table first when the site has never counted before. */
async function readTotals(database) {
  const readRows = async () => (await database.prepare(READ_TOTALS).all()).results;
  let rows;
  try {
    rows = await readRows();
  } catch {
    await database.exec(CREATE_TABLE);
    rows = await readRows();
  }
  const totals = { human: 0, bot: 0 };
  for (const row of rows) totals[row.kind] = row.n;
  return totals;
}

/*
 * Counts this page load and returns the totals, such as { human: 12, bot: 3 }.
 * Only loads of the live site are counted, so previews and local testing do not
 * add to the numbers. Returns null when the database cannot be reached: a
 * failure here must never break a page.
 */
export async function countVisit(request, url, env, ctx) {
  try {
    const totals = await readTotals(env.DB);
    const isLiveSite = url.origin === SITE_ADDRESS && request.method === 'GET';
    if (isLiveSite) {
      const kind = visitorKind(request);
      totals[kind]++;
      // Save in the background, so the visitor does not wait for the database.
      ctx.waitUntil(env.DB.prepare(ADD_ONE_VISIT).bind(kind).run());
    }
    return totals;
  } catch {
    return null;
  }
}

/* The footer text for the totals, such as "1,204 visits · 87 bots". */
export function visitTotalsText(totals) {
  const count = (n, one, many) => n.toLocaleString('en') + ' ' + (n === 1 ? one : many);
  return count(totals.human, 'visit', 'visits') + ' · ' + count(totals.bot, 'bot', 'bots');
}
