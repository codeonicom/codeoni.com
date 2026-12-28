// Tags on blog posts, and the search box and topics beside the list on the Blog page.
//
// A post's tags are listed with the post in site-pages.js. What the Blog page
// is showing lives in the address, so any view can be shared:
//
//   /blog?category=tech        only posts of that kind (see CATEGORIES in site-pages.js)
//   /blog?tag=cloudflare       only posts with that tag
//   /blog?series=building-bingo  only the parts of that series, first part first
//   /blog?q=cookie             posts that mention the word, anywhere in their text
//
// A search looks through the full text of every post. Each post is a file of
// its own, so the first time the search box is used the posts are fetched (see
// page-loader.js); until they arrive a search reads titles, summaries and
// tags. The list of posts is in assets/pages/blog.html; a search or a topic
// hides the rows that do not match.
import {
  CATEGORIES,
  PAGES,
  TAGS_THAT_BECAME_SERIES,
  allSeries,
  categoryName,
  seriesSlug,
} from './site-pages.js';
import { publishedPosts } from './post-lists.js';
import { byId } from './dom.js';
import { element } from './page-data.js';
import { articleText } from './page-loader.js';

/* Every post published by then, newest first: { path, view, category, tags, text }. */
export function searchablePosts(now) {
  return publishedPosts(now).map((path) => {
    const page = PAGES[path];
    const tags = page.tags || [];
    return {
      path,
      view: page.view,
      category: page.category,
      tags,
      text: [page.title, page.description, ...tags].join(' ').toLowerCase(),
    };
  });
}

/* The posts the Blog page lists. Worked out each time it is shown, so a post appears on its day. */
let posts = [];
const fetchedTexts = new Map(); // by post address: the post's whole text, once it has arrived
const askedFor = new Set(); // addresses of the posts whose text has been asked for

/* Fetches the text of each post not asked for yet, for the search to look through. */
function fetchPostTexts() {
  const missing = posts.filter((post) => !askedFor.has(post.path));
  if (!missing.length) return;
  const arriving = missing.map((post) => {
    askedFor.add(post.path);
    return articleText(post.view).then(
      (text) => fetchedTexts.set(post.path, text.toLowerCase()),
      () => {
        /* this post stays searchable by its title, summary and tags */
      }
    );
  });
  // The search already on screen may match more posts now.
  Promise.all(arriving).then(() => {
    if (byId('blog-posts')) showMatchingPosts();
  });
}

function addressFor(view) {
  const query = new URLSearchParams();
  if (view.category) query.set('category', view.category);
  if (view.q) query.set('q', view.q);
  if (view.tag) query.set('tag', view.tag);
  if (view.series) query.set('series', view.series);
  const text = query.toString();
  return '/blog' + (text ? '?' + text : '');
}

/* What the address asks for: { q, tag, series, category }. */
function readView() {
  const query = new URLSearchParams(location.search);
  return {
    q: query.get('q') || '',
    tag: query.get('tag') || '',
    series: query.get('series') || '',
    category: query.get('category') || '',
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
  if (view.category && post.category !== view.category) return false;
  if (view.tag && !post.tags.includes(view.tag)) return false;
  return view.q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => (post.text + ' ' + (fetchedTexts.get(post.path) || '')).includes(word));
}

/*
 * Changes what is shown, and the address with it. A choice gets its own place
 * in the history, so Back returns to the view before it; typing in the search
 * box only rewrites the address.
 */
