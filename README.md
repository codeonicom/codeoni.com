# CodeOni Website

The personal site of Pasan Ratnayake: projects, notes on building software, and a few small games to play in the browser.

Live at [codeoni.com](https://codeoni.com).

## What is here

| Path | What it is |
|---|---|
| `Source/index.html` | The frame every page shares: the header, the menu, the footer, and the links to the styles and scripts |
| `Source/assets/pages/` | The pages, one file each, named after the page's view: `blog.html`, `post-hello.html`. Each is one `<section data-view="...">` |
| `Source/assets/styles/` | The styles, one file per page or part of the site. `theme.css` holds the colours and fonts |
| `Source/assets/scripts/` | The scripts that run in the browser, one file per feature. `main.js` starts them |
| `Source/assets/scripts/site-pages.js` | The list of pages: address, title and description. The browser and the server both read it |
| `Source/assets/scripts/post-lists.js` | Which posts are out on a given day, and which of them each list shows. The browser and the server both read it |
| `Source/assets/games/` | The rules of each game, fetched only when that game is opened |
| `Source/assets/lab/` | The Lab: one folder for each problem worked out there, and `lab-items.js`, the list of them in the order they were added |
| `Source/assets/` | Images, fonts, the symbol and the mascot, as served by the site |
| `Source/worker.js` | The server script. It redirects old addresses, answers unknown addresses with a 404, and puts each page into the frame on its way out |
| `Source/worker/` | The parts of the server script: redirects, security headers, the visit counter, play and view counts, guest accounts, reactions, saved links and their admin check, the archive of the counts from before the launch, the feeds and sitemap, the 404 page and the page response |
| `Source/_headers` | How long browsers may keep each kind of file |
| `Assets/` | Brand kit files and design mockups. Reference only; not served |
| `Source/assets/share/` | The picture a link preview shows for each blog post: a card with its title, drawn by `tools/share-pictures.mjs` |
| `snake-bot/` | CodeOni Snake Bot, a project of its own: a bot in Python and one in JavaScript that play Google's Snake game. Not served, apart from one built file (see "CodeOni Snake Bot") |
| `tools/` | Scripts run by hand while writing, never by the site. `share-pictures.mjs` draws the cards above |
| `tests/` | The tests, one file per part of the site. Run with `npm test` |
| `package.json` | The development tools (Wrangler, ESLint, Prettier, and a canvas for drawing the cards) and the scripts that run them. Not part of what is served |
| `.github/workflows/check.yml` | Runs the checks below on every pull request and every push to `main` |
| `wrangler.jsonc` | Cloudflare Workers configuration. It serves the `Source` folder |

There is no framework and no build step. The files in this repository are the files that get served. Two things are made by a tool and saved in the repository like any other file: each post's card for link previews, drawn once when the post is written, and the script of CodeOni Snake Bot, built when the bot changes.

## How a page reaches the visitor

The first page a visitor opens is put together by the server: `index.html` with the page's own file from `Source/assets/pages/` inside it, and the title, description and search-engine facts for that address filled in (`Source/worker/page-response.js`). The result is the same for every visitor, so the server keeps it for five minutes and sends it to whoever asks next.

What differs between visitors and moments is fetched afterwards with one request, `/api/state`: the play and view counts, the visit totals in the footer and the visitor's own reactions (`Source/worker/page-state.js`).

A click on a link to another page fetches only that page's file and swaps it in (`Source/assets/scripts/page-router.js`), and a link the pointer is over is fetched ahead of the click.

Scripts, styles and page files are kept by the browser for a year. That is safe because every address the page hands out ends in the id of the deploy, such as `dom.js?v=1a2b3c4d5e`, so a deploy changes every address. For that to work, every script must be listed in `Source/worker/site-files.js`; a test fails when one is missing.

## Run it locally

The project is developed and checked on Windows, macOS and Linux. You need Node.js 22.19 or newer (`.node-version` names the version the checks use). From the repository folder:

```
npm install
npm run dev
```

Then open http://localhost:4173.

## Deploy

The site runs on Cloudflare Workers. Cloudflare builds and deploys every push to `main`, and builds a preview for every pull request.

## Deploying your own copy

A copy of this repository needs three things the repository cannot provide. They are named in `wrangler.jsonc`:

- A D1 database, bound as `DB` in the `d1_databases` entry. The tables are created the first time they are needed, so there is no set-up step.
- Cloudflare's Browser Rendering, bound as `BROWSER`. It takes the pictures of saved pages (see "Links").
- A Cloudflare Access application for the admin pages, at `/admin` and `/api/admin`. They are `/admin/links` and `/admin/counts`, and the addresses they call. Put the team domain and the application's audience tag in `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`. The values in the repository belong to the author's account, so replace them. While they are empty the admin pages are closed to everyone (see `Source/worker/admin-access.js`).

## Adding a page

1. Add a file `Source/assets/pages/name.html` holding one `<section class="view wrap" data-view="name">`. The file name is the view name.
2. Add its address, view name, title and description to `PAGES` in `Source/assets/scripts/site-pages.js`. It then appears in the sitemap by itself.
3. If it needs its own styles, add a file to `Source/assets/styles/` and link it in the `<head>` of `Source/index.html`, before `phone.css`.
4. If it needs a script of its own, add the file to `Source/assets/scripts/`, list it in `Source/worker/site-files.js`, and start it from `startPageOwnScripts` in `page-router.js`.

## Adding a project page

A project page describes one project. It is laid out like a blog post, with a side panel for the links and facts. The project itself can live anywhere, with its own look; the page only describes it and links to it.

1. Add a file `Source/assets/pages/project-name.html` holding its `<section data-view="project-name">`. Copy an existing project page for the layout.
2. Add its address, `/projects/name`, to `PAGES` in `Source/assets/scripts/site-pages.js`, with `menu: 'projects'`.
3. Add a card for it to the grid on the Projects page, and a line to the projects tile on the home page.
4. In the side panel, put the "Open" and "Source" buttons, the facts (when it was built, what it is made with) and the blog posts about it. Leave out anything there is nothing to show for.

The page for this site, `/projects/codeoni`, also holds the design specification (see "Design changes").

## Adding a blog post

1. Add a file `Source/assets/pages/post-name.html` holding its `<section data-view="post-name">`. Copy an existing post for the layout.
2. Add its address to `PAGES` in `Source/assets/scripts/site-pages.js`, above the other posts, with `menu: 'blog'`, `category` saying what kind of post it is (`tech`, `buddhism` or `thoughts`; the list is `CATEGORIES` in the same file), `posted` set to the day it is published, and `tags` listing what it is about. From that day this also puts it in the feed at `/feed.xml` and in the sitemap. Reuse existing tags where they fit: each tag becomes a topic beside the list on the blog page.
3. Add it as the first row of the list on the blog page (`Source/assets/pages/blog.html`): copy the row marked `latest`, with its title, one sentence saying what it is about, the day and the reading time. Then take `latest panel pop` and the "Latest" label off the row that was first. Add it also to the blog tile on the home page (`Source/assets/pages/home.html`) as `<li data-home-post="/blog/its-address">`.
4. To show its view count, put `<span class="views" data-count="post:/blog/its-address"></span>` wherever the count should appear, and `<span class="reacted" data-reacted="/blog/its-address"></span>` after it for the short tally of reactions. Both go on the post's date line and on its row in the blog list. Views are counted without any further step.
5. Run `npm run share-pictures`. It draws the post's card, the picture a link preview shows when the post is shared, and saves it as `Source/assets/share/its-address.jpg`. Commit that file with the post. A test fails while a post has no card. To use a picture of your own instead, add `picture: '/assets/its-picture.jpg'` to the post in `site-pages.js`.
6. For reaction buttons, put `<div class="reactions" data-reactions="/blog/its-address"></div>` inside `side-stay` in the side panel. After the columns goes the `more-posts` list, which is left empty and filled automatically. Copy both from another post.
7. If it is part of a series, add its address to that series in `SERIES` in `Source/assets/scripts/site-pages.js`, at its place in the reading order. A new series is a new name there with its list of addresses; if it belongs to a project, add its name and the project's page address to `SERIES_PROJECT` in the same file.

The home page shows the three newest posts and marks those less than seven days old as new. A post dated in the future is listed nowhere (the blog list, series, previous and next links, "More posts", the home page, the feed or the sitemap) until 00:00 UTC on its date, though its own address opens. The featured panel on the blog page goes to the newest published post. All of this is worked out from `posted`, by `Source/assets/scripts/post-lists.js`.

A post gets a "Copy link" button beside its date, and a post outside a series gets links to the post before it and the post after it. Both are added by `Source/assets/scripts/post-extras.js`.

Every post has one category, the kind of writing it is. It is shown first on the post's row, under the post's date, on its card for link previews and in the feed. The blog page has a tab under its heading for each category that has a post, at an address such as `/blog?category=tech`; the tabs appear once two categories are in use. A new category is one more line in `CATEGORIES`.

The blog page has the list of posts beside a side panel with a search box and the topics. A search or a topic hides the rows that do not match. The search reads the full text of every post. The post files are fetched the first time the search box is used, so a new post is searchable without any further step. What is shown lives in the address, such as `/blog?tag=cloudflare` or `/blog?q=cookie`. The code is in `Source/assets/scripts/blog-search.js`.

A series is a group of posts meant to be read in order. Each post is still a page of its own. A post in a series says which part it is above its text, lists every part in its side panel with a link to the series' project, and links to the previous and the next part after its text; its row on the blog page names the series and the part. The page of a project that has a series gets the same box in its side panel, with every part a link. All of it is drawn from `SERIES` and `SERIES_PROJECT` by `Source/assets/scripts/blog-series.js`, so nothing in a post's or a project page's own markup changes when a part is added. The blog page lists every series in its side panel, above the topics. Choosing one shows only its parts, first part first, at an address such as `/blog?series=building-bingo`; the name of the series on a post links there. A new series appears in that list without any further step. A post in a series needs no tag saying so. The two tags that once did, `building-this-site` and `bingo`, are listed in `TAGS_THAT_BECAME_SERIES` in `site-pages.js`, so an old link to one shows the series.

### What a post can hold

- `<div class="in-short">`, first in the text: what the post says, in about three lines. Newer posts have one.
- `<pre data-file="bingo / room.ts"><code>`: the label is optional. The copy button and the colours are added by `Source/assets/scripts/blog-code.js`.
- `<figure class="diagram">` with an `<svg viewBox="0 0 480 …">` and a caption. Draw with `rect`, `path` and `text`; `class="hot"` fills the one thing that matters with the accent. The colours come from `post-text.css`, so a drawing follows the theme. Give the `svg` an `aria-label` that says what it shows. At 480 units wide the words stay readable on a phone.
- A demo is a tag with `data-demo` and a script of its own, such as `demo-lost-reply.js`, fetched only by a page that has one. Most posts need none.

The list of headings beside a post or a project page is made by `page-contents.js` from its `<h2>` tags. Each heading can be linked to, such as `/blog/a-post#the-honest-part`.

## Counts

The site keeps a total for each game (plays), each blog post (views) and each tool (visits). Any tag with `data-count="a name"` shows the total for that name; add `data-plain` to show the number alone. A tag stays empty until there is something to count. The totals arrive a moment after the page, with `/api/state`.

- A tool on this site is counted when its page is opened: give its entry in `PAGES` a `tool` name, and its total is `tool:<name>:visits`.
- A tool that lives at its own address reports its own totals by sending the same request to `/api/counts`. List it in `OUTSIDE_TOOLS` in `Source/assets/scripts/site-pages.js` with the address it runs at; only that address can add to its totals. Dink reports `tool:dink:visits` and `tool:dink:games`.

The code is in `Source/worker/counters.js` and `Source/assets/scripts/counts.js`.

### Starting the counts again

Before the launch the visitors were the author, testing, and a few friends. One operation, which can be done once, archives every total and sets the running ones back to zero. Both happen in one database transaction, so nothing is reset that was not archived. The code is in `Source/worker/archive.js`.

- **Goes to zero:** visits by people and bots, views of posts, plays of games, and the totals of the tools, Dink and Bingo included.
- **Stays:** saved links and their pictures, guest accounts, and reactions. A tick box resets the reactions too, with the record of who chose which.

To run it:

1. Open `/admin/links` and sign in, then follow "Archive the counts and start them again" to `/admin/counts`. Signing in at `/admin/links` first matters when Access guards only that address: the pass it leaves in a cookie opens the other page. Without a valid pass the page and its address, `/api/admin/counts`, answer "not found".
2. Look at the totals. Opening the page changes nothing.
3. Type `RESET` and press "Archive and reset". A second attempt is refused and changes nothing.

To check it: the page then shows the archive and the totals since. `/api/archive` has a time in `taken`, where it had `null`, and the post `/blog/before-the-launch` says "The final count". The footer starts from zero, and your own page loads are the first it counts.

`/api/archive` is public. Until the reset it gives the totals so far. The archive is in the tables `count_archives` and `archived_counts`, and nothing on the site changes or deletes it. The site has no undo: putting the old totals back means copying them from `archived_counts` by hand.

## Feeds, sitemap and robots.txt

Four files are made by the server for programs rather than people (`Source/worker/feeds.js`):

- `/feed.xml`: the blog posts as an RSS feed, from `PAGES`.
- `/links/feed.xml`: the newest 50 public saved links as an RSS feed, from the database.
- `/sitemap.xml`: every page in `PAGES`, leaving out a post until its date.
- `/robots.txt`: lets robots read the pages, keeps them out of `/admin/` and `/api/`, and names the sitemap.

The icon in the browser tab is drawn in the page, in the visitor's accent colour. Programs that ask for an icon without reading the page get the files in `Source/assets/icons/`, at `/favicon.ico` and `/apple-touch-icon.png` (`Source/worker/icons.js`).

## Games

Against Oni a visitor can choose how well she plays. A rules file's `oniMove(goesEasy)` returns a weaker move when asked to go easy. The visitor's record against her (won, lost, drawn) is kept in the browser for each game and level by `Source/assets/scripts/game-records.js`; nothing about it is sent to the server. After a game against Oni, "Share the result" opens the phone's share sheet, or copies a sentence and the game's address.

## The Lab

The Lab holds problems worked out in code, each one runnable in the browser with its solution shown beside it. It is at `/lab`, and each item has an address of its own, such as `/lab/cat-and-crumbs`. The Lab has a link of its own in the menu, after Playground, and a project page, `/projects/lab`, that says what it is for.

The page (`Source/assets/pages/lab.html`, drawn by `Source/assets/scripts/lab-page.js`) lists the items down the left in the order they were added, and shows the open one beside the list: its name, links to the posts about it and to its code, the item itself, and "The solution", which is the item's own solution file fetched and shown as it is. An item's code is fetched only when the item is opened.

Each item is a folder under `Source/assets/lab/`:

- `item.js` exports `mount(holder)`, which puts the item on the page and returns a function that takes it away again.
- The rest is up to the item. Cat and Crumbs keeps its rules in `puzzle.js`, what a solver may know in `board.js`, the solution in `solver.js` and the drawing in `drawing.js`. Snake keeps its rules in `game.js`, the solution in `planner.js`, the drawing in `drawing.js`, what the page says in `words.js` and the best scores in `best-scores.js`.

To add an item:

1. Add its folder under `Source/assets/lab/`, and its tests in a folder of the same name under `tests/lab/`.
2. Add it to the end of `LAB_ITEMS` in `Source/assets/lab/lab-items.js`, with its name, kind, summary, the day it was added, its solution file, and the posts and repositories to link to.
3. Add its address, `/lab/name`, to `PAGES` in `Source/assets/scripts/site-pages.js`, with `view: 'lab'` and `labItem` set to the folder's name.
4. List its scripts in `Source/worker/site-files.js`.
5. If it needs styles, add `Source/assets/styles/lab-name.css` and link it in the `<head>` of `Source/index.html`, after `lab.css`. The framed groups of controls, the steppers and the choices are in `lab.css`, for every item to use.

Cat and Crumbs is the first item. A mouse has to reach the cheese: a cat takes three lives, a crumb gives one, she must never fall below one life, and she may not step onto a square twice. The solver is a breadth-first search that starts at the cheese, spreads out one ring of squares at a time, and writes on each square the lives she must arrive there with. It stops when it reaches the mouse, so its path is always one of the shortest, and the one of those that needs the fewest lives. It is quick and not exact, because a longer path may need fewer: against a search that tries every path on 500 small boards, it finds the true fewest lives on 414. The test in `tests/lab/cat-and-crumbs/solver.test.mjs` holds that number, and the post at `/blog/start-at-the-cheese` quotes it.

It has two levels. Basic is the puzzle above. Advanced adds walls, squares the mouse can never step onto: the search never spreads onto one. Walls placed at random ("Shuffle the board", the walls slider, and choosing Advanced) always leave a way to the cheese, because `setWalls` in `puzzle.js` does not put up a wall that would cut the mouse off. A visitor who edits the board by hand can cut her off. Then `solve()` returns `lives: null` and `path: null` with the numbers it wrote, and the page says there is no path. The 500 boards have no walls.

Snake, and the tail, is the second item, and the one `/lab` opens, being the newest. A bot plays Snake on a board of our own, and a visitor can take over with the arrow keys or by swiping. The planner takes the shortest way to the apple only when the snake could still reach its tail after eating; otherwise it follows its tail and waits. It is a port to JavaScript of the planner of the Python bot in `snake-bot/`, which plays Google's Snake game by watching the screen; the post at `/blog/a-bot-that-plays-snake-by-watching` is about that bot. The planner always chooses the same move in the same position, so it can follow its tail for ever: `stopIfCircling` in `game.js` ends such a game. The best scores for each size of board are kept in the browser, and nothing is sent to the server.

## CodeOni Snake Bot

`snake-bot/` holds the bot, with its own README, tests and packages. Only `Source/` is served, so nothing in that folder reaches a visitor directly. The series "Building CodeOni Snake Bot" on the blog is about it.

Visitors take the JavaScript bot from the post `/blog/how-to-use-codeoni-snake-bot`: a bookmark to drag, and a button that copies the script. The box is a tag with `data-take-snake-bot`, filled by `Source/assets/scripts/take-snake-bot.js`. It reads `Source/assets/scripts/snake-bot.js` as text and never runs it. The bookmark holds the whole script, so the game's page fetches nothing from this site.

`snake-bot.js` is built from `snake-bot/browser/src` and is not edited by hand. After a change to the bot:

```
cd snake-bot/browser
node build.js
node --test
```

`tests/snake-bot.test.mjs` fails when the served script or the bookmark is not what the source builds, and when a post quotes code that has changed. A quote from the bot is a `<pre data-file="snake-bot / browser / src / page.js">` with the file's path as its label.

## Guest accounts

A visitor becomes a guest the first time they react to a post. The server sets one cookie, `__Host-guest`, holding a random secret, and stores only a fingerprint of it. A guest not seen for 30 days is deleted along with the record of which reactions were theirs; the totals stay. The details are in `Source/worker/guests.js`, and the tables are listed in `Source/worker/database.js`.

Passport accounts are separate from these guests. The site only reads who is signed in: once per full page load, `Source/assets/scripts/who-am-i.js` asks `passport.codeoni.com` and fills the header: "Sign in" beside the theme button, or, for a signed-in visitor, their name in the same place, opening a menu with Account and Sign out. The theme button and its menu (theme and accent) are the same either way; `Source/assets/scripts/header-menus.js` opens and closes both menus. It stores nothing, and when Passport cannot be reached the header stays as it was. The page rules allow scripts to connect to this site and Passport only (`connect-src` in `Source/worker/security-headers.js`).

The reactions on offer are listed in `Source/assets/scripts/reaction-kinds.js`.

## Links

Saved links live at `/links`, and each has a short page at `/u/<code>`. Adding `?go` to a short address opens the saved page directly. Addresses are cleaned of tracking parameters before they are saved; the rules are in `Source/worker/clean-address.js`.

A YouTube, Facebook, Instagram or TikTok video plays on its link's page. Only YouTube's player is asked where it is up to, so only notes on YouTube videos carry times. A Facebook video must be public, and needs its full address (`/reel/…`, `/watch/?v=…` or `/<page>/videos/…`), not a "share" address.

An Instagram post is one address of the shape `/reel/…`, `/reels/…`, `/tv/…` or `/p/…`, with or without the account's name before it, and is saved as `/reel/…` or `/p/…`. A `/p/…` post may be a photo; the address does not say, and the player shows either. The post must be public. Its player is the frame Instagram's own embed script would make, made by this site so that script never runs in the page; Instagram does not document that frame's address, so it is the first place to look if these stop playing.

A TikTok video is `/@<account>/video/<number>`. A short share address (`vm.tiktok.com/…`, `vt.tiktok.com/…` or `tiktok.com/t/…`) does not hold the number, so when one is saved `Source/worker/short-links.js` asks TikTok where it leads and the full address is kept. If TikTok does not answer, the short address is saved as an ordinary link with no player.

Links are added and edited at `/admin/links`, which only the owner can open. The site has no passwords: the admin pages sit behind Cloudflare Access, and `Source/worker/admin-access.js` checks the signed pass Access attaches. Two values in `wrangler.jsonc` say which Access account to trust, `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`. While they are empty the admin pages are closed to everyone.

When an article or the front page of a website is saved, Cloudflare's own browser takes a picture of it (`Source/worker/snapshots.js`), which is kept in the database and shown on the link's page. The owner can take it again or remove it in the editor, since some sites show a robot check instead. Links saved before this have no picture until one is taken there. It uses the browser hours in the Workers plan, a few seconds for each picture.

To open the admin pages on your own computer:

```
npx wrangler dev --var ADMIN_LOCAL:yes
```

Pictures are taken by a browser on your own computer then. If it does not start, add `"remote": true` to `browser` in `wrangler.jsonc` while testing, to use Cloudflare's.

## Tests

Each file in `tests/` covers one part of the site:

- `admin-access.test.mjs`: the owner check, against passes signed with a key made for the test
- `archive.test.mjs`: archiving the totals and resetting them: who may, that looking changes nothing, that it is all or nothing and happens once, and that counting carries on. It runs the real statements on SQLite in memory, which comes with Node
- `blog-dates.test.mjs`: what the blog shows before and after a post's date, in the browser and on the server, with `fake-dom.mjs` standing in for the page
- `blog-code.test.mjs`: the colouring of code in posts, the heading addresses and the lost-reply demo
- `blog-posts.test.mjs`: that every post in `PAGES` has its file, its row in the blog list and its entry on the home page tile, and that none of those is left without a post
- `blog-series.test.mjs`: that every part of a series is a post, that a post is in one series at most, that every series has a name of its own for its address, and that every series in `SERIES_PROJECT` is a series with a project page that exists
- `clean-address.test.mjs`: the cleaning of saved addresses: tracking parameters, the YouTube, Instagram and TikTok shapes and what is refused
- `counts.test.mjs`: what the site counts and which address may add to each total
- `feeds.test.mjs`: robots.txt, the sitemap, the two feeds and the facts search engines read about a page
- `facebook-video.test.mjs`: the Facebook video addresses that can be played
- `instagram-tiktok-video.test.mjs`: the Instagram and TikTok addresses that can be played, and following a short TikTok address to its video
- `game-board.test.mjs`: moving about a board with the keyboard: the one stop for Tab, the arrow keys, Home and End
- `game-saves.test.mjs`: taking up a saved game and refusing one that could not have been played, Undo, and a change of level with the record it counts in
- `home-posts.test.mjs`: which posts the home page shows
- `lab/lab-items.test.mjs`: that every item in the Lab has its folder, its page and posts that exist, in the order added
- `lab/cat-and-crumbs/`: the rules of Cat and Crumbs, what its solver is told, and the solver against every path on small boards
- `lab/snake/`: the rules of Snake, the best scores and the sentences, and the planner on small boards and over whole games, with `seeded-random.mjs` making each game repeatable
- `reactions.test.mjs`: reading, adding, swapping and taking back reactions, and the requests that are refused
- `redirects.test.mjs`: the `www` address, trailing slashes and moved pages
- `security-headers.test.mjs`: the security headers and the rule that lets a page's scripts run
- `site-files.test.mjs`: that every page has its file, and that every script is listed in `site-files.js` so its address carries the version
- `snake-bot.test.mjs`: that the Snake bot's script and bookmark on the site are the ones its source builds, and that the posts quote its code as it is. The bot's own tests are in `snake-bot/`
- `snapshots.test.mjs`: the pictures of saved pages
- `visit-counter.test.mjs`: telling people from bots, counting page loads in the background, reading the totals and the footer text
- `who-am-i.test.mjs`: the account part of the header: Passport's address for each host, the links and the return address, and which replies are accepted or refused

The tests that touch the database use a small stand-in written in the test file, so none of them needs a Cloudflare account.

```
npm test
```

## Check your changes

Before opening a pull request, run `npm run check`. It runs the three checks below (lint, format check, tests) and stops at the first that fails. Each can also be run on its own:

- `npm test` for the tests
- `npm run lint` for ESLint, which finds mistakes in the scripts
- `npm run format` to format the scripts and styles with Prettier (`npm run format:check` only reports). the HTML files are left as written

The same three run on Linux for every pull request; a run on macOS or Windows can be started by hand from the Actions tab.

## Design changes

The design specification for the site is the "Specification" part of the codeoni.com project page (`/projects/codeoni`). When the look or layout changes, update that page in the same change.

## Licence

Copyright © 2026 Pasan Ratnayake.

This is not an open source project. The full terms are in [LICENSE](LICENSE). In short:

- **You may** read the code, run it on your own computer, and fork it to suggest an improvement as a pull request or an issue.
- **You may** copy and build on the Lab and the Snake bot, in `Source/assets/lab/` and `snake-bot/`, as long as it is not for money and you credit Pasan Ratnayake with a link to codeoni.com or this repository, say that you changed it, and give your version its own name.
- **You may not** publish a copy of this site, under this name or any other.
- **You may not** use the name CodeOni, the logo, the Oni character, the illustrations, or the blog posts and pictures.
- **Commercial use** of any part needs written permission first. Write and ask.
- What you send back as a pull request may be used in the project on any terms.

For anything else, write to pasan@dev.codeoni.com.
