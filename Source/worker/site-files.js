// The scripts the site serves, and the version stamped on their addresses.
//
// Scripts, styles and pages are kept by browsers for a year (see _headers), so
// a visitor comes back without asking for them again. That is only safe when a
// changed file gets a new address. Each deploy has an id of its own, and every
// address the page hands out carries it: /assets/scripts/dom.js?v=1a2b3c4d.
//
// A script names the scripts it needs without a version ("./dom.js"). The
// import map in the page tells the browser the full address for each, so the
// list of scripts has to be written down here. tests/site-files.test.mjs fails
// when a file is missing from it.

/* Loaded on every page. The page asks for all of them at once, rather than finding each inside the one before. */
export const SCRIPTS_FOR_EVERY_PAGE = [
  'scripts/main.js',
  'scripts/dom.js',
  'scripts/site-pages.js',
  'scripts/post-lists.js',
  'scripts/page-data.js',
  'scripts/page-state.js',
  'scripts/page-loader.js',
  'scripts/page-router.js',
  'scripts/page-contents.js',
  'scripts/header-menus.js',
  'scripts/theme-controls.js',
  'scripts/counts.js',
  'scripts/mini-boards.js',
  'scripts/reaction-kinds.js',
  'scripts/reactions.js',
  'scripts/blog-search.js',
  'scripts/blog-series.js',
  'scripts/blog-code.js',
  'scripts/post-extras.js',
  'scripts/who-links.js',
  'scripts/who-am-i.js',
];

/* Fetched only by the page that uses them. */
export const SCRIPTS_FOR_SOME_PAGES = [
  'scripts/admin-counts.js',
  'scripts/admin-links.js',
  'scripts/brand-colours.js',
  'scripts/demo-lost-reply.js',
  'scripts/game-records.js',
  'scripts/game-saves.js',
  'scripts/game-share.js',
  'scripts/game-table.js',
  'scripts/lab-code.js',
  'scripts/lab-page.js',
  'scripts/launch-numbers.js',
  'scripts/link-kinds.js',
  'scripts/link-page.js',
  'scripts/links-page.js',
  'scripts/snake-bot.js',
  'scripts/take-snake-bot.js',
  'scripts/video-player.js',
  'games/board.js',
  'games/dots-and-boxes.js',
  'games/four-in-a-row.js',
  'games/reversi.js',
  'lab/lab-items.js',
  'lab/cat-and-crumbs/board.js',
  'lab/cat-and-crumbs/drawing.js',
  'lab/cat-and-crumbs/item.js',
  'lab/cat-and-crumbs/memory.js',
  'lab/cat-and-crumbs/puzzle.js',
  'lab/cat-and-crumbs/solver.js',
  'lab/snake/best-scores.js',
  'lab/snake/drawing.js',
  'lab/snake/game.js',
  'lab/snake/item.js',
  'lab/snake/planner.js',
  'lab/snake/words.js',
];

/* Not a module: it runs in the <head> before the page is drawn, and the page names it directly. */
export const SCRIPTS_OUTSIDE_THE_MAP = ['scripts/apply-saved-look.js'];

const ASSETS = '/assets/';

/*
 * The version for this deploy, or null on a computer where there is none.
 * Cloudflare provides the id through the CF_VERSION_METADATA binding.
 */
export function deployVersion(env) {
  const id = env && env.CF_VERSION_METADATA && env.CF_VERSION_METADATA.id;
  return id
    ? String(id)
        .replace(/[^a-z0-9]/gi, '')
        .slice(0, 10)
    : null;
}

/* An address with the version added, such as /assets/styles/base.css?v=1a2b3c4d. */
export function withVersion(address, version) {
  return address + (address.includes('?') ? '&' : '?') + 'v=' + version;
}

/* The import map: for every script, the address that carries the version. */
export function importMapText(version) {
  const imports = {};
  for (const file of [...SCRIPTS_FOR_EVERY_PAGE, ...SCRIPTS_FOR_SOME_PAGES])
    imports[ASSETS + file] = withVersion(ASSETS + file, version);
  return JSON.stringify({ imports });
}

/* The tags that ask for every always-needed script at once, and for the page's numbers. */
export function preloadTags(version) {
  const scripts = SCRIPTS_FOR_EVERY_PAGE.map(
    (file) => '<link rel="modulepreload" href="' + withVersion(ASSETS + file, version) + '">'
  );
  return scripts.join('') + '<link rel="preload" href="/api/state" as="fetch" crossorigin>';
}
