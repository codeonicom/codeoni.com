// The icon files that programs ask for at fixed addresses without reading the
// page: /favicon.ico (feed readers, search engines, older browsers) and
// /apple-touch-icon.png (a phone's home screen). The files are in
// assets/icons/.
//
// The icon in the browser tab is not one of these. It is drawn in the page, in
// the visitor's accent colour, by assets/scripts/theme-controls.js.
import { withSecurityHeaders } from './security-headers.js';

const ICON_FILES = {
  '/favicon.ico': { file: '/assets/icons/favicon.ico', type: 'image/x-icon' },
  '/apple-touch-icon.png': { file: '/assets/icons/apple-touch-icon.png', type: 'image/png' },
  '/apple-touch-icon-precomposed.png': {
    file: '/assets/icons/apple-touch-icon.png',
    type: 'image/png',
  },
};

/* Answers an icon address, or returns null for any other address. */
export async function iconResponse(url, env) {
  const icon = ICON_FILES[url.pathname];
  if (!icon) return null;
  const file = await env.ASSETS.fetch(new URL(icon.file, url));
  if (!file.ok) return null;
  return withSecurityHeaders(new Response(file.body), {
    'Content-Type': icon.type,
    'Cache-Control': 'public, max-age=604800',
  });
}
