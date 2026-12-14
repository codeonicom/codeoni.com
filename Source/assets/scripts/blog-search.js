// Tags on blog posts, and the search box and tag filters on the Blog page.
//
// A post's tags are listed with the post in site-pages.js. What the Blog page
// is showing lives in the address, so any view can be shared:
//
//   /blog?tag=cloudflare       only posts with that tag
//   /blog?q=cookie             posts that mention the word, anywhere in their text
//
// Nothing is fetched: every post is already in the page, so the search reads
// the posts' own text.
import { PAGES } from './site-pages.js';
import { byId } from './dom.js';
import { element } from './page-data.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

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
      text: [page.title, page.description, ...tags, body ? body.textContent : ''].join(' ').toLowerCase()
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

/* "2026-12-14" as "14 December 2026". */
function longDay(day) {
  const [year, month, date] = day.split('-').map(Number);
  return date + ' ' + MONTHS[month - 1] + ' ' + year;
}

function matches(post, view) {
  if (view.tag && !post.tags.includes(view.tag)) return false;
  return view.q.toLowerCase().split(/\s+/).filter(Boolean).every((word) => post.text.includes(word));
}

/* Changes what is shown, and the address with it. */
function changeView(changes, { keepFocus = false } = {}) {
  history.replaceState(null, '', addressFor({ ...readView(), ...changes }));
  drawBlog(keepFocus);
}

/* Every tag in use with how many posts carry it, most used first. */
function tagCounts() {
  const counts = new Map();
  for (const post of posts) for (const tag of post.tags) counts.set(tag, (counts.get(tag) || 0) + 1);
  return [...counts].sort((first, second) => second[1] - first[1] || first[0].localeCompare(second[0]));
}

function toolbar(view) {
  const search = element('input', 'input');
  search.type = 'search';
  search.placeholder = 'Search the posts…';
  search.setAttribute('aria-label', 'Search the posts');
  search.value = view.q;
  search.addEventListener('input', () => changeView({ q: search.value.trim() }, { keepFocus: true }));

  const tags = element('div', 'row');
  tags.setAttribute('role', 'group');
  tags.setAttribute('aria-label', 'Show only posts with a tag');
  for (const [tag, count] of tagCounts()) {
    const button = element('button', 'chip', tag);
    button.type = 'button';
    button.setAttribute('aria-pressed', String(view.tag === tag));
    button.append(' ', element('span', 'tally', String(count)));
    // Pressing the tag that is already chosen lets go of it.
    button.addEventListener('click', () => changeView({ tag: view.tag === tag ? '' : tag }));
    tags.append(button);
  }

  const tools = element('div', 'links-tools');
  tools.append(search, tags);
  return tools;
}

function resultsList(shown) {
  const results = element('div', 'blog-results');
  results.setAttribute('aria-live', 'polite');
  const count = shown.length === 1 ? '1 post' : shown.length + ' posts';
  results.append(element('p', 'mono eyebrow', shown.length ? count : 'No posts match that.'));

  const list = element('ul', 'plist no-pic');
  for (const post of shown) {
    const link = element('a');
    link.href = post.path;
    const words = element('span');
    words.append(element('strong', '', post.title + '.'), element('small', '', [longDay(post.posted), ...post.tags].join(' · ')));
    link.append(words);
    const item = element('li');
    item.append(link);
    list.append(item);
  }
  if (shown.length) results.append(list);
  return results;
}

function drawBlog(keepFocus) {
  const view = readView();
  const isFiltering = Boolean(view.q || view.tag);

  // With nothing asked for, the page shows its usual layout. A search or a tag swaps it for the matching posts.
  byId('blog-latest').hidden = isFiltering;
  const results = isFiltering ? resultsList(posts.filter((post) => matches(post, view))) : element('div', 'blog-results');
  results.hidden = !isFiltering;

  // While typing, only the results are redrawn, so the search box keeps its place and focus.
  const tools = byId('blog-tools');
  if (keepFocus && tools.querySelector('.blog-results')) tools.querySelector('.blog-results').replaceWith(results);
  else tools.replaceChildren(toolbar(view), results);
}

export function showBlogPage() {
  drawBlog(false);
}

/* Puts each post's tags under its date, each one a link to the posts that share it. */
export function startPostTags() {
  for (const post of posts) {
    const meta = document.querySelector('[data-view="' + PAGES[post.path].view + '"] .meta');
    if (!meta || !post.tags.length) continue;
    const tags = element('span', 'post-tags');
    for (const tag of post.tags) {
      const link = element('a', 'tag', tag);
      link.href = addressFor({ tag });
      link.setAttribute('aria-label', 'Posts tagged ' + tag);
      tags.append(link);
    }
    meta.append(tags);
  }
}
