// The one way the server answers an API request: a JSON body with the security
// headers, and never kept in a cache.
import { withSecurityHeaders } from './security-headers.js';

/* A JSON response. Extra headers, such as a cookie, are added to the standard ones. */
export function jsonResponse(body, status = 200, extraHeaders) {
  const response = new Response(JSON.stringify(body), { status });
  return withSecurityHeaders(response, {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
}
