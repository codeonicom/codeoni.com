// Keeps a running total for each thing the site counts: how many times each
// game has been played, each blog post viewed and each tool visited.
// The totals are in the database table "counters", one row per name, such as
// "game:reversi", "post:/blog/hello-i-am-pasan" or "tool:dink:games".
//
// The page reports a play or a view by sending a POST request to /api/counts
// (see assets/scripts/counts.js). A tool that lives at its own address, such
// as Dink, sends the same request from there. The names that may be counted,
// and the address each may be counted from, are listed in
// assets/scripts/site-pages.js.
import { SITE_ADDRESS, countNames, addressThatCounts } from '../assets/scripts/site-pages.js';
import { visitorKind } from './visit-counter.js';
import { withSecurityHeaders } from './security-headers.js';

const CREATE_TABLE =
  'CREATE TABLE IF NOT EXISTS counters (name TEXT PRIMARY KEY, n INTEGER NOT NULL)';
const READ_ALL = 'SELECT name, n FROM counters';
// Starts the row at 1, or adds 1 when the row is already there. Gives back the new total.
const ADD_ONE =
  'INSERT INTO counters (name, n) VALUES (?, 1) ON CONFLICT (name) DO UPDATE SET n = n + 1 RETURNING n';

/*
 * Every total, such as { "game:reversi": 12, "post:/blog/hello-i-am-pasan": 40 }.
 * Creates the table first when the site has never counted before. Returns an
 * empty list when the database cannot be reached: a failure here must never
 * break a page.
 */
export async function readCounts(env) {
  try {
    const readRows = async () => (await env.DB.prepare(READ_ALL).all()).results;
    let rows;
    try {
      rows = await readRows();
    } catch {
      await env.DB.exec(CREATE_TABLE);
      rows = await readRows();
    }
    const counts = {};
    for (const row of rows) counts[row.name] = row.n;
    return counts;
  } catch {
    return {};
  }
}

function jsonResponse(body, status) {
  const response = new Response(JSON.stringify(body), { status });
  return withSecurityHeaders(response, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store'
  });
}

/* The name the page asked to count, or null when the request does not name one we count. */
async function requestedName(request) {
  try {
    const { name } = await request.json();
    return countNames().includes(name) ? name : null;
  } catch {
    return null;
  }
}

/*
 * Answers POST /api/counts. Adds one to the named total and replies with the
 * new total, such as { "n": 13 }.
 *
 * Only a person using the live site, or the live copy of an outside tool,
 * adds to a total. Previews, local testing, bots and requests sent from
 * anywhere else get the current total back unchanged.
 */
export async function countsResponse(request, url, env) {
  if (request.method !== 'POST') return jsonResponse({ error: 'Use POST.' }, 405);

  const name = await requestedName(request);
  if (!name) return jsonResponse({ error: 'Nothing by that name is counted.' }, 400);

  const isLiveSite = url.origin === SITE_ADDRESS;
  const cameFromTheRightPlace =
    request.headers.get('Origin') === addressThatCounts(name, url.origin);
  const isPerson = visitorKind(request) === 'human';

  try {
    if (isLiveSite && cameFromTheRightPlace && isPerson) {
      const row = await env.DB.prepare(ADD_ONE).bind(name).first();
      return jsonResponse({ n: row.n }, 200);
    }
    const counts = await readCounts(env);
    return jsonResponse({ n: counts[name] || 0 }, 200);
  } catch {
    return jsonResponse({ error: 'The count is not available right now.' }, 503);
  }
}
