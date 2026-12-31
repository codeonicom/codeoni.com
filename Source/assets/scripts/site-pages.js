// The list of pages on the site. Both the server (worker.js) and the browser
// (page-router.js) read it, so a new page is added here once.
//
//   view         which <section data-view="..."> in index.html shows the page
//   title        the browser tab title, before the site name is added
//   description  the summary search engines and link previews show
//   menu         which menu item to highlight, when it is not the view itself
//   game         which game to open, on a game's own page
//   labItem      which item of the Lab to open, on an item's own page (see /assets/lab/lab-items.js)
//   category     for a blog post, the kind of post it is: one of CATEGORIES below
//   posted       for a blog post, the day it was published, as year-month-day
//   updated      for a blog post changed since, the day of the last change; search engines are told
//   picture      the picture link previews show, when it is not the usual one: the site's own
//                (/assets/og.jpg), or for a blog post its card (see sharePicturePath below)
//   tags         for a blog post, what it is about, in lower case with dashes (see blog-search.js)
//   tool         for a tool on this site, its name: opening the page counts as a visit to the tool

export const SITE_NAME = 'CodeOni · Pasan Ratnayake';
export const SITE_ADDRESS = 'https://codeoni.com';

export const PAGES = {
  '/': {
    view: 'home',
    title: '',
    description:
      'CodeOni is the personal site of Pasan Ratnayake, a software engineer: projects, notes on building software, and small games to play in the browser.',
  },
  '/projects': {
    view: 'projects',
    title: 'Projects',
    description: 'Side projects and experiments by Pasan Ratnayake.',
  },
  '/projects/dink': {
    view: 'project-dink',
    menu: 'projects',
    title: 'Dink · Projects',
    description:
      'Dink is a pickleball scorekeeper for your phone: singles and doubles, who is serving and from which side, and match history saved in the browser.',
  },
  '/projects/bingo': {
    view: 'project-bingo',
    menu: 'projects',
    title: 'Bingo · Projects',
    description:
      'Bingo is a two-player bingo played live with a friend: share a link, take turns calling numbers, and cross out the word first. Built on Cloudflare Durable Objects.',
  },
  '/projects/passport': {
    view: 'project-passport',
    menu: 'projects',
    title: 'Passport · Projects',
    description:
      'CodeOni Passport is the account service behind the games on this site: a guest account made for you, sign-in by emailed link, and signed tickets that let a game know who you are without seeing a cookie.',
  },
  '/projects/lab': {
    view: 'project-lab',
    menu: 'projects',
    title: 'The Lab · Projects',
    description:
      'The Lab is where Pasan works problems out in code: each one runs in the browser, shows its answer as the code that runs, and has a post on how the answer was found.',
  },
  '/projects/codeoni': {
    view: 'project-codeoni',
    menu: 'projects',
    title: 'codeoni.com · Projects',
    description:
      'What CodeOni is, why it exists and how it is built, with its design specification: the symbol, mascot, colours, type and layout.',
  },
  '/blog': {
    view: 'blog',
    title: 'Blog',
    description:
      'Notes on software architecture, engineering lessons and things Pasan is learning.',
  },
  '/blog/every-bingo-board-has-a-number': {
    view: 'post-board-numbers',
    menu: 'blog',
    category: 'tech',
    posted: '2027-01-01',
    tags: ['maths', 'algorithms'],
    title: 'Every Bingo board has a number',
    description:
      'There are 25! Bingo boards, and each one gets a number from 0 to 25! - 1: the factorial number system, the 32 ways to turn a board without changing the game, dealing fairly, and why a repeat means a person.',
  },
  '/blog/before-the-launch': {
    view: 'post-before-the-launch',
    menu: 'blog',
    category: 'thoughts',
    posted: '2026-12-31',
    tags: ['personal'],
    title: 'Before the launch: the numbers so far',
    description:
      'CodeOni opens to the public today. What its counters had reached while the visitors were its author and a few friends, and why they start again from zero.',
  },
  '/blog/how-to-use-codeoni-snake-bot': {
    view: 'post-snake-bot-use',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-31',
    tags: ['puzzles'],
    title: 'How to use CodeOni Snake Bot',
    description:
      "How to run CodeOni Snake Bot on Google's Snake game: a bookmark or a script for the console, or a Python program for macOS, with what it can play and what is not proven yet.",
  },
  '/blog/the-snake-bot-inside-the-page': {
    view: 'post-snake-bot-inside',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-31',
    tags: ['algorithms', 'puzzles'],
    title: 'The Snake bot inside the page',
    description:
      "A Snake bot in JavaScript that runs in the game's own page: reading the canvas, keys made by a script, the two apples it ate unseen, the game of 195 that followed, and the one of 251 that filled the board.",
  },
  '/blog/the-snake-bots-clock': {
    view: 'post-snake-bot-clock',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-31',
    tags: ['algorithms', 'puzzles'],
    title: "The Snake bot's clock",
    description:
      'The timing of a bot that plays Snake by watching: a picture one square behind the game, a safety delay that made it late for ever, a blink, and an afternoon of bots fighting over one keyboard.',
  },
  '/blog/how-the-snake-bot-sees': {
    view: 'post-snake-bot-sees',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-31',
    tags: ['algorithms', 'puzzles'],
    title: 'How the Snake bot sees',
    description:
      'Reading a Snake game by colour alone: measuring the squares from two greens that take turns, telling an apple from a red tongue, and finding the head by the white of its eyes.',
  },
  '/blog/a-bot-that-plays-snake-by-watching': {
    view: 'post-snake-bot',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-31',
    tags: ['algorithms', 'puzzles'],
    title: 'A bot that plays Snake by watching',
    description:
      'A program that plays a Snake game it can only look at: reading the board by colour, a picture that runs one square behind the game, one rule about the tail, and what the lost games taught.',
  },
  '/blog/start-at-the-cheese': {
    view: 'post-start-at-the-cheese',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-29',
    updated: '2026-12-31',
    tags: ['algorithms', 'puzzles'],
    title: 'Start at the cheese',
    description:
      'A mouse, some cats and a breadth-first search that starts at the cheese: how to find the fewest lives she needs, the crumb that got eaten twice, and how often the quick answer is the right one.',
  },
  '/blog/when-two-players-turn-out-to-be-one': {
    view: 'post-two-players',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-17',
    tags: ['database', 'privacy'],
    title: 'When two players turn out to be one',
    description:
      'How signing in, deleting an account and forgetting unused guests stay right across two databases: notes written in the same transaction, signposts for old ids, and games that outlive a name.',
  },
  '/blog/writing-a-game-down-exactly-once': {
    view: 'post-exactly-once',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-17',
    tags: ['database', 'cloudflare'],
    title: 'Writing a game down exactly once',
    description:
      'How Bingo records every finished game once and only once: an outbox in a Durable Object, retries on its single alarm, inserts that are safe to repeat, and tests that fail the write on purpose.',
  },
  '/blog/one-account-for-every-game': {
    view: 'post-one-account',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-17',
    tags: ['security', 'cloudflare'],
    title: 'One account for every game',
    description:
      'How one CodeOni account works in every game without any game seeing the sign-in: a separate service, a host-only cookie, and short-lived Ed25519 tickets a game can check by itself.',
  },
  '/blog/a-game-room-on-cloudflare': {
    view: 'post-game-room',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-15',
    tags: ['cloudflare', 'real-time'],
    title: 'A game room on Cloudflare',
    description:
      'How Bingo, a live game for two, runs on the free plan of Cloudflare: a Durable Object per game as the referee, WebSockets for live updates, and an alarm for the turn clock.',
  },
  '/blog/every-tool-gets-its-own-home': {
    view: 'post-tool-homes',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-15',
    tags: ['projects'],
    title: 'Every tool gets its own home',
    description:
      'Why the bigger tools on CodeOni live in their own repositories at their own addresses, what a project page is, and how a tool elsewhere adds to the counts shown here.',
  },
  '/blog/a-home-for-links-worth-keeping': {
    view: 'post-links',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-14',
    tags: ['links', 'video'],
    title: 'A home for links worth keeping',
    description:
      'How the Links page of CodeOni works: a short page for every saved link, addresses cleaned of trackers, and notes tied to moments in a video.',
  },
  '/blog/an-admin-page-with-no-password': {
    view: 'post-admin-access',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-14',
    tags: ['security', 'cloudflare'],
    title: 'An admin page with no password',
    description:
      'How CodeOni keeps its admin page to one person without storing a password: Cloudflare Access at the door, and a signed pass the site checks for itself.',
  },
  '/blog/guest-accounts-without-signing-up': {
    view: 'post-guests',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-14',
    updated: '2026-12-19',
    tags: ['security', 'privacy'],
    title: 'Guest accounts without signing up',
    description:
      'How CodeOni remembers which reaction you chose on a post without asking you to sign up: one cookie, a fingerprint in the database, and forgetting after 30 days.',
  },
  '/blog/how-the-visit-counter-works': {
    view: 'post-visit-counter',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-14',
    updated: '2026-12-19',
    tags: ['cloudflare', 'database'],
    title: 'How the visit counter works',
    description:
      'How the footer of CodeOni counts visits by people and bots: a database with two rows, one function on the server and an empty tag in the page.',
  },
  '/blog/this-site-costs-nothing-to-host': {
    view: 'post-hosting',
    menu: 'blog',
    category: 'tech',
    posted: '2026-12-14',
    updated: '2026-12-19',
    tags: ['cloudflare', 'hosting'],
    title: 'This site costs nothing to host',
    description:
      'What the free plan on Cloudflare gives a personal site: generous limits, publishing in one step, no server to look after and no surprise bills.',
  },
  '/blog/hello-i-am-pasan': {
    view: 'post-hello',
    menu: 'blog',
    category: 'thoughts',
    posted: '2026-12-13',
    tags: ['personal'],
    title: 'Hello, I am Pasan',
    description:
      'Pasan Ratnayake says hello: who he is, what CodeOni is for and where the name comes from.',
  },
  '/playground': {
    view: 'playground',
    title: 'Playground',
    description:
      'Four games you can play right now in the browser, against the computer or a friend: Bingo, Reversi, Four in a row, and Dots and boxes.',
  },
  '/playground/reversi': {
    view: 'playground',
    game: 'reversi',
    title: 'Reversi · Playground',
    description: 'Play Reversi on a 6 by 6 board against Oni or a friend.',
  },
  '/playground/four-in-a-row': {
    view: 'playground',
    game: 'four',
    title: 'Four in a row · Playground',
    description: 'Drop discs and line up four, against Oni or a friend.',
  },
  '/playground/dots-and-boxes': {
    view: 'playground',
    game: 'dots',
    title: 'Dots and boxes · Playground',
    description: 'Draw lines, close boxes and claim the board, against Oni or a friend.',
  },
  '/lab': {
    view: 'lab',
    title: 'The Lab',
    description:
      'Problems worked out in code, each one runnable in the browser with its solution beside it.',
  },
  '/lab/cat-and-crumbs': {
    view: 'lab',
    labItem: 'cat-and-crumbs',
    title: 'Cat and Crumbs · The Lab',
    description:
      'A mouse, some cats, some crumbs and a piece of cheese: change the board, walk your own path, and see the path a search from the cheese finds.',
  },
  '/lab/snake': {
    view: 'lab',
    labItem: 'snake',
    title: 'Snake, and the tail · The Lab',
    description:
      'A bot that plays Snake in the browser and shows its thinking: the way to the apple, and whether the tail is still in reach after. Watch it, step through it, or take the keys.',
  },
  '/links': {
    view: 'links',
    tool: 'links',
    title: 'Links',
    description:
      'Articles, videos and tools Pasan found worth keeping, with notes on why. Search them or group them by topic, site, type or author.',
  },
  '/about': {
    view: 'about',
    title: 'About',
    description:
      'About Pasan Ratnayake, the software engineer behind CodeOni, and where the name comes from.',
  },
};

