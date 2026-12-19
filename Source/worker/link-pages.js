// The two kinds of page that are not in the list in site-pages.js, because
// their addresses are not fixed:
//
//   /u/<code>       the page for one saved link. Adding ?go skips the page and
//                   opens the saved address directly. Adding /snapshot gives
//                   the picture of the saved page, when there is one.
//   /admin/links    where the owner adds and edits links.
//
// Both are still index.html, filled in by page-response.js. What the page
// needs to draw itself (the link, and which section to show) travels inside
// the page in the "page-data" tag, read by assets/scripts/page-data.js.
import { isAdmin } from './admin-access.js';
import { isCode, linkByCode } from './links.js';
import { notFoundResponse } from './not-found-page.js';
import { pageResponse } from './page-response.js';
import { withSecurityHeaders } from './security-headers.js';
import { snapshotImage } from './snapshots.js';
import { typeLabel } from '../assets/scripts/link-kinds.js';

const LINK_PATH = '/u/';
const SNAPSHOT_PART = '/snapshot';

function firstWords(text, longest) {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  return oneLine.length <= longest ? oneLine : oneLine.slice(0, longest - 1).trimEnd() + '…';
}

/* What search engines and link previews say about a link's page. */
function descriptionOf(link) {
  if (link.summary) return firstWords(link.summary, 200);
  const byAuthor = link.author ? ' by ' + link.author : '';
  return typeLabel(link.type) + byAuthor + ' on ' + link.site + ', saved by Pasan Ratnayake.';
}

export function isLinkPagePath(path) {
  return path.startsWith(LINK_PATH);
}

/* The picture of a link's page. Its address changes when it is taken again, so a public one can be kept for long. */
async function snapshotResponse(env, link) {
  const image = await snapshotImage(env, link.code);
  if (!image) return null;
  return withSecurityHeaders(new Response(image), {
    'Content-Type': 'image/webp',
    'Cache-Control': link.isPrivate ? 'private, no-store' : 'public, max-age=86400',
  });
}

export async function linkPageResponse(request, url, env, ctx) {
  const notFound = () => notFoundResponse(request, url, env, ctx);
  const isSnapshot = url.pathname.endsWith(SNAPSHOT_PART);
  const code = url.pathname.slice(LINK_PATH.length, isSnapshot ? -SNAPSHOT_PART.length : undefined);
  if (!isCode(code)) return notFound();

  let link;
  try {
    link = await linkByCode(env, code);
  } catch {
    return notFound();
  }
  const isOwner = await isAdmin(request, env);
  // A private link does not exist as far as anyone but the owner can tell.
  if (!link || (link.isPrivate && !isOwner)) return notFound();

  if (isSnapshot) return (await snapshotResponse(env, link)) || notFound();
  if (url.searchParams.has('go')) return Response.redirect(link.url, 302);

  const page = { view: 'link', menu: 'links', title: link.title, description: descriptionOf(link) };
  return pageResponse(request, url, page, env, ctx, {
    pageData: {
      path: url.pathname,
      page: { view: page.view, menu: page.menu, title: page.title },
      link,
      isOwner,
    },
    hideFromSearch: link.isPrivate,
  });
}

export async function adminLinksPageResponse(request, url, env, ctx) {
  if (!(await isAdmin(request, env))) return notFoundResponse(request, url, env, ctx);
  const page = {
    view: 'admin-links',
    menu: 'links',
    title: 'Manage links',
    description: 'Add and edit saved links.',
  };
  return pageResponse(request, url, page, env, ctx, {
    pageData: {
      path: url.pathname,
      page: { view: page.view, menu: page.menu, title: page.title },
      isOwner: true,
    },
    hideFromSearch: true,
  });
}
