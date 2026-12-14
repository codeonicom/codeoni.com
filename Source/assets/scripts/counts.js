// Play counts for the games and view counts for the blog posts.
//
// The totals arrive with the page: the server puts them on the <html> tag as
// data-counts. Any tag with data-count="a name" shows the total for that name:
//
//   <p data-count="game:reversi"></p>   ->   Played 128 times
//
// When a game is played or a post is opened, the page tells the server with a
// POST request to /api/counts. The server (worker/counters.js) adds one and
// replies with the new total, which is then shown.
import { root, all } from './dom.js';

const counts = readCountsSentWithPage();
const countedDuringThisVisit = new Set();

function readCountsSentWithPage() {
  try {
    return JSON.parse(root.dataset.counts || '{}');
  } catch {
    return {};
  }
}

/* The words shown for a total. Nothing is shown until there is something to count. */
function countText(name, total) {
  if (!total) return '';
  const number = total.toLocaleString('en');
  if (name.startsWith('game:')) return 'Played ' + number + (total === 1 ? ' time' : ' times');
  return number + (total === 1 ? ' view' : ' views');
}

/* For other scripts that keep totals here, such as reactions.js. */
export function countFor(name) {
  return counts[name] || 0;
}
export function setCount(name, total) {
  counts[name] = total;
}

/* Writes the total into every tag that asks for this name. */
export function showCount(name) {
  for (const tag of all('[data-count="' + name + '"]')) tag.textContent = countText(name, counts[name]);
}

export function showAllCounts() {
  for (const tag of all('[data-count]')) {
    if (tag.dataset.count) showCount(tag.dataset.count);
  }
}

/* Tells the server to add one, then shows the new total. If the request fails, the page carries on without it. */
export function addOne(name) {
  fetch('/api/counts', { method: 'POST', body: JSON.stringify({ name }) })
    .then((response) => (response.ok ? response.json() : null))
    .then((reply) => {
      if (!reply || typeof reply.n !== 'number') return;
      counts[name] = reply.n;
      showCount(name);
    })
    .catch(() => { /* offline, or the server said no */ });
}

/* The same, but at most once until the page is reloaded. Used for post views, so going back and forth does not add up. */
export function addOneOncePerVisit(name) {
  if (countedDuringThisVisit.has(name)) return;
  countedDuringThisVisit.add(name);
  addOne(name);
}