/*
 * The kinds of blog post. Every post is one of these, named by "category" in
 * PAGES. The category is the first thing said about a post: on its row on the
 * Blog page, on the post, on its card for link previews and in the feed. The
 * Blog page has a tab for each one that has a post, at an address such as
 * /blog?category=tech. A tag says what a post is about; a category says what
 * kind of writing it is.
 */
export const CATEGORIES = {
  tech: 'Tech',
  buddhism: 'Buddhism',
  thoughts: 'Thoughts',
};

/* The name of a post's category, such as "Tech". */
export function categoryName(page) {
  return CATEGORIES[page.category] || '';
}

/*
 * Blog posts that belong together. Each series is the addresses of its posts
 * in reading order; a post goes in one series at most. blog-series.js turns
 * this into the links between the posts.
 */
export const SERIES = {
  'Building this site': [
    '/blog/this-site-costs-nothing-to-host',
    '/blog/how-the-visit-counter-works',
    '/blog/guest-accounts-without-signing-up',
    '/blog/an-admin-page-with-no-password',
    '/blog/a-home-for-links-worth-keeping',
    '/blog/every-tool-gets-its-own-home',
  ],
  'Building Bingo': [
    '/blog/a-game-room-on-cloudflare',
    '/blog/one-account-for-every-game',
    '/blog/writing-a-game-down-exactly-once',
    '/blog/when-two-players-turn-out-to-be-one',
    '/blog/every-bingo-board-has-a-number',
  ],
  'Building CodeOni Snake Bot': [
    '/blog/a-bot-that-plays-snake-by-watching',
    '/blog/how-the-snake-bot-sees',
    '/blog/the-snake-bots-clock',
    '/blog/the-snake-bot-inside-the-page',
    '/blog/how-to-use-codeoni-snake-bot',
  ],
};

