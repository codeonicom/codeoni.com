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
import { byId } from './dom.js';
import { element } from './page-data.js';
import { articleText } from './page-loader.js';

/* Every post, newest first: { path, view, category, title, posted, tags, text }. "text" is everything the search looks through. */
const posts = Object.keys(PAGES)
  .filter((path) => PAGES[path].posted)
  .sort((first, second) => PAGES[second].posted.localeCompare(PAGES[first].posted))
  .map((path) => {
    const page = PAGES[path];
    const tags = page.tags || [];
    return {
      path,
      view: page.view,
      category: page.category,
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
    element('small', 'mono', partCount + ' parts · in order')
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
  search.addEventListener('input', () => changeView({ q: search.value.trim() }));

  const series = element('ul', 'series-list');
  series.setAttribute('aria-label', 'Show only the parts of a series, first part first');
  for (const { name, slug, paths } of allSeries())
    series.append(seriesCard(name, slug, paths.length));

  const topics = element('ul', 'topics');
  topics.setAttribute('aria-label', 'Show only posts on a topic');
  for (const [tag, count] of tagCounts()) topics.append(topicChip(tag, count));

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
  for (const tab of byId('blog-categories').children)
    tab.setAttribute('aria-pressed', String(tab.dataset.category === view.category));

  const count = byId('blog-count');
  count.hidden = !(view.q || view.tag || view.series || view.category);
  count.textContent =
    shown.size === 0 ? 'No posts match that.' : shown.size === 1 ? '1 post' : shown.size + ' posts';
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
  followOldTag();
  const view = readView();
  if (view.q) fetchPostTexts(); // the address already holds a search
  byId('blog-tools').replaceChildren(...sidePanel(view));
  byId('blog-categories').replaceChildren(...categoryTabs());
  showCategoryOnRows(byId('blog-posts'));
  showMatchingPosts();
}

/* Puts a post's category and its tags under its date, each one a link to the posts that share it. Called with the post now showing. */
export function showPostTags(section) {
  const post = posts.find((candidate) => candidate.view === section.dataset.view);
  const meta = section.querySelector('.meta');
  const category = post && categoryName(post);
  if (!post || !meta || meta.querySelector('.post-tags')) return;
  if (!category && !post.tags.length) return;
  const tags = element('span', 'post-tags');
  if (category) {
    const link = element('a', 'tag fill', category);
    link.href = addressFor({ category: post.category });
    link.setAttribute('aria-label', 'Every ' + category + ' post');
    tags.append(link);
  }
  for (const tag of post.tags) {
    const link = element('a', 'tag', topicName(tag));
    link.href = addressFor({ tag });
    link.setAttribute('aria-label', 'Posts about ' + topicName(tag));
    tags.append(link);
  }
  meta.append(tags);
}
