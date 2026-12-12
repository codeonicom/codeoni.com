// Runs only for requests that match no file and are not a browser navigation
// (link-preview scrapers, crawlers, plain fetches). Page addresses get the
// site's one page; anything that looks like a file stays a 404.
export default {
  fetch(request, env) {
    const url = new URL(request.url);
    const last = url.pathname.split('/').pop();
    if (last.includes('.') || url.pathname.startsWith('/.')) {
      return new Response('Not found', { status: 404 });
    }
    return env.ASSETS.fetch(new Request(new URL('/', url), request));
  }
};
