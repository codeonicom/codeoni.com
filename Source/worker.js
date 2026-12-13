// Runs for every request except /assets/*. Sends each page its own title and
// description, redirects www and trailing slashes, and answers 404 for
// addresses that are not pages.
const SITE = 'CodeOni · Pasan Ratnayake';
const ORIGIN = 'https://codeoni.com';
const PAGES = {
  '/': ['', 'CodeOni is the personal site of Pasan Ratnayake, a software engineer: projects, notes on building software, and small games to play in the browser.'],
  '/projects': ['Projects', 'Side projects and experiments by Pasan Ratnayake.'],
  '/blog': ['Blog', 'Notes on software architecture, engineering lessons and things Pasan is learning.'],
  '/blog/hello-i-am-pasan': ['Hello, I am Pasan', 'Who Pasan Ratnayake is, why he built CodeOni and, for the curious, how the site is put together.'],
  '/playground': ['Playground', 'Three board games you can play right now in the browser, against Oni or a friend.'],
  '/playground/reversi': ['Reversi · Playground', 'Play Reversi on a 6 by 6 board against Oni or a friend.'],
  '/playground/four-in-a-row': ['Four in a row · Playground', 'Drop discs and line up four, against Oni or a friend.'],
  '/playground/dots-and-boxes': ['Dots and boxes · Playground', 'Draw lines, close boxes and claim the board, against Oni or a friend.'],
  '/about': ['About', 'About Pasan Ratnayake, the software engineer behind CodeOni, and where the name comes from.'],
  '/brand': ['Brand', 'The CodeOni symbol, mascot, colours and type.']
};
// Old addresses that now live somewhere else.
const MOVED = {
  '/blog/one-page-no-build-step': '/blog/hello-i-am-pasan'
};
const CSP = "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";
const HEADERS = {
  'Content-Security-Policy': CSP,
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()'
};
const NOT_FOUND = '<!DOCTYPE html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Page not found · ' + SITE + '</title><body style="margin:0;min-height:100vh;display:grid;place-content:center;gap:12px;text-align:center;background:#14121E;color:#F8F3ED;font:1.1rem system-ui,sans-serif"><h1 style="margin:0">Page not found</h1><p style="margin:0">There is nothing at this address.</p><p><a href="/" style="color:#FF8B24">Go to the home page</a></p></body></html>';

function withHeaders(response, extra) {
  const out = new Response(response.body, response);
  for (const [k, v] of Object.entries({ ...HEADERS, ...extra })) out.headers.set(k, v);
  return out;
}

const BOT = /bot|crawl|spider|slurp|preview|fetch|curl|wget|python|java|http|monitor|headless|scan|lighthouse|facebookexternalhit|whatsapp/i;
const UPSERT = 'INSERT INTO visits (kind, n) VALUES (?, 1) ON CONFLICT (kind) DO UPDATE SET n = n + 1';

/* Counts this page load on the live site and returns the totals. A failure here must never break a page. */
async function visits(request, url, env, ctx) {
  try {
    const agent = request.headers.get('User-Agent') || '';
    const kind = !agent || BOT.test(agent) ? 'bot' : 'human';
    const live = url.origin === ORIGIN && request.method === 'GET';
    const read = () => env.DB.prepare('SELECT kind, n FROM visits').all();
    let rows;
    try { rows = (await read()).results; }
    catch {
      await env.DB.exec('CREATE TABLE IF NOT EXISTS visits (kind TEXT PRIMARY KEY, n INTEGER NOT NULL)');
      rows = (await read()).results;
    }
    const total = { human: 0, bot: 0 };
    for (const row of rows) total[row.kind] = row.n;
    if (live) { total[kind]++; ctx.waitUntil(env.DB.prepare(UPSERT).bind(kind).run()); }
    return total;
  } catch { return null; }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.hostname === 'www.codeoni.com') {
      return Response.redirect(ORIGIN + url.pathname + url.search, 301);
    }
    if (url.pathname.length > 1 && url.pathname.endsWith('/')) {
      return Response.redirect(url.origin + url.pathname.replace(/\/+$/, '') + url.search, 301);
    }
    if (MOVED[url.pathname]) {
      return Response.redirect(url.origin + MOVED[url.pathname], 301);
    }
    const page = PAGES[url.pathname];
    if (!page) {
      return withHeaders(new Response(NOT_FOUND, { status: 404 }), { 'Content-Type': 'text/html; charset=utf-8' });
    }
    const [name, description] = page;
    const title = name ? name + ' · ' + SITE : SITE;
    const address = ORIGIN + url.pathname;
    const nonce = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16))));
    const total = await visits(request, url, env, ctx);
    const html = await env.ASSETS.fetch(new Request(new URL('/', url), request));
    const content = (value) => ({ element(e) { e.setAttribute('content', value); } });
    return withHeaders(new HTMLRewriter()
      .on('title', { element(e) { e.setInnerContent(title); } })
      .on('meta[name="description"]', content(description))
      .on('meta[property="og:title"]', content(title))
      .on('meta[property="og:description"]', content(description))
      .on('meta[property="og:url"]', content(address))
      .on('link[rel="canonical"]', { element(e) { e.setAttribute('href', address); } })
      .on('#visits', { element(e) { if (total) e.setInnerContent(total.human.toLocaleString('en') + (total.human === 1 ? ' visit · ' : ' visits · ') + total.bot.toLocaleString('en') + (total.bot === 1 ? ' bot' : ' bots')); } })
      .on('script', { element(e) { e.setAttribute('nonce', nonce); } })
      .transform(html), { 'Content-Security-Policy': CSP + "; script-src 'self' 'nonce-" + nonce + "'" });
  }
};
