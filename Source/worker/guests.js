// Guest accounts. A visitor gets one the first time they do something the site
// should remember, such as reacting to a post. Nobody has to sign up.
//
// How a guest is recognised:
//   1. The server makes a long random secret and gives it to the browser in a cookie.
//   2. The database stores a fingerprint (a one-way hash) of that secret as the
//      account's id, never the secret itself. So a copy of the database is not
//      enough to pretend to be anyone.
//   3. On later requests the browser sends the cookie back, the server takes
//      the fingerprint again and looks the account up.
//
// A guest who has not been seen for 30 days is deleted, together with the
// record of which reactions were theirs. The reaction totals stay.
import { secondsNow, withTables } from './database.js';

// The "__Host-" prefix makes browsers accept the cookie only over a secure
// connection and only for this exact site.
const COOKIE_NAME = '__Host-guest';
const COOKIE_LIFETIME = 400 * 24 * 60 * 60; // seconds; the longest browsers allow. The 30 day rule is enforced in the database.
const ONE_DAY = 24 * 60 * 60;
const GUEST_LIFETIME = 30 * ONE_DAY;

/* The secret from the request's cookie, or null when there is none. */
function secretFrom(request) {
  const cookies = request.headers.get('Cookie') || '';
  for (const cookie of cookies.split(';')) {
    const [name, value] = cookie.trim().split('=');
    if (name === COOKIE_NAME && /^[0-9a-f]{64}$/.test(value || '')) return value;
  }
  return null;
}

function toHex(bytes) {
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/* The account id for a secret: its SHA-256 fingerprint. */
async function accountIdFor(secret) {
  return toHex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret)));
}

/*
 * The account id this request's cookie stands for, or null when it carries no
 * cookie. Does not check that the account still exists: a deleted account
 * simply has nothing stored under its id.
 */
export async function accountIdFrom(request) {
  const secret = secretFrom(request);
  return secret ? accountIdFor(secret) : null;
}

/*
 * Finds the guest behind this request, or makes a new one. Returns the account
 * id and, for a new guest, the Set-Cookie header to send back.
 */
export async function findOrCreateGuest(request, env, ctx) {
  const now = secondsNow();
  const existingId = await accountIdFrom(request);
  if (existingId) {
    const found = await withTables(env, () =>
      env.DB.prepare('SELECT id FROM accounts WHERE id = ?').bind(existingId).first()
    );
    if (found) return { accountId: existingId, setCookie: null };
  }

  const secret = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const accountId = await accountIdFor(secret);
  await withTables(env, () =>
    env.DB.prepare("INSERT INTO accounts (id, kind, created, last_seen) VALUES (?, 'guest', ?, ?)")
      .bind(accountId, now, now)
      .run()
  );
  // A new guest is a good moment to clear out the ones who have gone quiet.
  ctx.waitUntil(deleteQuietGuests(env));

  const setCookie =
    COOKIE_NAME +
    '=' +
    secret +
    '; Path=/; Max-Age=' +
    COOKIE_LIFETIME +
    '; HttpOnly; Secure; SameSite=Lax';
  return { accountId, setCookie };
}

/* Records that the guest behind this request was active today. Writes at most once a day per guest. */
export async function noteSeen(request, env, ctx) {
  try {
    const accountId = await accountIdFrom(request);
    if (!accountId) return;
    const now = secondsNow();
    const update = env.DB.prepare(
      'UPDATE accounts SET last_seen = ? WHERE id = ? AND last_seen < ?'
    )
      .bind(now, accountId, now - ONE_DAY)
      .run();
    ctx.waitUntil(
      update.catch(() => {
        /* the tables may not exist yet */
      })
    );
  } catch {
    // No database here. Nothing to record.
  }
}

/* Deletes guests not seen for 30 days, and the record of which reactions were theirs. */
export async function deleteQuietGuests(env) {
  const cutoff = secondsNow() - GUEST_LIFETIME;
  try {
    await env.DB.batch([
      env.DB.prepare(
        "DELETE FROM reactions WHERE account IN (SELECT id FROM accounts WHERE kind = 'guest' AND last_seen < ?)"
      ).bind(cutoff),
      env.DB.prepare("DELETE FROM accounts WHERE kind = 'guest' AND last_seen < ?").bind(cutoff)
    ]);
  } catch {
    // Cleaning up can wait for the next new guest.
  }
}
