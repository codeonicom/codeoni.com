// Small things added to a page when it is shown:
//
//   - on a blog post, a "Copy link" button beside its date;
//   - under it, the rows of "More posts" (see morePosts in post-lists.js);
//   - on a post that is not part of a series, links to the post written
//     before it and the one written after (a series has its own, see
//     blog-series.js);
//   - on the home page, the newest posts in the blog tile, the recent ones marked.
import { PAGES } from './site-pages.js';
import { morePosts, neighbourPosts, postsForHomePage } from './post-lists.js';
import { byId } from './dom.js';
import { element } from './page-data.js';
import { isInSeries } from './blog-series.js';

const COPIED_NOTICE_TIME = 1800; // milliseconds

function copyLinkButton(path) {
  const button = element('button', 'copy-link mono', 'Copy link');
  button.type = 'button';
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.origin + path);
    } catch {
      // Copying was refused: the address stays on show, to be copied by hand.
      button.textContent = location.origin + path;
      button.classList.add('by-hand');
      return;
    }
    button.textContent = 'Copied';
    button.classList.remove('by-hand');
    setTimeout(() => {
      button.textContent = 'Copy link';
    }, COPIED_NOTICE_TIME);
  });
  return button;
}

/* One of the two links after the text: a small label above the other post's title. */
function stepLink(path, className, label) {
  const link = element('a', className);
  link.href = path;
  link.append(element('small', 'mono eyebrow', label), element('strong', '', PAGES[path].title));
  return link;
}

/* The links to the post before and the post after, by the day they were published. */
function olderAndNewer(path, now) {
  const { previous, next } = neighbourPosts(path, now);
  const steps = element('nav', 'series-steps');
  steps.setAttribute('aria-label', 'Older and newer posts');
  if (previous) steps.append(stepLink(previous, 'previous', '<- Older'));
  if (next) steps.append(stepLink(next, 'next', 'Newer ->'));
  return steps;
}

/* One row of "More posts". worker/page-response.js writes the same markup. */
function morePostRow({ path, title, day }) {
  const link = element('a');
  link.href = path;
  const words = element('span');
  words.append(element('strong', '', title), element('small', '', day));
  link.append(words);
  const row = element('li');
  row.append(link);
  return row;
}

/* Writes "More posts" for the day it is read, over what the server wrote. */
export function fillMorePosts(section, path, now) {
  const list = section.querySelector('.more-posts ul');
  if (list) list.replaceChildren(...morePosts(path, now).map(morePostRow));
}

/* Called with the post now showing and its address. */
export function showPostExtras(section, path, now = Date.now()) {
  // Beside the tags when the post has any, so the two wrap together on a narrow screen.
  const meta = section.querySelector('.meta');
  const row = meta && (meta.querySelector('.post-tags') || meta);
  if (row && !meta.querySelector('.copy-link')) row.append(copyLinkButton(path));

  const text = section.querySelector('.article-body');
  if (text && !isInSeries(path) && !text.querySelector('.series-steps'))
    text.append(olderAndNewer(path, now));
  fillMorePosts(section, path, now);
}

/* Adds or takes away the "New" mark, with its dot, before a post's date. */
export function markNew(row, isNew) {
  const line = row.querySelector('small');
  const mark = line.querySelector('.post-new');
  if (isNew && !mark) {
    const added = element('span', 'post-new');
    added.append(element('span', 'mono eyebrow', 'New'), ' · ');
    line.prepend(added);
  } else if (!isNew && mark) mark.remove();
}

/* The blog tile on the home page lists every post. Keeps the newest ones published. */
export function showHomePosts(now = Date.now()) {
  if (!byId('home-posts-label')) return;
  const { paths, newPaths } = postsForHomePage(now);
  for (const row of document.querySelectorAll('[data-home-post]')) {
    row.hidden = !paths.includes(row.dataset.homePost);
    markNew(row, newPaths.includes(row.dataset.homePost));
  }
}
