// What changes from one visitor and one moment to the next: the play and view
// counts, the visit totals in the footer, and this visitor's own reactions.
//
// None of it is written into the page. The page itself is the same for
// everybody, so it can be kept ready near each visitor and sent at once. The
// page then asks for these numbers with GET /api/state and fills them in
// (see assets/scripts/page-state.js).
import { readCounts } from './counters.js';
import { visitTotals, visitTotalsText } from './visit-counter.js';
import { myReactions } from './reactions.js';
import { noteSeen } from './guests.js';
import { jsonResponse } from './json-response.js';

/*
 * Answers GET /api/state with, for example:
 *
 *   { "counts": { "game:reversi": 12 }, "visits": "1,204 visits · 87 bots",
 *     "reactions": { "/blog/hello-i-am-pasan": "like" } }
 *
 * The three are read side by side. Any that cannot be read comes back empty.
 */
export async function pageStateResponse(request, env, ctx) {
  if (request.method !== 'GET') return jsonResponse({ error: 'Use GET.' }, 405);

  const [counts, totals, reactions] = await Promise.all([
    readCounts(env),
    visitTotals(env),
    myReactions(request, env).catch(() => ({})),
  ]);
  // Only a visitor with a guest cookie has a visit to record.
  await noteSeen(request, env, ctx);

  return jsonResponse({
    counts,
    visits: totals ? visitTotalsText(totals) : '',
    reactions,
  });
}
