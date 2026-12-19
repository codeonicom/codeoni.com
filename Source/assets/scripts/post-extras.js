// Small things added to a page when it is shown:
//
//   - on a blog post, a "Copy link" button beside its date;
//   - on a post that is not part of a series, links to the post written
//     before it and the one written after (a series has its own, see
//     blog-series.js);
//   - on the home page, only this week's posts in the blog tile.
import { PAGES, postsForHomePage } from './site-pages.js';
import { byId } from './dom.js';
import { element } from './page-data.js';
import { isInSeries } from './blog-series.js';

/* The posts, oldest first. */
const postPaths = Object.keys(PAGES)
  .filter((path) => PAGES[path].posted)
  .reverse(); // PAGES lists the newest first

function copyLinkButton(path) {
  const button = element('button', 'copy-link mono', 'Copy link');
  button.type = 'button';
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.origin + path);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Not allowed';
    }
    setTimeout(() => {
      button.textContent = 'Copy link';
    }, 1800);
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
function olderAndNewer(path) {
  const index = postPaths.indexOf(path);
  const steps = element('nav', 'series-steps');
  steps.setAttribute('aria-label', 'Older and newer posts');
  if (index > 0) steps.append(stepLink(postPaths[index - 1], 'previous', '<- Older'));
  if (index < postPaths.length - 1)
    steps.append(stepLink(postPaths[index + 1], 'next', 'Newer ->'));
  return steps;
}

/* Called with the post now showing and its address. */
export function showPostExtras(section, path) {
  // Beside the tags when the post has any, so the two wrap together on a narrow screen.
  const meta = section.querySelector('.meta');
  const row = meta && (meta.querySelector('.post-tags') || meta);
  if (row && !meta.querySelector('.copy-link')) row.append(copyLinkButton(path));

  const text = section.querySelector('.article-body');
  if (text && !isInSeries(path) && !text.querySelector('.series-steps'))
    text.append(olderAndNewer(path));
}

/* The blog tile on the home page lists every post. Keeps this week's, or the newest one. */
export function showHomePosts() {
  const label = byId('home-posts-label');
  if (!label) return;
  const shown = postsForHomePage(Date.now());
  for (const row of document.querySelectorAll('[data-home-post]'))
    row.hidden = !shown.paths.includes(row.dataset.homePost);
  label.textContent = shown.newOnes ? 'New this week' : 'Latest post';
}
