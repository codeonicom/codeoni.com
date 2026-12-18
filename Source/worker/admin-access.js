// Decides whether a request comes from the site's owner.
//
// The site has no passwords of its own. The admin pages sit behind Cloudflare
// Access, which asks for a sign-in before a request ever reaches this code and
// then attaches a signed pass (a JSON Web Token) saying who signed in. This
// file checks that pass: that Cloudflare really signed it, that it was issued
// for this site's admin area, and that it has not expired.
//
// Two settings say which Access account to trust. Without them nobody is the
// owner, so the admin pages stay closed until Access is set up:
//
//   ACCESS_TEAM_DOMAIN   such as "yourteam.cloudflareaccess.com"
//   ACCESS_AUD           the "Application Audience" tag of the Access application
//
// When running on your own computer there is no Access. Starting the local
// server with  npx wrangler dev --var ADMIN_LOCAL:yes  opens the admin pages
// there, and only for addresses on localhost.

const LOCAL_SITES = new Set(['localhost', '127.0.0.1']);
const KEYS_LIFETIME = 60 * 60 * 1000; // re-read Cloudflare's signing keys once an hour

let signingKeys = { readAt: 0, teamDomain: '', byId: {} };

function fromBase64Url(text) {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
}

function readJson(base64Url) {
  return JSON.parse(new TextDecoder().decode(fromBase64Url(base64Url)));
}

/* The pass Access attached to the request: in a header on protected pages, in a cookie elsewhere on the site. */
function passFrom(request) {
  const fromHeader = request.headers.get('Cf-Access-Jwt-Assertion');
  if (fromHeader) return fromHeader;
  const cookies = request.headers.get('Cookie') || '';
  for (const cookie of cookies.split(';')) {
    const [name, value] = cookie.trim().split('=');
    if (name === 'CF_Authorization' && value) return value;
  }
  return null;
}

/* Cloudflare's public keys for this Access account, by key id. */
async function signingKeysFor(teamDomain) {
  const isFresh =
    signingKeys.teamDomain === teamDomain && Date.now() - signingKeys.readAt < KEYS_LIFETIME;
  if (isFresh) return signingKeys.byId;

  const response = await fetch('https://' + teamDomain + '/cdn-cgi/access/certs');
  if (!response.ok) throw new Error('Could not read the Access signing keys.');
  const { keys } = await response.json();
  const byId = {};
  for (const key of keys) {
    byId[key.kid] = await crypto.subtle.importKey(
      'jwk',
      key,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
  }
  signingKeys = { readAt: Date.now(), teamDomain, byId };
  return byId;
}

async function isValidPass(pass, teamDomain, audience) {
  const parts = pass.split('.');
  if (parts.length !== 3) return false;
  const [headerPart, payloadPart, signaturePart] = parts;

  const header = readJson(headerPart);
  if (header.alg !== 'RS256') return false;
  const key = (await signingKeysFor(teamDomain))[header.kid];
  if (!key) return false;

  const signedText = new TextEncoder().encode(headerPart + '.' + payloadPart);
  const signatureIsGenuine = await crypto.subtle.verify(
    'RSASSA-PKCS1-v1_5',
    key,
    fromBase64Url(signaturePart),
    signedText
  );
  if (!signatureIsGenuine) return false;

  const payload = readJson(payloadPart);
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  const nowInSeconds = Date.now() / 1000;
  return (
    audiences.includes(audience) &&
    payload.iss === 'https://' + teamDomain &&
    typeof payload.exp === 'number' &&
    payload.exp > nowInSeconds
  );
}

/* True when the request comes from the signed-in owner. Any doubt means no. */
export async function isAdmin(request, env) {
  try {
    const url = new URL(request.url);
    if (env.ADMIN_LOCAL === 'yes' && LOCAL_SITES.has(url.hostname)) return true;

    const teamDomain = env.ACCESS_TEAM_DOMAIN;
    const audience = env.ACCESS_AUD;
    const pass = passFrom(request);
    if (!teamDomain || !audience || !pass) return false;
    return await isValidPass(pass, teamDomain, audience);
  } catch {
    return false;
  }
}
