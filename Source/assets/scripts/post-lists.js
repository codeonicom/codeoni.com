// Which blog posts are out on a given day, and which of them each list shows.
// The posts themselves are listed in site-pages.js. Both the server (worker/)
// and the browser read this file. Every function is given the time as "now".
import { PAGES, SERIES } from './site-pages.js';

const DAYS_A_POST_STAYS_NEW = 7;
const MOST_POSTS_ON_HOME_PAGE = 3;
const MILLISECONDS_IN_A_DAY = 24 * 60 * 60 * 1000;
const POSTS_IN_MORE_POSTS = 3;
const MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');

/*
 * True from the day a post is dated. A post dated later is not listed anywhere
 * a visitor or a search engine looks; only its own address opens it.
 */
export function isPublished(path, now) {
  return Date.parse(PAGES[path].posted) <= now;
}

/* The addresses of the blog posts published by then, newest first. */
export function publishedPosts(now) {
  return Object.keys(PAGES)
    .filter((path) => PAGES[path].posted && isPublished(path, now))
    .sort((a, b) => PAGES[b].posted.localeCompare(PAGES[a].posted));
}

/*
 * The posts a post links to just before and after it: the parts around it in
 * its series, or else the posts written around it. Either may be missing. The
 * post itself counts even before its date, for someone reading it early.
 */
export function neighbourPosts(path, now) {
  const series = Object.values(SERIES).find((paths) => paths.includes(path));
  const oldestFirst = () =>
    Object.keys(PAGES)
      .filter((other) => PAGES[other].posted)
      .reverse(); // PAGES lists the newest first
  const listed = (series || oldestFirst()).filter(
    (other) => other === path || isPublished(other, now)
  );
  const index = listed.indexOf(path);
  return { previous: listed[index - 1], next: listed[index + 1] };
}

/* "2026-12-05" as "5 Dec 2026". */
function shortDay(posted) {
  const [year, month, day] = posted.split('-').map(Number);
  return day + ' ' + MONTHS[month - 1] + ' ' + year;
}

/*
 * The rows of "More posts" under a post, newest first: { path, title, day }.
 * Published posts other than this one and the neighbours it already links to.
 * The server and the browser both write the list from this.
 */
export function morePosts(path, now) {
  const linked = Object.values(neighbourPosts(path, now));
  return publishedPosts(now)
    .filter((other) => other !== path && !linked.includes(other))
    .slice(0, POSTS_IN_MORE_POSTS)
    .map((other) => ({
      path: other,
      title: PAGES[other].title + '.',
      day: shortDay(PAGES[other].posted),
    }));
}

/*
 * The addresses of the blog posts the home page should show: the three newest
 * published. "newPaths" are the ones among them from the last seven days.
 */
export function postsForHomePage(now) {
  const paths = publishedPosts(now).slice(0, MOST_POSTS_ON_HOME_PAGE);
  const age = (path) => now - Date.parse(PAGES[path].posted);
  const newPaths = paths.filter(
    (path) => age(path) < DAYS_A_POST_STAYS_NEW * MILLISECONDS_IN_A_DAY
  );
  return { paths, newPaths };
}
