// What changes from one visitor and one moment to the next: the play and view
// counts, the visit totals in the footer, and this visitor's own reactions.
//
// The page itself is the same for everybody. These numbers are asked for once,
// as soon as the scripts start, with GET /api/state (see worker/page-state.js).
// Until they arrive the page shows no counts, and it works the same if they
// never do.
import { byId } from './dom.js';

/*
 * Filled in when the server answers. counts.js and reactions.js hold on to
 * these two objects, so what arrives is added to them rather than replacing them.
 */
export const pageState = { counts: {}, reactions: {} };

/* Asks the server, fills in pageState and the footer line, then calls onArrival so the page can show the numbers. */
export function loadPageState(onArrival) {
  fetch('/api/state')
    .then((response) => (response.ok ? response.json() : null))
    .then((reply) => {
      if (!reply) return;
      for (const [name, total] of Object.entries(reply.counts || {})) {
        // A count added on this page in the meantime is newer than the server's reply.
        pageState.counts[name] = Math.max(pageState.counts[name] || 0, total);
      }
      Object.assign(pageState.reactions, reply.reactions || {});
      byId('visits').textContent = reply.visits || '';
      onArrival();
    })
    .catch(() => {
      /* offline, or the server could not answer: the page stays as it is */
    });
}
