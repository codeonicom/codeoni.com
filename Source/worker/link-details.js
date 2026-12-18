// Looks up what a web address is about, so the admin page can fill in the
// form: a title, an author and a guess at the type. Everything found here is
// only a suggestion. The owner checks it before saving.
import { youtubeVideoId, siteOf } from './clean-address.js';
import { facebookVideo } from '../assets/scripts/link-kinds.js';

const TIME_ALLOWED = 8000; // milliseconds to wait for the other site
const MOST_TEXT_KEPT = 300;

const SITE_TYPES = {
  'github.com': 'repository',
  'gitlab.com': 'repository',
  'codeberg.org': 'repository',
  'arxiv.org': 'paper',
  'vimeo.com': 'video',
  'youtube.com': 'video',
};

function guessType(address) {
  if (facebookVideo(address)) return 'video';
  return SITE_TYPES[siteOf(address)] || 'article';
}

/* YouTube offers a small public description of every video: its title and channel. */
async function youtubeDetails(address) {
  const lookup = 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(address);
  const response = await fetch(lookup, { signal: AbortSignal.timeout(TIME_ALLOWED) });
  if (!response.ok) return {};
  const video = await response.json();
  return { title: video.title || '', author: video.author_name || '' };
}

/* Reads the title and author a page states about itself in its <head>. */
async function pageDetails(address) {
  const response = await fetch(address, {
    headers: { Accept: 'text/html', 'User-Agent': 'Mozilla/5.0 (compatible; link-preview)' },
    signal: AbortSignal.timeout(TIME_ALLOWED),
  });
  const isHtml = (response.headers.get('Content-Type') || '').includes('html');
  if (!response.ok || !isHtml) return {};

  const found = { title: '', shareTitle: '', author: '' };
  const keep = (name) => ({
    element(tag) {
      found[name] = found[name] || (tag.getAttribute('content') || '').trim();
    },
  });
  await new HTMLRewriter()
    .on('head > title', {
      text(chunk) {
        found.title += chunk.text;
      },
    })
    .on('meta[property="og:title"]', keep('shareTitle'))
    .on('meta[name="author"]', keep('author'))
    .on('meta[property="article:author"]', keep('author'))
    .transform(response)
    .arrayBuffer();

  // "article:author" is sometimes a profile address instead of a name.
  const author = found.author.startsWith('http') ? '' : found.author;
  return { title: (found.shareTitle || found.title).trim(), author };
}

/* Returns { title, author, type }. Fields it could not find are empty. */
export async function lookUpDetails(address) {
  let details = {};
  try {
    details = youtubeVideoId(address) ? await youtubeDetails(address) : await pageDetails(address);
  } catch {
    // The other site did not answer in time, or refused. The form starts empty.
  }
  return {
    title: (details.title || '').replace(/\s+/g, ' ').slice(0, MOST_TEXT_KEPT),
    author: (details.author || '').replace(/\s+/g, ' ').slice(0, MOST_TEXT_KEPT),
    type: guessType(address),
  };
}
