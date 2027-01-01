// Cleans a web address before it is saved as a link: removes the parts that
// only exist to track who clicked, and writes video addresses one standard way
// so the same video is never saved twice.
//
import { instagramVideo, tiktokVideo } from '../assets/scripts/link-kinds.js';

// Only what is on the lists below is removed. Guessing would break links,
// because some sites need their query parameters to show the right page.

// Parameters that track a click. Removed from every address.
const TRACKING_PARAMETERS = new Set([
  'fbclid',
  'gclid',
  'gclsrc',
  'dclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'twclid',
  'ttclid',
  'li_fat_id',
  'yclid',
  'igshid',
  'igsh',
  'mc_cid',
  'mc_eid',
  'mkt_tok',
  '_hsenc',
  '_hsmi',
  'oly_anon_id',
  'oly_enc_id',
  'vero_id',
  'vero_conv',
  's_cid',
  'srsltid',
  'si',
  'ref',
  'ref_src',
  'ref_url',
  'referrer',
  'spm',
  'share_id',
  'share_source',
  'cmpid',
  'rdt',
  '_ga',
  '_gl',
]);

// Whole families of tracking parameters, by how their names start.
const TRACKING_PREFIXES = ['utm_', 'pk_', 'mtm_', 'hsa_', 'stm_', 'ga_'];

const YOUTUBE_SITES = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
]);

function isTracking(name) {
  const lowerName = name.toLowerCase();
  return (
    TRACKING_PARAMETERS.has(lowerName) ||
    TRACKING_PREFIXES.some((prefix) => lowerName.startsWith(prefix))
  );
}

/* The video id in a YouTube address of any shape, or null when it is not one video. */
export function youtubeVideoId(address) {
  let url;
  try {
    url = new URL(address);
  } catch {
    return null;
  }
  const looksLikeId = (text) => (/^[A-Za-z0-9_-]{11}$/.test(text || '') ? text : null);
  if (url.hostname === 'youtu.be') return looksLikeId(url.pathname.slice(1));
  if (!YOUTUBE_SITES.has(url.hostname)) return null;
  if (url.pathname === '/watch') return looksLikeId(url.searchParams.get('v'));
  const [, folder, id] = url.pathname.split('/');
  return ['shorts', 'embed', 'live', 'v'].includes(folder) ? looksLikeId(id) : null;
}

/*
 * Returns { url, removed } for a web address: the cleaned address and the
 * names of the parts that were taken out, so the admin page can show them.
 * Returns null when the text is not an http or https address.
 */
export function cleanAddress(text) {
  let url;
  try {
    url = new URL(String(text).trim());
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;

  // One video, however it was shared, becomes youtube.com/watch?v=...
  const videoId = youtubeVideoId(url.href);
  if (videoId) {
    const removed = [...url.searchParams.keys()].filter((name) => name !== 'v');
    return { url: 'https://www.youtube.com/watch?v=' + videoId, removed: [...new Set(removed)] };
  }

  // An Instagram post or a TikTok video needs nothing after its "?": all of it is about who shared it.
  const video = instagramVideo(url.href) || tiktokVideo(url.href);
  if (video) return { url: video, removed: [...new Set(url.searchParams.keys())] };

  const removed = [];
  for (const name of [...url.searchParams.keys()]) {
    if (isTracking(name)) {
      url.searchParams.delete(name);
      removed.push(name);
    }
  }
  // "#:~:text=..." highlights a phrase the sharer selected. It is not part of the page.
  if (url.hash.startsWith('#:~:')) {
    url.hash = '';
    removed.push('highlighted text');
  }
  if (url.hash === '#') url.hash = '';
  url.username = '';
  url.password = '';

  return { url: url.href.replace(/\?$/, '').replace(/\?#/, '#'), removed: [...new Set(removed)] };
}

/* The site an address belongs to, without "www.", such as "web.dev". */
export function siteOf(address) {
  return new URL(address).hostname.replace(/^www\./, '');
}
