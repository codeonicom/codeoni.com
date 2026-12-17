// The "On this page" list beside a long post: its headings, each a link that
// can also be shared. The heading being read is marked. A post with only a few
// headings gets no list.
//
// Every post is in the same document, and many have a heading such as "The
// honest part", so only the post being shown has ids on its headings.
import { all } from './dom.js';
import { element } from './page-data.js';

const FEWEST_HEADINGS = 4;

let watcher = null;

/* "What caught me out" -> "what-caught-me-out". */
export function headingId(text) {
  return text.toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/* Marks the last heading that has passed the top third of the window. */
function watchHeadings(headings, links) {
  const mark = () => {
    const passed = headings.filter((heading) => heading.getBoundingClientRect().top < innerHeight / 3);
    const current = passed.length ? passed.length - 1 : -1;
    links.forEach((link, index) => {
      if (index === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
  };
  addEventListener('scroll', mark, { passive: true });
  mark();
  return () => removeEventListener('scroll', mark);
}

/* Called by the router with the section now showing, which may not be a post. */
export function showPostContents(section) {
  if (watcher) watcher();
  watcher = null;
  for (const old of all('.article-body h2[id]')) old.removeAttribute('id');
  for (const old of all('.contents')) old.remove();
  if (!section.dataset.view.startsWith('post-')) return;

  const headings = Array.from(section.querySelectorAll('.article-body h2'));
  for (const heading of headings) heading.id = headingId(heading.textContent);
  if (headings.length < FEWEST_HEADINGS) return;

  const links = headings.map((heading) => {
    const link = element('a', '', heading.textContent);
    link.href = '#' + heading.id;
    return link;
  });
  const list = element('ul');
  for (const link of links) {
    const item = element('li');
    item.append(link);
    list.append(item);
  }
  const box = element('nav', 'contents');
  box.setAttribute('aria-label', 'On this page');
  box.append(element('p', 'mono eyebrow', 'On this page'), list);
  section.querySelector('.article-side').append(box);
  watcher = watchHeadings(headings, links);
}
