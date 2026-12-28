// Blog posts that belong together as a series.
//
// A series is listed once, in SERIES in site-pages.js, as the addresses of its
// posts in reading order. Each post stays a page of its own. From that list
// this file adds to every post in a series:
//
//   - a line above the text saying which part it is,
//   - a box in the side panel listing every part, with this one marked, and a
//     link to the project the series belongs to (SERIES_PROJECT in site-pages.js),
//   - links to the previous and the next part, after the text,
//
// and to its row on the Blog page, the series and the part number. A post is
// a file of its own, so these are added when the post is shown.
//
// The other way round, the page of a project that has a series gets the same
// box in its side panel, listing every part with none marked.
//
// The Blog page also lists every series beside the posts (see blog-search.js).
// Choosing one shows only its parts, in reading order, at an address such as
// /blog?series=building-bingo. The name of the series on a post links there.
import { PAGES, SERIES, SERIES_PROJECT, seriesAddress } from './site-pages.js';
import { isPublished, neighbourPosts } from './post-lists.js';
import { element } from './page-data.js';

function linkTo(path, className, text) {
  const link = element('a', className, text);
  link.href = path;
  return link;
}

/* The name of a project, from its page's title: "Bingo" from "Bingo · Projects". */
function projectName(path) {
  return PAGES[path].title.replace(' · Projects', '');
}

/* The box for the side panel: the series name, every part in order, then, when given, a link to the project. */
function seriesBox(name, paths, current, project) {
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
  const title = element('strong');
  const toSeries = linkTo(seriesAddress(name), '', name);
  toSeries.setAttribute('aria-label', 'Every part of ' + name + ', on the blog page');
  title.append(toSeries);
  box.append(element('p', 'mono eyebrow', 'Series'), title, parts);
  if (project) {
    const toProject = linkTo(
      project,
      'mono series-project',
      'Project: ' + projectName(project) + ' ->'
    );
    toProject.setAttribute('aria-label', 'Project page: ' + projectName(project));
    box.append(toProject);
  }
  return box;
}

/* One of the two links after the text: a small label above the other post's title. */
function stepLink(path, className, label) {
  const link = linkTo(path, className);
  link.append(element('small', 'mono eyebrow', label), element('strong', '', PAGES[path].title));
  return link;
}

function previousAndNext(name, { previous, next }) {
  const steps = element('nav', 'series-steps');
  steps.setAttribute('aria-label', 'Previous and next in ' + name);
  if (previous) steps.append(stepLink(previous, 'previous', '<- Previous'));
  if (next) steps.append(stepLink(next, 'next', 'Next ->'));
  return steps;
}

/* The series a post belongs to, as { name, paths, index }, or null. */
function seriesOf(path) {
  for (const [name, paths] of Object.entries(SERIES)) {
    const index = paths.indexOf(path);
    if (index >= 0) return { name, paths, index };
  }
  return null;
}

/* The parts to list: those published, and the one being read even before its date. */
function listedParts(paths, current) {
  const now = Date.now();
  return paths.filter((path) => path === current || isPublished(path, now));
}

/* Adds the series line, the box and the two links to a post. Called with the post now showing and its address. */
export function showSeriesOnPost(section, path) {
  const series = seriesOf(path);
  const text = section.querySelector('.article-body');
  if (!series || !text || text.querySelector('.series-line')) return;
  const { name } = series;
  const paths = listedParts(series.paths, path);
  const index = paths.indexOf(path);
  const partOfSeries = 'Part ' + (index + 1) + ' of ' + paths.length;
  text.prepend(element('p', 'series-line mono', partOfSeries + ' · ' + name));
  text.append(previousAndNext(name, neighbourPosts(path, Date.now())));
  section
    .querySelector('.article-side')
    .prepend(seriesBox(name, paths, path, SERIES_PROJECT[name]));
}

/* Adds the box to the side panel of a project page that has a series, after its facts and before what stays in view. */
export function showSeriesOnProject(section, path) {
  const name = Object.keys(SERIES_PROJECT).find((series) => SERIES_PROJECT[series] === path);
  const side = section.querySelector('.article-side');
  if (!name || !side || side.querySelector('.series')) return;
  const parts = listedParts(SERIES[name], '');
  if (!parts.length) return;
  const box = seriesBox(name, parts, '');
  const stay = side.querySelector('.side-stay');
  if (stay) stay.before(box);
  else side.append(box);
}

/* On the Blog page, adds the series and the part number to the row of every post that is in one. */
export function showSeriesOnBlogList(list) {
  for (const [name, paths] of Object.entries(SERIES)) {
    paths.forEach((path, index) => {
      const row = list.querySelector('a[href="' + path + '"] small');
      if (row && !row.querySelector('.in-series'))
        row.append(element('span', 'in-series', name + ', part ' + (index + 1)));
    });
  }
}

/* True for a post that is part of a series. Such a post already links to its neighbours. */
export function isInSeries(path) {
  return Boolean(seriesOf(path));
}