/*
 * The project page each series belongs to, by the name of the series. A series
 * with no project is left out. blog-series.js links the two both ways.
 */
export const SERIES_PROJECT = {
  'Building this site': '/projects/codeoni',
  'Building Bingo': '/projects/bingo',
  'Building CodeOni Snake Bot': '/projects/lab',
};

/*
 * Tags that said only which series a post is in, and were taken off the posts
 * when the Blog page got its list of series. An old link such as
 * /blog?tag=bingo still works: it shows the series instead.
 */
export const TAGS_THAT_BECAME_SERIES = {
  'building-this-site': 'Building this site',
  bingo: 'Building Bingo',
};

/* "Building Bingo" as "building-bingo", the name a series has in an address. */
export function seriesSlug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/* The address of the Blog page showing only one series. */
export function seriesAddress(name) {
  return '/blog?series=' + seriesSlug(name);
}

/* Every series, in the order they are listed: { name, slug, paths }. */
export function allSeries() {
  return Object.entries(SERIES).map(([name, paths]) => ({ name, slug: seriesSlug(name), paths }));
}

/*
 * Where the picture for a blog post's link preview lives: a card with its
 * title, drawn by tools/share-pictures.mjs. "/blog/a-post" has
 * "/assets/share/a-post.jpg".
 */