function changeView(changes, { typing = false } = {}) {
  const address = addressFor({ ...readView(), ...changes });
  if (typing) history.replaceState(history.state, '', address);
  else if (address !== location.pathname + location.search) {
    const state = { ...history.state, scroll: window.scrollY };
    history.replaceState(state, '');
    history.pushState(state, '', address);
  }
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

/* "real-time" as "Real time". */
function topicName(tag) {
  const words = tag.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/*
 * The tabs under the heading: every post, then each kind of post that has
 * one. With only one kind in use there is nothing to choose, and no tabs.
 */
function categoryTabs() {
  const inUse = Object.keys(CATEGORIES)
    .map((category) => [category, posts.filter((post) => post.category === category).length])
    .filter(([, count]) => count > 0);
  if (inUse.length < 2) return [];
  return [['', posts.length], ...inUse].map(([category, count]) => {
    const tab = element('button', '', category ? CATEGORIES[category] : 'All');
    tab.type = 'button';
    tab.dataset.category = category;
    tab.append(' ', element('span', 'tally', String(count)));
    tab.addEventListener('click', () => changeView({ category }));
    return tab;
  });
}

/* Says what kind of post each row is, before its date. */
function showCategoryOnRows(list) {
  for (const post of posts) {
    const line = list.querySelector('a[href="' + post.path + '"] small');
    const name = categoryName(post);
    if (line && name && !line.querySelector('.category'))
      line.prepend(element('span', 'category', name));
  }
}

/* One topic beside the posts, as a chip: its name and how many posts carry it. Pressing the one already chosen lets go of it. */
function topicChip(tag, count) {
  const chip = element('button', '', topicName(tag));
  chip.type = 'button';
  chip.dataset.tag = tag;
  chip.append(' ', element('span', 'tally', String(count)));
  chip.addEventListener('click', () => changeView({ tag: readView().tag === tag ? '' : tag }));
  const item = element('li');
  item.append(chip);
  return item;
}

/*
 * One series beside the posts, as a card: its name, then how many parts it
 * has. A series is something to read through, so it looks like a thing to
 * open; a topic only narrows the list, so it is a small chip.
 */
function seriesCard(name, slug, partCount) {
  const card = element('button');
  card.type = 'button';
  card.dataset.series = slug;
  card.append(
    element('strong', '', name),
    element('small', 'mono', partCount + (partCount === 1 ? ' part' : ' parts') + ' · in order')
  );
  card.addEventListener('click', () =>
    changeView({ series: readView().series === slug ? '' : slug })
  );
  const item = element('li');
  item.append(card);
  return item;
}

/* The side panel: the search box, every series as a card, then every topic as a chip with how many posts it has. */
function sidePanel(view) {
  const search = element('input', 'input');
  search.type = 'search';
  search.placeholder = 'Search the posts…';
  search.setAttribute('aria-label', 'Search the posts');
  search.value = view.q;
  search.addEventListener('focus', fetchPostTexts);
  search.addEventListener('input', () => changeView({ q: search.value.trim() }, { typing: true }));

  const series = element('ul', 'series-list');
  series.setAttribute('aria-label', 'Show only the parts of a series, first part first');
  for (const { name, slug, paths } of allSeries()) {
    const out = posts.filter((post) => paths.includes(post.path)).length;
    if (out) series.append(seriesCard(name, slug, out));
  }

  const topics = element('ul', 'topics');
  topics.setAttribute('aria-label', 'Show only posts on a topic');
  for (const [tag, count] of tagCounts()) topics.append(topicChip(tag, count));

  const parts = [search];
  if (series.children.length) parts.push(element('p', 'mono eyebrow', 'Series'), series);
  parts.push(element('p', 'mono eyebrow', 'Topics'), topics);
  return parts;
}

/*
 * The newest post published is the featured one. blog.html features the row
 * written first, which may not be out yet.
 */
export function featureNewest(list, newestPath) {
  for (const link of list.querySelectorAll('a.post')) {
    const newest = link.getAttribute('href') === newestPath;
    link.hidden = false; // the row around it is what gets hidden
    for (const name of ['latest', 'panel', 'pop']) link.classList.toggle(name, newest);
    const mark = link.querySelector(':scope > .eyebrow');
    if (newest && !mark) link.prepend(element('span', 'mono eyebrow', 'Latest'));
    else if (!newest && mark) mark.remove();
  }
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

/* The filters in force, in words, such as "search “cache”, topic Cloudflare". */
function filtersInUse(view) {
  const series = allSeries().find((candidate) => candidate.slug === view.series);
  return [
    view.q && 'search “' + view.q + '”',
    view.category && (CATEGORIES[view.category] || view.category) + ' posts',
    view.tag && 'topic ' + topicName(view.tag),
    view.series && 'series ' + (series ? series.name : view.series),
  ]
    .filter(Boolean)
    .join(', ');
}

/* Drops the search and every filter, and puts the keyboard on the first post. */
function showAllPosts() {
  byId('blog-tools').querySelector('input').value = '';
  changeView({ q: '', tag: '', series: '', category: '' });
  const first = byId('blog-posts').querySelector('li:not([hidden]) a');
  if (first) first.focus();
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
  for (const tab of byId('blog-categories').children)
    tab.setAttribute('aria-pressed', String(tab.dataset.category === view.category));

  const count = byId('blog-count');
  const filters = filtersInUse(view);
  count.hidden = !filters;
  if (shown.size === 0) count.textContent = 'No posts match: ' + filters + '.';
  else count.textContent = shown.size === 1 ? '1 post' : shown.size + ' posts';
  byId('blog-reset').hidden = !filters || shown.size > 0;
}

/* An old link to a tag that is now a series is changed to show that series. */
function followOldTag() {
  const view = readView();
  const series = TAGS_THAT_BECAME_SERIES[view.tag];
  if (series)
    history.replaceState(
      history.state,
      '',
      addressFor({ ...view, tag: '', series: view.series || seriesSlug(series) })
    );
}

export function showBlogPage() {
  posts = searchablePosts(Date.now());
  followOldTag();
  const view = readView();
  // The address already holds a search, or one was started before and a post has come out since.
  if (view.q || askedFor.size) fetchPostTexts();
  byId('blog-tools').replaceChildren(...sidePanel(view));
  byId('blog-categories').replaceChildren(...categoryTabs());
  showCategoryOnRows(byId('blog-posts'));
  featureNewest(byId('blog-posts'), posts[0]?.path);
  byId('blog-reset').onclick = showAllPosts;
  showMatchingPosts();
}

/* Puts a post's category and its tags under its date, each one a link to the posts that share it. Called with the post now showing. */
export function showPostTags(section) {
  // A post opened before its date still shows its tags, so this looks at every page.
  const post = Object.values(PAGES).find(
    (page) => page.posted && page.view === section.dataset.view
  );
  const meta = section.querySelector('.meta');
  const category = post && categoryName(post);
  if (!post || !meta || meta.querySelector('.post-tags')) return;
  const postTags = post.tags || [];
  if (!category && !postTags.length) return;
  const tags = element('span', 'post-tags');
  if (category) {
    const link = element('a', 'tag fill', category);
    link.href = addressFor({ category: post.category });
    link.setAttribute('aria-label', 'Every ' + category + ' post');
    tags.append(link);
  }
  for (const tag of postTags) {
    const link = element('a', 'tag', topicName(tag));
    link.href = addressFor({ tag });
    link.setAttribute('aria-label', 'Posts about ' + topicName(tag));
    tags.append(link);
  }
  meta.append(tags);
}
