// Tags on blog posts, and the search box and topics beside the list on the Blog page.
//
// A post's tags are listed with the post in site-pages.js. What the Blog page
// is showing lives in the address, so any view can be shared:
//
//   /blog?tag=cloudflare       only posts with that tag
//   /blog?q=cookie             posts that mention the word, anywhere in their text
//
// Nothing is fetched: every post is already in the page, so the search reads
// the posts' own text. The list of posts is in index.html; a search or a topic
// hides the rows that do not match.
import { PAGES } from './site-pages.js';
import { byId } from './dom.js';
import { element } from './page-data.js';

/* Every post, newest first: { path, title, posted, tags, text }. "text" is everything the search looks through. */
const posts = Object.keys(PAGES)
  .filter((path) => PAGES[path].posted)
  .sort((first, second) => PAGES[second].posted.localeCompare(PAGES[first].posted))
  .map((path) => {
    const page = PAGES[path];
    const body = document.querySelector('[data-view="' + page.view + '"] .article-body');
    const tags = page.tags || [];
    return {
      path,
      title: page.title,
      posted: page.posted,
      tags,
      text: [page.title, page.description, ...tags, body ? body.textContent : '']
        .join(' ')
        .toLowerCase(),
    };
  });

function addressFor(view) {
  const query = new URLSearchParams();
  if (view.q) query.set('q', view.q);
  if (view.tag) query.set('tag', view.tag);
  const text = query.toString();
  return '/blog' + (text ? '?' + text : '');
}

/* What the address asks for: { q, tag }. */
function readView() {
  const query = new URLSearchParams(location.search);
  return { q: query.get('q') || '', tag: query.get('tag') || '' };
}

function matches(post, view) {
  if (view.tag && !post.tags.includes(view.tag)) return false;
  return view.q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => post.text.includes(word));
}

/* Changes what is shown, and the address with it. */
function changeView(changes) {
  history.replaceState(null, '', addressFor({ ...readView(), ...changes }));
  showMatchingPosts();
}

/* Every tag in use with how many posts carry it, most used first. */
function tagCounts() {
  const counts = new Map();
  for (const post of posts)
    for (const tag of post.tags) counts.set(tag, (counts.get(tag) || 0) + 1);
  return [...counts].sort(
    (first, second) => second[1] - first[1] || first[0].localeCompare(second[0])
  );
}

/* "building-this-site" as "Building this site". */
function topicName(tag) {
  const words = tag.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/* The side panel: the search box, then every topic with how many posts it has. */
function sidePanel(view) {
  const search = element('input', 'input');
  search.type = 'search';
  search.placeholder = 'Search the posts…';
  search.setAttribute('aria-label', 'Search the posts');
  search.value = view.q;
  search.addEventListener('input', () => changeView({ q: search.value.trim() }));

  const topics = element('ul', 'topics');
  topics.setAttribute('aria-label', 'Show only posts on a topic');
  for (const [tag, count] of tagCounts()) {
    const button = element('button', '', topicName(tag));
    button.type = 'button';
    button.dataset.tag = tag;
    button.append(' ', element('span', 'tally', String(count)));
    // Pressing the topic that is already chosen lets go of it.
    button.addEventListener('click', () => changeView({ tag: readView().tag === tag ? '' : tag }));
    const item = element('li');
    item.append(button);
    topics.append(item);
  }
  return [search, element('p', 'mono eyebrow', 'Topics'), topics];
}

/* Hides the rows that do not match the search and the topic, marks the chosen topic, and says how many posts are left. */
function showMatchingPosts() {
  const view = readView();
  const shown = new Set(posts.filter((post) => matches(post, view)).map((post) => post.path));
  for (const row of byId('blog-posts').children)
    row.hidden = !shown.has(row.querySelector('a').getAttribute('href'));
  for (const button of byId('blog-tools').querySelectorAll('[data-tag]'))
    button.setAttribute('aria-pressed', String(button.dataset.tag === view.tag));

  const count = byId('blog-count');
  count.hidden = !(view.q || view.tag);
  count.textContent =
    shown.size === 0 ? 'No posts match that.' : shown.size === 1 ? '1 post' : shown.size + ' posts';
}

export function showBlogPage() {
  byId('blog-tools').replaceChildren(...sidePanel(readView()));
  showMatchingPosts();
}

/* Puts each post's tags under its date, each one a link to the posts that share it. */
export function startPostTags() {
  for (const post of posts) {
    const meta = document.querySelector('[data-view="' + PAGES[post.path].view + '"] .meta');
    if (!meta || !post.tags.length) continue;
    const tags = element('span', 'post-tags');
    for (const tag of post.tags) {
      const link = element('a', 'tag', topicName(tag));
      link.href = addressFor({ tag });
      link.setAttribute('aria-label', 'Posts about ' + topicName(tag));
      tags.append(link);
    }
    meta.append(tags);
  }
}