export function sharePicturePath(postPath) {
  return '/assets/share/' + postPath.split('/').pop() + '.jpg';
}

/* The full browser tab title for a page, such as "Blog · CodeOni · Pasan Ratnayake". */
export function fullTitle(page) {
  return page.title ? page.title + ' · ' + SITE_NAME : SITE_NAME;
}

/*
 * Tools that live at their own address and keep their totals here. Each one
 * reports to /api/counts itself. "from" is the only address allowed to add to
 * its totals, and "counts" lists what it reports.
 */
export const OUTSIDE_TOOLS = {
  dink: { from: 'https://dink.codeoni.com', counts: ['visits', 'games'] },
  bingo: { from: 'https://bingo.codeoni.com', counts: ['visits', 'games'] },
};

/* The names under which plays of a game, views of a blog post and the totals of a tool are counted. */
export function gameCountName(gameId) {
  return 'game:' + gameId;
}
export function postCountName(path) {
  return 'post:' + path;
}
export function toolCountName(tool, what) {
  return 'tool:' + tool + ':' + what;
}

/* Every name the site counts: one for each game, each blog post and each tool on this site, and what each outside tool reports. */
export function countNames() {
  const names = [];
  for (const [path, page] of Object.entries(PAGES)) {
    if (page.game) names.push(gameCountName(page.game));
    if (page.posted) names.push(postCountName(path));
    if (page.tool) names.push(toolCountName(page.tool, 'visits'));
  }
  for (const [tool, details] of Object.entries(OUTSIDE_TOOLS)) {
    for (const what of details.counts) names.push(toolCountName(tool, what));
  }
  return names;
}

/* The address that may add to a total: the tool's own address for an outside tool, otherwise this site. */
export function addressThatCounts(name, thisSite) {
  const tool = name.startsWith('tool:') ? OUTSIDE_TOOLS[name.split(':')[1]] : null;
  return tool ? tool.from : thisSite;
}

/* The menu item to highlight while a page is showing. */
export function menuItemFor(page) {
  return page.menu || page.view;
}
