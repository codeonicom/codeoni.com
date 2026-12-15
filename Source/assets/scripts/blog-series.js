// Blog posts that belong together as a series.
//
// A series is listed once, in SERIES in site-pages.js, as the addresses of its
// posts in reading order. Each post stays a page of its own. From that list
// this file adds to every post in a series:
//
//   - a line above the text saying which part it is,
//   - a box in the side panel listing every part, with this one marked,
//   - links to the previous and the next part, after the text,
//
// and to its row on the Blog page, the series and the part number.
import { PAGES, SERIES } from './site-pages.js';
import { element } from './page-data.js';

function linkTo(path, className, text) {
  const link = element('a', className, text);
  link.href = path;
  return link;
}

/* The box for the side panel: the series name, then every part in order. */
function seriesBox(name, paths, current) {
  const box = element('nav', 'series');
  box.setAttribute('aria-label', 'Series: ' + name);
  const parts = element('ol');
  for (const path of paths) {
    const item = element('li');
    if (path === current) {
      const here = element('span', '', PAGES[path].title);
      here.setAttribute('aria-current', 'page');
      item.append(here);
    } else {
      item.append(linkTo(path, '', PAGES[path].title));
    }
    parts.append(item);
  }
  box.append(element('p', 'mono eyebrow', 'Series'), element('strong', '', name), parts);
  return box;
}

/* One of the two links after the text: a small label above the other post's title. */
function stepLink(path, className, label) {
  const link = linkTo(path, className);
  link.append(element('small', 'mono eyebrow', label), element('strong', '', PAGES[path].title));
  return link;
}

function previousAndNext(name, paths, index) {
  const steps = element('nav', 'series-steps');
  steps.setAttribute('aria-label', 'Previous and next in ' + name);
  if (index > 0) steps.append(stepLink(paths[index - 1], 'previous', '<- Previous'));
  if (index < paths.length - 1) steps.append(stepLink(paths[index + 1], 'next', 'Next ->'));
  return steps;
}

export function startBlogSeries() {
  for (const [name, paths] of Object.entries(SERIES)) {
    paths.forEach((path, index) => {
      const partOfSeries = 'Part ' + (index + 1) + ' of ' + paths.length;

      const post = document.querySelector('[data-view="' + PAGES[path].view + '"]');
      const text = post.querySelector('.article-body');
      text.prepend(element('p', 'series-line mono', partOfSeries + ' · ' + name));
      const steps = previousAndNext(name, paths, index);
      const reactions = text.querySelector('.reactions');
      if (reactions) reactions.before(steps);
      else text.append(steps);
      post.querySelector('.article-side').prepend(seriesBox(name, paths, path));

      const row = document.querySelector('#blog-posts a[href="' + path + '"] small');
      if (row) row.append(element('span', 'in-series', name + ', part ' + (index + 1)));
    });
  }
}
