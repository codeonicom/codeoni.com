// Pictures of saved websites and articles, taken by Cloudflare's own browser
// and kept in the database.
//
// Only the owner can have one taken. Some sites show a robot check or refuse,
// so the owner sees the picture in the editor and can take it again or remove it.
import { secondsNow, withTables } from './database.js';

const TIME_ALLOWED = 20000; // milliseconds for the page to load
const SETTLE_TIME = 2000; // then wait, so pictures and fonts can appear
const MOST_BYTES = 1500000; // a database row holds at most 2 MB

/* Takes a picture of the link's page and keeps it. Returns when it was taken, or null when it could not be. */
export async function takeSnapshot(env, link) {
  if (!env.BROWSER) return null;
  let picture;
  try {
    const reply = await env.BROWSER.quickAction('screenshot', {
      url: link.url,
      viewport: { width: 1280, height: 800 },
      gotoOptions: { waitUntil: 'load', timeout: TIME_ALLOWED },
      waitForTimeout: SETTLE_TIME,
      screenshotOptions: { type: 'webp', quality: 75 },
    });
    if (!reply.ok || !(reply.headers.get('Content-Type') || '').startsWith('image/')) return null;
    picture = await reply.arrayBuffer();
  } catch {
    return null; // the site did not answer in time, or refused
  }
  if (!picture.byteLength || picture.byteLength > MOST_BYTES) return null;

  const taken = secondsNow();
  await withTables(env, () =>
    env.DB.prepare('INSERT OR REPLACE INTO link_snapshots (code, image, taken) VALUES (?, ?, ?)')
      .bind(link.code, picture, taken)
      .run()
  );
  return taken;
}

export async function removeSnapshot(env, code) {
  await withTables(env, () =>
    env.DB.prepare('DELETE FROM link_snapshots WHERE code = ?').bind(code).run()
  );
}

/* The picture itself, or null. */
export async function snapshotImage(env, code) {
  const row = await withTables(env, () =>
    env.DB.prepare('SELECT image FROM link_snapshots WHERE code = ?').bind(code).first()
  );
  return row ? new Uint8Array(row.image) : null;
}
