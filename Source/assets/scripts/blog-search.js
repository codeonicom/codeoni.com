// Tags on blog posts, and the search box and topics beside the list on the Blog page.
//
// A post's tags are listed with the post in site-pages.js. What the Blog page
// is showing lives in the address, so any view can be shared:
//
//   /blog?tag=cloudflare       only posts with that tag
//   /blog?series=building-bingo  only the parts of that series, first part first
//   /blog?q=cookie             posts that mention the word, anywhere in their text
//
// A search looks through the full text of every post. Each post is a file of
// its own, so the first time the search box is used the posts are fetched (see
// page-loader.js); until they arrive a search reads titles, summaries and
// tags. The list of posts is in assets/pages/blog.html; a search or a topic
// hides the rows that do not match.
import { PAGES, allSeries } from './site-pages.js';
import { byId } from './dom.js';
import { element } from './page-data.js';
import { articleText } from './page-loader.js';

/* Every post, newest first: { path, view, title, posted, tags, text }. "text" is everything the search looks through. */
const posts = Object.keys(PAGES)
  .filter((path) => PAGES[path].posted)
  .sort((first, second) => PAGES[second].posted.localeCompare(PAGES[first].posted))
  .map((path) => {
    const page = PAGES[path];
    const tags = page.tags || [];
    return {
      path,
      view: page.view,
      title: page.title,
      posted: page.posted,
      tags,
      text: [page.title, page.description, ...tags].join(' ').toLowerCase(),
    };
  });

let askedForTexts = false;

/* Fetches the text of every post, once, and adds it to what the search looks through. */
function fetchPostTexts() {
  if (askedForTexts) return;
  askedForTexts = true;
  const arriving = posts.map((post) =>
    articleText(post.view).then(
      (text) => {
        post.text += ' ' + text.toLowerCase();
      },
      () => {
        /* this post stays searchable by its title, summary and tags */
      }
    )
  );
  // The search already on screen may match more posts now.
  Promise.all(arriving).then(() => {
    if (byId('blog-posts')) showMatchingPosts();
  });
}

function addressFor(view) {
  const query = new URLSearchParams();
  if (view.q) query.set('q', view.q);
  if (view.tag) query.set('tag', view.tag);
  if (view.series) query.set('series', view.series);
  const text = query.toString();
  return '/blog' + (text ? '?' + text : '');
}

/* What the address asks for: { q, tag, series }. */
function readView() {
  const query = new URLSearchParams(location.search);
  return {
    q: query.get('q') || '',
    tag: query.get('tag') || '',
    series: query.get('series') || '',
  };
}

/* The addresses of the posts in the series chosen, in reading order, or null when none is. */
function partsOf(slug) {
  const series = slug && allSeries().find((candidate) => candidate.slug === slug);
  return series ? series.paths : null;
}

function matches(post, view) {
  const parts = partsOf(view.series);
  if (parts && !parts.includes(post.path)) return false;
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

/* One button in a list beside the posts: a name and how many posts it stands for. Pressing the one already chosen lets go of it. */
function choiceButton(kind, value, name, count) {
  const button = element('button', '', name);
  button.type = 'button';
  button.dataset[kind] = value;
  button.append(' ', element('span', 'tally', String(count)));
  button.addEventListener('click', () =>
    changeView({ [kind]: readView()[kind] === value ? '' : value })
  );
  const item = element('li');
  item.append(button);
  return item;
}

/* The side panel: the search box, every series, then every topic, each with how many posts it has. */
function sidePanel(view) {
  const search = element('input', 'input');
  search.type = 'search';
  search.placeholder = 'Search the posts…';
  search.setAttribute('aria-label', 'Search the posts');
  search.value = view.q;
  search.addEventListener('focus', fetchPostTexts);
  search.addEventListener('input', () => changeView({ q: search.value.trim() }));

  const series = element('ul', 'topics series-list');
  series.setAttribute('aria-label', 'Show only the parts of a series, first part first');
  for (const { name, slug, paths } of allSeries())
    series.append(choiceButton('series', slug, name, paths.length));

  const topics = element('ul', 'topics');
  topics.setAttribute('aria-label', 'Show only posts on a topic');
  for (const [tag, count] of tagCounts())
    topics.append(choiceButton('tag', tag, topicName(tag), count));

  const parts = [search];
  if (series.children.length) parts.push(element('p', 'mono eyebrow', 'Series'), series);
  parts.push(element('p', 'mono eyebrow', 'Topics'), topics);
  return parts;
}

/*
 * Puts the rows in order: newest first, as they are written in blog.html, or
 * with a series chosen, its parts first, in reading order.
 */
function orderRows(list, parts) {
  const rows = [...list.children];
  rows.forEach((row, index) => {
    if (!row.dataset.place) row.dataset.place = String(index); // where the row was written
  });
  const pathOf = (row) => row.querySelector('a').getAttribute('href');
  const place = (row) => {
    const part = parts ? parts.indexOf(pathOf(row)) : -1;
    return part >= 0 ? part - parts.length : Number(row.dataset.place);
  };
  const inOrder = [...rows].sort((first, second) => place(first) - place(second));
  if (inOrder.some((row, index) => row !== rows[index])) list.append(...inOrder);
}

/* Hides the rows that do not match the search, the series and the topic, marks what is chosen, and says how many posts are left. */
function showMatchingPosts() {
  const view = readView();
  const list = byId('blog-posts');
  const shown = new Set(posts.filter((post) => matches(post, view)).map((post) => post.path));
  orderRows(list, partsOf(view.series));
  for (const row of list.children)
    row.hidden = !shown.has(row.querySelector('a').getAttribute('href'));
  for (const button of byId('blog-tools').querySelectorAll('[data-tag]'))
    button.setAttribute('aria-pressed', String(button.dataset.tag === view.tag));
  for (const button of byId('blog-tools').querySelectorAll('[data-series]'))
    button.setAttribute('aria-pressed', String(button.dataset.series === view.series));

  const count = byId('blog-count');
  count.hidden = !(view.q || view.tag || view.series);
  count.textContent =
    shown.size === 0 ? 'No posts match that.' : shown.size === 1 ? '1 post' : shown.size + ' posts';
}

export function showBlogPage() {
  const view = readView();
  if (view.q) fetchPostTexts(); // the address already holds a search
  byId('blog-tools').replaceChildren(...sidePanel(view));
  showMatchingPosts();
}

/* Puts a post's tags under its date, each one a link to the posts that share it. Called with the post now showing. */
export function showPostTags(section) {
  const post = posts.find((candidate) => candidate.view === section.dataset.view);
  const meta = section.querySelector('.meta');
  if (!post || !meta || !post.tags.length || meta.querySelector('.post-tags')) return;
  const tags = element('span', 'post-tags');
  for (const tag of post.tags) {
    const link = element('a', 'tag', topicName(tag));
    link.href = addressFor({ tag });
    link.setAttribute('aria-label', 'Posts about ' + topicName(tag));
    tags.append(link);
  }
  meta.append(tags);
}
