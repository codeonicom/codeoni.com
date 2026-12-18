// Reactions to blog posts. Each account has at most one reaction per post.
// Choosing the same one again takes it back; choosing another swaps it.
//
// The page sends a reaction with a POST request to /api/reactions (see
// assets/scripts/reactions.js). Two things are stored:
//   - in "reactions": which reaction this account chose, so it can be shown
//     as chosen and changed later;
//   - in "counters": a running total per post and kind, so showing the totals
//     never means counting rows.
import { PAGES } from '../assets/scripts/site-pages.js';
import { REACTIONS, reactionCountName } from '../assets/scripts/reaction-kinds.js';
import { secondsNow, withTables } from './database.js';
import { accountIdFrom, findOrCreateGuest } from './guests.js';
import { visitorKind } from './visit-counter.js';
import { withSecurityHeaders } from './security-headers.js';

const KINDS = REACTIONS.map((reaction) => reaction.kind);

const READ_MINE = 'SELECT kind FROM reactions WHERE account = ? AND post = ?';
const READ_ALL_MINE = 'SELECT post, kind FROM reactions WHERE account = ?';
const SAVE_MINE =
  'INSERT INTO reactions (account, post, kind, created) VALUES (?, ?, ?, ?) ON CONFLICT (account, post) DO UPDATE SET kind = excluded.kind, created = excluded.created';
const REMOVE_MINE = 'DELETE FROM reactions WHERE account = ? AND post = ?';
const ADD_ONE =
  'INSERT INTO counters (name, n) VALUES (?, 1) ON CONFLICT (name) DO UPDATE SET n = n + 1';
const TAKE_ONE = 'UPDATE counters SET n = MAX(n - 1, 0) WHERE name = ?';
const MARK_SEEN = 'UPDATE accounts SET last_seen = ? WHERE id = ?';

function jsonResponse(body, status, extraHeaders) {
  const response = new Response(JSON.stringify(body), { status });
  return withSecurityHeaders(response, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    ...extraHeaders
  });
}

/*
 * The reactions the visitor behind this request has chosen, by post, such as
 * { "/blog/hello-i-am-pasan": "love" }. Empty for a visitor without a guest
 * cookie, and when the database cannot be reached.
 */
export async function myReactions(request, env) {
  try {
    const accountId = await accountIdFrom(request);
    if (!accountId) return {};
    const { results } = await env.DB.prepare(READ_ALL_MINE).bind(accountId).all();
    const mine = {};
    for (const row of results) mine[row.post] = row.kind;
    return mine;
  } catch {
    return {};
  }
}

/* What the page asked for: a blog post and one of the known reactions. Null when it is anything else. */
async function requestedReaction(request) {
  try {
    const { post, kind } = await request.json();
    const isBlogPost = Boolean(PAGES[post] && PAGES[post].posted);
    return isBlogPost && KINDS.includes(kind) ? { post, kind } : null;
  } catch {
    return null;
  }
}

/* The totals for one post, such as { useful: 3, love: 1, fun: 0, think: 0 }. */
async function totalsFor(env, post) {
  const names = KINDS.map((kind) => reactionCountName(post, kind));
  const placeholders = names.map(() => '?').join(', ');
  const { results } = await env.DB.prepare(
    'SELECT name, n FROM counters WHERE name IN (' + placeholders + ')'
  )
    .bind(...names)
    .all();
  const totals = {};
  for (const kind of KINDS) totals[kind] = 0;
  for (const row of results) totals[row.name.slice(row.name.lastIndexOf(':') + 1)] = row.n;
  return totals;
}

/*
 * Answers POST /api/reactions. Saves, swaps or takes back the visitor's
 * reaction and replies with the post's new totals and the visitor's choice:
 *
 *   { "totals": { "useful": 3, "love": 1, "fun": 0, "think": 0 }, "mine": "love" }
 *
 * A visitor without a guest account gets one here, and the reply carries its cookie.
 */
export async function reactionsResponse(request, url, env, ctx) {
  if (request.method !== 'POST') return jsonResponse({ error: 'Use POST.' }, 405);

  // Only a person using this site's own pages may react.
  const cameFromThisSite = request.headers.get('Origin') === url.origin;
  if (!cameFromThisSite || visitorKind(request) !== 'human')
    return jsonResponse({ error: 'Reactions are sent from the site itself.' }, 403);

  const wanted = await requestedReaction(request);
  if (!wanted)
    return jsonResponse({ error: 'That is not a post and a reaction this site knows.' }, 400);
  const { post, kind } = wanted;

  try {
    const { accountId, setCookie } = await findOrCreateGuest(request, env, ctx);
    const now = secondsNow();

    const mine = await withTables(env, async () => {
      const current = await env.DB.prepare(READ_MINE).bind(accountId, post).first();
      const takingItBack = Boolean(current) && current.kind === kind;

      // All of these succeed together or not at all, so the totals cannot drift from the choices.
      const changes = [env.DB.prepare(MARK_SEEN).bind(now, accountId)];
      if (current)
        changes.push(env.DB.prepare(TAKE_ONE).bind(reactionCountName(post, current.kind)));
      if (takingItBack) {
        changes.push(env.DB.prepare(REMOVE_MINE).bind(accountId, post));
      } else {
        changes.push(env.DB.prepare(SAVE_MINE).bind(accountId, post, kind, now));
        changes.push(env.DB.prepare(ADD_ONE).bind(reactionCountName(post, kind)));
      }
      await env.DB.batch(changes);
      return takingItBack ? null : kind;
    });

    const totals = await totalsFor(env, post);
    return jsonResponse({ totals, mine }, 200, setCookie ? { 'Set-Cookie': setCookie } : {});
  } catch {
    return jsonResponse({ error: 'Reactions are not available right now.' }, 503);
  }
}
