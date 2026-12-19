# CodeOni Website

The personal site of Pasan Ratnayake: projects, notes on building software, and a few small games to play in the browser.

Live at [codeoni.com](https://codeoni.com).

## What is here

| Path | What it is |
|---|---|
| `Source/index.html` | The content of every page. Each page is one `<section data-view="...">` |
| `Source/assets/styles/` | The styles, one file per page or part of the site. `theme.css` holds the colours and fonts |
| `Source/assets/scripts/` | The scripts that run in the browser, one file per feature. `main.js` starts them |
| `Source/assets/scripts/site-pages.js` | The list of pages: address, title and description. The browser and the server both read it |
| `Source/assets/games/` | The rules of each game, fetched only when that game is opened |
| `Source/assets/` | Images, fonts, the symbol and the mascot, as served by the site |
| `Source/worker.js` | The server script. It redirects old addresses, answers unknown addresses with a 404, and fills in each page on its way out |
| `Source/worker/` | The parts of the server script: redirects, security headers, the visit counter, play and view counts, guest accounts, reactions, saved links and their admin check, the 404 page and the page response |
| `Assets/` | Brand kit files and design mockups. Reference only; not served |
| `tests/` | The tests, one file per part of the site. Run with `npm test` |
| `package.json` | The development tools (Wrangler, ESLint, Prettier) and the scripts that run them. Not part of what is served |
| `.github/workflows/check.yml` | Runs the checks below on every pull request and every push to `main` |
| `wrangler.jsonc` | Cloudflare Workers configuration. It serves the `Source` folder |

There is no framework and no build step. The files in this repository are the files that get served.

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
- A Cloudflare Access application for the admin pages, at `/admin/links` and `/api/admin/links`. Put the team domain and the application's audience tag in `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD`. The values in the repository belong to the author's account, so replace them. While they are empty the admin pages are closed to everyone (see `Source/worker/admin-access.js`).

## Adding a page

1. Add a `<section data-view="name">` to `Source/index.html`.
2. Add its address, view name, title and description to `PAGES` in `Source/assets/scripts/site-pages.js`.
3. If it needs its own styles, add a file to `Source/assets/styles/` and link it in the `<head>` of `Source/index.html`, before `phone.css`.

## Adding a project page

A project page describes one project. It is laid out like a blog post, with a side panel for the links and facts. The project itself can live anywhere, with its own look; the page only describes it and links to it.

1. Add a `<section data-view="project-name">` to `Source/index.html`, next to the other project pages. Copy an existing one for the layout.
2. Add its address, `/projects/name`, to `PAGES` in `Source/assets/scripts/site-pages.js`, with `menu: 'projects'`.
3. Add a card for it to the grid on the Projects page, and a line to the projects tile on the home page.
4. In the side panel, put the "Open" and "Source" buttons, the facts (when it was built, what it is made with) and the blog posts about it. Leave out anything there is nothing to show for.

The page for this site, `/projects/codeoni`, also holds the design specification (see "Design changes").

## Adding a blog post

1. Add a `<section data-view="post-name">` to `Source/index.html`, above the other posts. Copy an existing post for the layout.
2. Add its address to `PAGES` in `Source/assets/scripts/site-pages.js`, with `menu: 'blog'`, `posted` set to the day it is published, and `tags` listing what it is about. Reuse existing tags where they fit: each tag becomes a topic beside the list on the blog page.
3. Add it as the first row of the list on the blog page: copy the row marked `latest`, with its title, one sentence saying what it is about, the day and the reading time. Then take `latest panel pop` and the "Latest" label off the row that was first. Add it also to the "More posts" list of the other posts, and to the blog tile on the home page as `<li data-home-post="/blog/its-address">`.
4. To show its view count, put `<span class="views" data-count="post:/blog/its-address"></span>` wherever the count should appear, and `<span class="reacted" data-reacted="/blog/its-address"></span>` after it for the short tally of reactions. Both go on the post's date line and on its row in the blog list. Views are counted without any further step.
5. For reaction buttons, put `<div class="reactions" data-reactions="/blog/its-address"></div>` inside `side-stay` in the side panel. Three other posts go in `more-posts`, after the columns. Copy both from another post.
6. If it is part of a series, add its address to that series in `SERIES` in `Source/assets/scripts/site-pages.js`, at its place in the reading order. A new series is a new name there with its list of addresses.

The home page shows the posts from the last seven days, three at most, or the newest one when none is that recent. The server works this out from `posted`.

The blog page has the list of posts beside a side panel with a search box and the topics. A search or a topic hides the rows that do not match. The search reads the full text of every post, which is already in the page, so a new post is searchable without any further step. What is shown lives in the address, such as `/blog?tag=cloudflare` or `/blog?q=cookie`. The code is in `Source/assets/scripts/blog-search.js`.

A series is a group of posts meant to be read in order. Each post is still a page of its own. A post in a series says which part it is above its text, lists every part in its side panel, and links to the previous and the next part after its text; its row on the blog page names the series and the part. All of it is drawn from `SERIES` by `Source/assets/scripts/blog-series.js`, so nothing in a post's own markup changes when a part is added.

### What a post can hold

- `<div class="in-short">`, first in the text: what the post says, in about three lines. Newer posts have one.
- `<pre data-file="bingo / room.ts"><code>`: the label is optional. The copy button and the colours are added by `Source/assets/scripts/blog-code.js`.
- `<figure class="diagram">` with an `<svg viewBox="0 0 480 …">` and a caption. Draw with `rect`, `path` and `text`; `class="hot"` fills the one thing that matters with the accent. The colours come from `blog.css`, so a drawing follows the theme. Give the `svg` an `aria-label` that says what it shows. At 480 units wide the words stay readable on a phone.
- A demo is a tag with `data-demo` and a script of its own, such as `demo-lost-reply.js`. Most posts need none.

The list of headings beside a post or a project page is made by `page-contents.js` from its `<h2>` tags. Each heading can be linked to, such as `/blog/a-post#the-honest-part`.

## Counts

The site keeps a total for each game (plays), each blog post (views) and each tool (visits). Any tag with `data-count="a name"` shows the total for that name; add `data-plain` to show the number alone. A tag stays empty until there is something to count.

- A tool on this site is counted when its page is opened: give its entry in `PAGES` a `tool` name, and its total is `tool:<name>:visits`.
- A tool that lives at its own address reports its own totals by sending the same request to `/api/counts`. List it in `OUTSIDE_TOOLS` in `Source/assets/scripts/site-pages.js` with the address it runs at; only that address can add to its totals. Dink reports `tool:dink:visits` and `tool:dink:games`.

The code is in `Source/worker/counters.js` and `Source/assets/scripts/counts.js`.

## Guest accounts

A visitor becomes a guest the first time they react to a post. The server sets one cookie, `__Host-guest`, holding a random secret, and stores only a fingerprint of it. A guest not seen for 30 days is deleted along with the record of which reactions were theirs; the totals stay. The details are in `Source/worker/guests.js`, and the tables are listed in `Source/worker/database.js`.

The reactions on offer are listed in `Source/assets/scripts/reaction-kinds.js`.

## Links

Saved links live at `/links`, and each has a short page at `/u/<code>`. Adding `?go` to a short address opens the saved page directly. Addresses are cleaned of tracking parameters before they are saved; the rules are in `Source/worker/clean-address.js`.

A YouTube or Facebook video plays on its link's page. Only YouTube's player says where it is up to, so only notes on YouTube videos carry times. A Facebook video must be public, and needs its full address (`/reel/…`, `/watch/?v=…` or `/<page>/videos/…`), not a "share" address.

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
- `blog-code.test.mjs`: the colouring of code in posts, the heading addresses and the lost-reply demo
- `blog-posts.test.mjs`: that every post in `PAGES` has its section, its row in the blog list and its entry on the home page tile, and that none of those is left without a post
- `blog-series.test.mjs`: that every part of a series is a post, and that a post is in one series at most
- `clean-address.test.mjs`: the cleaning of saved addresses: tracking parameters, YouTube shapes and what is refused
- `counts.test.mjs`: what the site counts and which address may add to each total
- `facebook-video.test.mjs`: the Facebook video addresses that can be played
- `home-posts.test.mjs`: which posts the home page shows
- `reactions.test.mjs`: reading, adding, swapping and taking back reactions, and the requests that are refused
- `redirects.test.mjs`: the `www` address, trailing slashes and moved pages
- `security-headers.test.mjs`: the security headers and the script pass made for each page
- `snapshots.test.mjs`: the pictures of saved pages
- `visit-counter.test.mjs`: telling people from bots, counting page loads and the footer text

The tests that touch the database use a small stand-in written in the test file, so none of them needs a Cloudflare account.

```
npm test
```

## Check your changes

Before opening a pull request, run `npm run check`. It runs the three checks below (lint, format check, tests) and stops at the first that fails. Each can also be run on its own:

- `npm test` for the tests
- `npm run lint` for ESLint, which finds mistakes in the scripts
- `npm run format` to format the scripts and styles with Prettier (`npm run format:check` only reports). `Source/index.html` is left as written

The same three run on Linux for every pull request; a run on macOS or Windows can be started by hand from the Actions tab.

## Design changes

The design specification for the site is the "Specification" part of the codeoni.com project page (`/projects/codeoni`). When the look or layout changes, update that page in the same change.

## Copyright

Copyright © 2026 Pasan Ratnayake. All rights reserved.

Everything in this repository, including the code, images, artwork and text, is the property of the author. None of it may be copied, modified, distributed or used without prior written permission. See [LICENSE](LICENSE).
