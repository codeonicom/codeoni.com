// The addresses the browser calls to read and change saved links.
//
//   Anyone:
//     GET    /api/links                   the list of links (the owner also gets private ones)
//
//   The owner only (see admin-access.js):
//     POST   /api/admin/links/preview     { url } -> the cleaned address and suggested details
//     POST   /api/admin/links             { url, ...fields } -> saves a new link
//     PUT    /api/admin/links/<code>      { ...fields } -> changes a link
//     DELETE /api/admin/links/<code>      removes a link
//     POST   /api/admin/links/<code>/snapshot   takes a picture of the link's page
//     DELETE /api/admin/links/<code>/snapshot   removes the picture
import { isAdmin } from './admin-access.js';
import { cleanAddress } from './clean-address.js';
import { lookUpDetails } from './link-details.js';
import {
  createLink,
  deleteLink,
  isCode,
  linkByCode,
  linkByUrl,
  listLinks,
  tidyLinkFields,
  updateLink
} from './links.js';
import { withSecurityHeaders } from './security-headers.js';
import { removeSnapshot, takeSnapshot } from './snapshots.js';

const ADMIN_PATH = '/api/admin/links';

function jsonResponse(body, status = 200) {
  const response = new Response(JSON.stringify(body), { status });
  return withSecurityHeaders(response, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store'
  });
}

async function readJsonBody(request) {
  try {
    const body = await request.json();
    return body && typeof body === 'object' ? body : null;
  } catch {
    return null;
  }
}

/* GET /api/links */
export async function linksListResponse(request, env) {
  if (request.method !== 'GET') return jsonResponse({ error: 'Use GET.' }, 405);
  try {
    const isOwner = await isAdmin(request, env);
    return jsonResponse({ links: await listLinks(env, { includePrivate: isOwner }), isOwner });
  } catch {
    return jsonResponse({ error: 'The links are not available right now.' }, 503);
  }
}

async function previewLink(env, body) {
  const cleaned = cleanAddress(body.url);
  if (!cleaned)
    return jsonResponse(
      { error: 'That is not a web address. It should start with http:// or https://.' },
      400
    );
  const existing = await linkByUrl(env, cleaned.url);
  if (existing)
    return jsonResponse({ url: cleaned.url, removed: cleaned.removed, existing: existing.code });
  return jsonResponse({
    url: cleaned.url,
    removed: cleaned.removed,
    existing: null,
    details: await lookUpDetails(cleaned.url)
  });
}

async function saveNewLink(env, body) {
  // Cleaned again here, so a link can never be saved uncleaned whatever the page sends.
  const cleaned = cleanAddress(body.url);
  if (!cleaned) return jsonResponse({ error: 'That is not a web address.' }, 400);
  const existing = await linkByUrl(env, cleaned.url);
  if (existing)
    return jsonResponse({ error: 'That address is already saved.', existing: existing.code }, 409);

  const fields = tidyLinkFields(body);
  if (!fields.title) return jsonResponse({ error: 'A link needs a title.' }, 400);
  return jsonResponse({ link: await createLink(env, cleaned.url, fields) }, 201);
}

async function changeLink(env, code, body) {
  if (!(await linkByCode(env, code)))
    return jsonResponse({ error: 'There is no link with that code.' }, 404);
  const fields = tidyLinkFields(body);
  if (!fields.title) return jsonResponse({ error: 'A link needs a title.' }, 400);
  return jsonResponse({ link: await updateLink(env, code, fields) });
}

async function changeSnapshot(env, code, method) {
  const link = await linkByCode(env, code);
  if (!link) return jsonResponse({ error: 'There is no link with that code.' }, 404);
  if (method === 'DELETE') {
    await removeSnapshot(env, code);
    return jsonResponse({ snapshot: null });
  }
  const taken = await takeSnapshot(env, link);
  return taken
    ? jsonResponse({ snapshot: taken })
    : jsonResponse({ error: 'A picture of that page could not be taken.' }, 502);
}

/* Everything under /api/admin/links */
export async function adminLinksResponse(request, url, env) {
  // Answered as "not found" so the address gives nothing away to anyone else.
  if (!(await isAdmin(request, env))) return jsonResponse({ error: 'Not found.' }, 404);
  // A change must come from this site's own pages, never from a form on another site.
  if (request.headers.get('Origin') !== url.origin)
    return jsonResponse({ error: 'Changes are made from the site itself.' }, 403);

  const rest = url.pathname.slice(ADMIN_PATH.length); // '', '/preview', '/<code>' or '/<code>/snapshot'
  const { method } = request;
  try {
    if (method === 'POST' && (rest === '' || rest === '/preview')) {
      const body = await readJsonBody(request);
      if (!body) return jsonResponse({ error: 'The request was not understood.' }, 400);
      return rest === '' ? await saveNewLink(env, body) : await previewLink(env, body);
    }

    const [code, part] = rest.slice(1).split('/');
    if (!isCode(code) || (part !== undefined && part !== 'snapshot'))
      return jsonResponse({ error: 'Not found.' }, 404);
    if (part && (method === 'POST' || method === 'DELETE'))
      return await changeSnapshot(env, code, method);
    if (part) return jsonResponse({ error: 'That is not something this address does.' }, 405);
    if (method === 'PUT') {
      const body = await readJsonBody(request);
      if (!body) return jsonResponse({ error: 'The request was not understood.' }, 400);
      return await changeLink(env, code, body);
    }
    if (method === 'DELETE') {
      await deleteLink(env, code);
      return jsonResponse({ deleted: code });
    }
    return jsonResponse({ error: 'That is not something this address does.' }, 405);
  } catch {
    return jsonResponse({ error: 'The change could not be saved. Please try again.' }, 503);
  }
}
