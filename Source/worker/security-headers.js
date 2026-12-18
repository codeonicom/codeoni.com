// The security headers sent with every page and with the "page not found" page.

// What a page is allowed to load: only files from this site. Scripts are not
// listed here, so no script may run unless a page adds its own script rule.
// The only outside exceptions are the YouTube and Facebook players, which a saved
// video's page may show in a frame. YouTube's comes from its no-cookie address.
const CONTENT_RULES =
  "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-src https://www.youtube-nocookie.com https://www.facebook.com; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

const SECURITY_HEADERS = {
  'Content-Security-Policy': CONTENT_RULES,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

/* A random value made fresh for each page. Only script tags carrying it may run. */
export function createScriptPass() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...randomBytes));
}

/* The content rules for a page, with scripts allowed from this site and from tags carrying the pass. */
export function contentRulesAllowingScripts(scriptPass) {
  return CONTENT_RULES + "; script-src 'self' 'nonce-" + scriptPass + "'";
}

/* Returns a copy of the response with the security headers added, plus any extra headers given. */
export function withSecurityHeaders(response, extraHeaders) {
  const secured = new Response(response.body, response);
  const headers = { ...SECURITY_HEADERS, ...extraHeaders };
  for (const [name, value] of Object.entries(headers)) secured.headers.set(name, value);
  return secured;
}
