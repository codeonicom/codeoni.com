// The list of pages on the site. Both the server (worker.js) and the browser
// (page-router.js) read it, so a new page is added here once.
//
//   view         which <section data-view="..."> in index.html shows the page
//   title        the browser tab title, before the site name is added
//   description  the summary search engines and link previews show
//   menu         which menu item to highlight, when it is not the view itself
//   game         which game to open, on a game's own page

export const SITE_NAME = 'CodeOni · Pasan Ratnayake';
export const SITE_ADDRESS = 'https://codeoni.com';

export const PAGES = {
  '/': {
    view: 'home',
    title: '',
    description: 'CodeOni is the personal site of Pasan Ratnayake, a software engineer: projects, notes on building software, and small games to play in the browser.'
  },
  '/projects': {
    view: 'projects',
    title: 'Projects',
    description: 'Side projects and experiments by Pasan Ratnayake.'
  },
  '/blog': {
    view: 'blog',
    title: 'Blog',
    description: 'Notes on software architecture, engineering lessons and things Pasan is learning.'
  },
  '/blog/hello-i-am-pasan': {
    view: 'post-hello',
    menu: 'blog',
    title: 'Hello, I am Pasan',
    description: 'Who Pasan Ratnayake is, why he built CodeOni and, for the curious, how the site is put together.'
  },
  '/playground': {
    view: 'playground',
    title: 'Playground',
    description: 'Three board games you can play right now in the browser, against Oni or a friend.'
  },
  '/playground/reversi': {
    view: 'playground',
    game: 'reversi',
    title: 'Reversi · Playground',
    description: 'Play Reversi on a 6 by 6 board against Oni or a friend.'
  },
  '/playground/four-in-a-row': {
    view: 'playground',
    game: 'four',
    title: 'Four in a row · Playground',
    description: 'Drop discs and line up four, against Oni or a friend.'
  },
  '/playground/dots-and-boxes': {
    view: 'playground',
    game: 'dots',
    title: 'Dots and boxes · Playground',
    description: 'Draw lines, close boxes and claim the board, against Oni or a friend.'
  },
  '/about': {
    view: 'about',
    title: 'About',
    description: 'About Pasan Ratnayake, the software engineer behind CodeOni, and where the name comes from.'
  },
  '/brand': {
    view: 'brand',
    title: 'Brand',
    description: 'The CodeOni symbol, mascot, colours and type.'
  }
};

/* The full browser tab title for a page, such as "Blog · CodeOni · Pasan Ratnayake". */
export function fullTitle(page) {
  return page.title ? page.title + ' · ' + SITE_NAME : SITE_NAME;
}

/* The menu item to highlight while a page is showing. */
export function menuItemFor(page) {
  return page.menu || page.view;
}
