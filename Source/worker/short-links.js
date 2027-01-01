// A short TikTok share link, such as vm.tiktok.com/<code>, does not hold the
// video's id: it only leads to the video's real address. This asks TikTok
// where it leads when a link is saved, so the real address is what is kept.
import { tiktokVideo } from '../assets/scripts/link-kinds.js';

const TIME_ALLOWED = 8000; // milliseconds to wait for TikTok
const MOST_STEPS = 3; // a short link may lead to another before the video

function isShortTiktok(url) {
  return (
    url.hostname === 'vm.tiktok.com' ||
    url.hostname === 'vt.tiktok.com' ||
    (/^(www\.)?tiktok\.com$/.test(url.hostname) && url.pathname.startsWith('/t/'))
  );
}

/*
 * The video address a short TikTok link leads to. Any other text comes back as
 * it was, and so does a short link that TikTok does not answer for or that
 * leads somewhere other than one video. Only TikTok's short links are asked.
 */
export async function fullAddress(text, ask = fetch) {
  let url;
  try {
    url = new URL(String(text).trim());
    for (let step = 0; step < MOST_STEPS && isShortTiktok(url); step++) {
      const response = await ask(url.href, {
        redirect: 'manual',
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; link-preview)' },
        signal: AbortSignal.timeout(TIME_ALLOWED),
      });
      const next = response.headers.get('Location');
      if (!next) break;
      url = new URL(next, url);
    }
  } catch {
    return text;
  }
  return tiktokVideo(url.href) ? url.href : text;
}
