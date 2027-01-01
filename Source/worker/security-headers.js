// The security headers sent with every page and with the "page not found" page.

// What a page is allowed to load: only files from this site. Scripts are not
// listed here, so no script may run unless a page adds its own script rule.
// A script may also ask CodeOni Passport who the visitor is, and nothing else outside.
// The only other outside exceptions are the YouTube, Facebook, Instagram and TikTok players,
// which a saved video's page may show in a frame. YouTube's comes from its no-cookie address.
const CONTENT_RULES =
  "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://passport.codeoni.com; frame-src https://www.youtube-nocookie.com https://www.facebook.com https://www.instagram.com https://www.tiktok.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

// Cloudflare's own visitor statistics script, which Cloudflare adds to pages itself.
const CLOUDFLARE_STATISTICS = 'https://static.cloudflareinsights.com';

const SECURITY_HEADERS = {
  'Content-Security-Policy': CONTENT_RULES,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

/*
 * The fingerprint of a piece of text written inside a <script> tag, in the
 * form the content rules expect. A tag whose text has this fingerprint may be
 * used; any other text written into the page may not.
 */
export async function fingerprintOf(text) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return 'sha256-' + btoa(String.fromCharCode(...new Uint8Array(bytes)));
}

/*
 * The content rules for a page. Scripts may come from this site's own files.
 * The one piece written into the page itself, the import map, is allowed by
 * its fingerprint. The same page can be sent to every visitor, since nothing
 * in the rules is made for one of them.
 */
export function contentRulesAllowingScripts(fingerprint) {
  return CONTENT_RULES + "; script-src 'self' '" + fingerprint + "' " + CLOUDFLARE_STATISTICS;
}

/* Returns a copy of the response with the security headers added, plus any extra headers given. */
export function withSecurityHeaders(response, extraHeaders) {
  const secured = new Response(response.body, response);
  const headers = { ...SECURITY_HEADERS, ...extraHeaders };
  for (const [name, value] of Object.entries(headers)) secured.headers.set(name, value);
  return secured;
}
