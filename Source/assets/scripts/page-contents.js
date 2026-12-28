// The "On this page" list beside a post or a project page: its headings, each a
// link that can also be shared. The heading being read is marked. A page with
// only one or two headings gets no list. A heading with data-group starts a part
// of the list under that name.
//
// Every page is in the same document, and many have a heading such as "The
// honest part", so only the page being shown has ids on its headings.
import { all } from './dom.js';
import { element } from './page-data.js';

const FEWEST_HEADINGS = 3;
/* The headings of a text, and those of the specification on the codeoni.com page. */
const HEADINGS = ':is(.article-body, .sec) > h2';

let watcher = null;

/* "What caught me out" -> "what-caught-me-out". */
export function headingId(text) {
  return text
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/* Marks the last heading that has passed the top third of the window, or the last one of all at the end of the page. In a low window the list itself scrolls, to keep the marked link in sight. */
function watchHeadings(headings, links, box) {
  const mark = () => {
    const passed = headings.filter(
      (heading) => heading.getBoundingClientRect().top < innerHeight / 3
    );
    const atEnd = scrollY > 0 && scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
    const current = atEnd ? headings.length - 1 : passed.length - 1;
    links.forEach((link, index) => {
      if (index === current) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    box.scrollTop = current < 0 ? 0 : links[current].offsetTop - box.clientHeight / 2;
  };
  addEventListener('scroll', mark, { passive: true });
  mark();
  return () => removeEventListener('scroll', mark);
}

function linkTo(heading) {
  const link = element('a', '', heading.textContent);
  link.href = '#' + heading.id;
  return link;
}

/* The links as one list, or as a named list for each part of a long page. */
function contentsLists(headings, links) {
  const parts = [];
  let list = null;
  headings.forEach((heading, index) => {
    const group = heading.dataset.group;
    if (group) parts.push(element('p', 'mono muted contents-group', group));
    if (group || !list) {
      list = element('ul');
      parts.push(list);
    }
    const item = element('li');
    item.append(links[index]);
    list.append(item);
  });
  return parts;
}

/* On a phone the side panel comes after the text, so a page with its list in parts also gets the list above the text, closed until asked for. */
function addFoldedContents(section, headings) {
  const fold = element('details', 'contents fold');
  const box = element('nav');
  box.setAttribute('aria-label', 'On this page');
  box.append(...contentsLists(headings, headings.map(linkTo)));
  fold.append(element('summary', 'mono eyebrow', 'On this page'), box);
  section.querySelector('.article-columns').before(fold);
}

/* Called by the router with the section now showing, which may not have a side panel. */
export function showPageContents(section) {
  if (watcher) watcher();
  watcher = null;
  for (const old of all(HEADINGS + '[id]')) old.removeAttribute('id');
  for (const old of all('.contents')) old.remove();
  const side = section.querySelector('.side-stay');
  if (!side) return;

  const headings = Array.from(section.querySelectorAll(HEADINGS));
  for (const heading of headings) heading.id = headingId(heading.textContent);
  if (headings.length < FEWEST_HEADINGS) return;

  const links = headings.map(linkTo);
  const box = element('nav', 'contents');
  box.setAttribute('aria-label', 'On this page');
  box.append(element('p', 'mono eyebrow', 'On this page'), ...contentsLists(headings, links));
  if (headings.some((heading) => heading.dataset.group)) addFoldedContents(section, headings);
  side.prepend(box);
  watcher = watchHeadings(headings, links, box);
}
