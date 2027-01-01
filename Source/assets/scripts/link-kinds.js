// What a saved link can be, and small helpers for the times in video notes.
// Both the server (worker/links.js) and the browser read this file.

export const LINK_TYPES = [
  { type: 'article', label: 'Article' },
  { type: 'video', label: 'Video' },
  { type: 'tool', label: 'Tool' },
  { type: 'repository', label: 'Repository' },
  { type: 'paper', label: 'Paper' },
  { type: 'talk', label: 'Talk' },
];

export function typeLabel(type) {
  const found = LINK_TYPES.find((entry) => entry.type === type);
  return found ? found.label : 'Link';
}

/* 754 -> "12:34", 3723 -> "1:02:03". */
export function formatTime(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const twoDigits = (number) => String(number).padStart(2, '0');
  const rest = twoDigits(whole % 60);
  return hours ? hours + ':' + twoDigits(minutes) + ':' + rest : minutes + ':' + rest;
}

/* "12:34" -> 754, "1:02:03" -> 3723, "90" -> 90. Null when the text is not a time. */
export function parseTime(text) {
  const parts = String(text).trim().split(':');
  if (parts.length > 3 || parts.some((part) => !/^\d{1,5}$/.test(part))) return null;
  return parts.reduce((total, part) => total * 60 + Number(part), 0);
}

/* The address that opens a YouTube video at a given second. */
export function youtubeAddressAt(videoId, seconds) {
  return (
    'https://www.youtube.com/watch?v=' +
    videoId +
    (seconds ? '&t=' + Math.floor(seconds) + 's' : '')
  );
}

/* The address Facebook's player needs for the video at an address, or null when it is not one Facebook video. */
export function facebookVideo(address) {
  const url = new URL(address);
  if (!/^((www|m|web)\.)?facebook\.com$/.test(url.hostname)) return null;
  const site = 'https://www.facebook.com';
  const isId = (text) => /^\d+$/.test(text || '');
  const parts = url.pathname.split('/').filter(Boolean);
  const last = parts[parts.length - 1];

  if ((parts[0] === 'reel' || parts[0] === 'reels') && isId(parts[1]))
    return site + '/reel/' + parts[1] + '/';
  if ((parts[0] === 'watch' || parts[0] === 'video.php') && isId(url.searchParams.get('v')))
    return site + '/watch/?v=' + url.searchParams.get('v');
  // facebook.com/<page>/videos/<id>, sometimes with the title before the id.
  if (parts[1] === 'videos' && isId(last)) return site + '/' + parts[0] + '/videos/' + last + '/';
  return null;
}

/*
 * The standard address of the post at an Instagram address, or null when it is not one post.
 * A post written as /p/ may be a photo; the address does not say, and Instagram's player shows either.
 */
export function instagramVideo(address) {
  const url = new URL(address);
  if (!/^(www\.)?instagram\.com$/.test(url.hostname)) return null;
  // instagram.com/reel/<code>, or the same after the name of the account.
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length < 2 || parts.length > 3) return null;
  const [kind, code] = parts.slice(-2);
  if (!['p', 'reel', 'reels', 'tv'].includes(kind) || !/^[A-Za-z0-9_-]+$/.test(code)) return null;
  return 'https://www.instagram.com/' + (kind === 'p' ? 'p' : 'reel') + '/' + code + '/';
}

/* The standard address of the video at a TikTok address, or null when it is not one video. */
export function tiktokVideo(address) {
  const url = new URL(address);
  if (!/^((www|m)\.)?tiktok\.com$/.test(url.hostname)) return null;
  const found = /^\/(@[A-Za-z0-9_.]+)\/video\/(\d+)\/?$/.exec(url.pathname);
  return found ? 'https://www.tiktok.com/' + found[1] + '/video/' + found[2] : null;
}

/*
 * A video from a site whose player cannot say where it is up to, so its notes carry no times.
 * Returns the name of the site and the address its player needs, or null for any other address.
 */
export function plainVideo(address) {
  const sites = { Facebook: facebookVideo, Instagram: instagramVideo, TikTok: tiktokVideo };
  for (const [site, find] of Object.entries(sites)) {
    const found = find(address);
    if (found) return { site, address: found };
  }
  return null;
}

/* Whether a link gets a picture of its page: articles, and the front page of any website. Videos have a player instead. */
export function wantsSnapshot(link) {
  const { pathname, search } = new URL(link.url);
  return link.type === 'article' || (link.type !== 'video' && pathname === '/' && !search);
}

/* The address of a link's picture. The time in it makes a new picture show at once. */
export function snapshotAddress(link) {
  return '/u/' + link.code + '/snapshot?taken=' + link.snapshot;
}
