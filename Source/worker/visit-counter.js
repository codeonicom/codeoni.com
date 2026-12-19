// Counts page loads by people and by bots, and keeps the two totals in the
// database table "visits": one row for "human", one row for "bot".
//
// A page load is counted on the server as the page goes out, so a bot that
// never runs the page's scripts is counted too. The totals shown in the footer
// are read separately, once the page has been drawn.
import { SITE_ADDRESS } from '../assets/scripts/site-pages.js';
import { CREATE_VISITS_TABLE } from './database.js';

// Words that appear in the User-Agent header of automated visitors.
const BOT_WORDS =
  /bot|crawl|spider|slurp|preview|fetch|curl|wget|python|java|http|monitor|headless|scan|lighthouse|facebookexternalhit|whatsapp/i;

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
    await database.exec(CREATE_VISITS_TABLE);
    rows = await readRows();
  }
  const totals = { human: 0, bot: 0 };
  for (const row of rows) totals[row.kind] = row.n;
  return totals;
}

/*
 * Counts this page load. Only loads of the live site are counted, so previews
 * and local testing do not add to the numbers. The count is saved in the
 * background: the visitor never waits for the database, and a failure here
 * never breaks a page.
 */
export function countVisit(request, url, env, ctx) {
  const isLiveSite = url.origin === SITE_ADDRESS && request.method === 'GET';
  if (!isLiveSite) return;
  try {
    const kind = visitorKind(request);
    const addOne = () => env.DB.prepare(ADD_ONE_VISIT).bind(kind).run();
    ctx.waitUntil(
      addOne()
        // The first visit ever: the table is not there yet.
        .catch(() => env.DB.exec(CREATE_VISITS_TABLE).then(addOne))
        .catch(() => {
          /* the database cannot be reached; this visit goes uncounted */
        })
    );
  } catch {
    // No database here. Nothing to count.
  }
}

/*
 * The totals so far, such as { human: 12, bot: 3 }. The page asks for them
 * after it has been drawn (see page-state.js). Returns null when the database
 * cannot be reached.
 */
export async function visitTotals(env) {
  try {
    return await readTotals(env.DB);
  } catch {
    return null;
  }
}

/* The footer text for the totals, such as "1,204 visits · 87 bots". */
export function visitTotalsText(totals) {
  const count = (n, one, many) => n.toLocaleString('en') + ' ' + (n === 1 ? one : many);
  return count(totals.human, 'visit', 'visits') + ' · ' + count(totals.bot, 'bot', 'bots');
}
