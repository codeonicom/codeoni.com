// The addresses that read the totals from before the launch, and the one that
// makes the clean start (see archive.js).
//
//   Anyone:
//     GET  /api/archive        the totals that were kept, or the totals so far when "taken" is null
//
//   The owner only (see admin-access.js):
//     GET  /api/admin/counts   what would be kept and reset. Changes nothing.
//     POST /api/admin/counts   { confirm: "RESET", withReactions: false } -> keeps the totals and resets them
import { isAdmin } from './admin-access.js';
import { hasSomethingToReset, readArchive, startAgain, totalsNow } from './archive.js';
import { jsonResponse } from './json-response.js';

const CONFIRM_WORD = 'RESET';
const SECONDS_THE_ARCHIVE_IS_KEPT = 3600; // it never changes once it is made

/*
 * GET /api/archive, for example:
 *
 *   { "taken": 1798743600, "reactionsReset": false,
 *     "visits": { "human": 12, "bot": 3 }, "counts": { "game:reversi": 4 } }
 */
export async function archiveResponse(request, env) {
  if (request.method !== 'GET') return jsonResponse({ error: 'Use GET.' }, 405);
  try {
    const archive = await readArchive(env);
    if (archive)
      return jsonResponse(archive, 200, {
        'Cache-Control': 'public, max-age=' + SECONDS_THE_ARCHIVE_IS_KEPT,
      });
    return jsonResponse({ taken: null, reactionsReset: false, ...(await totalsNow(env)) });
  } catch {
    return jsonResponse({ error: 'The numbers are not available right now.' }, 503);
  }
}

/* What the owner sees before deciding, and afterwards. */
async function previewResponse(env) {
  const [archive, now] = await Promise.all([readArchive(env), totalsNow(env)]);
  return jsonResponse({ archive, now, canReset: !archive && hasSomethingToReset(now) });
}

async function startAgainResponse(request, env) {
  const body = await request.json().catch(() => null);
  if (!body || body.confirm !== CONFIRM_WORD)
    return jsonResponse({ error: 'Type ' + CONFIRM_WORD + ' to confirm.' }, 400);

  const { refused, archive } = await startAgain(env, {
    withReactions: body.withReactions === true,
  });
  if (refused === 'already done')
    return jsonResponse(
      {
        error:
          'The counts are already archived and reset, at the time shown. If you pressed only once, that press did it.',
        archive,
      },
      409
    );
  if (refused)
    return jsonResponse({ error: 'Nothing has been counted yet. Nothing was changed.' }, 409);
  return jsonResponse({ archive, now: await totalsNow(env) });
}

/* /api/admin/counts */
export async function adminCountsResponse(request, url, env) {
  // Answered as "not found" so the address gives nothing away to anyone else.
  if (!(await isAdmin(request, env))) return jsonResponse({ error: 'Not found.' }, 404);
  try {
    if (request.method === 'GET') return await previewResponse(env);
    if (request.method !== 'POST')
      return jsonResponse({ error: 'That is not something this address does.' }, 405);
    // A change must come from this site's own pages, never from a form on another site.
    if (request.headers.get('Origin') !== url.origin)
      return jsonResponse({ error: 'Changes are made from the site itself.' }, 403);
    return await startAgainResponse(request, env);
  } catch {
    return jsonResponse(
      { error: 'The server could not answer. Reload this page to see whether anything changed.' },
      503
    );
  }
}
