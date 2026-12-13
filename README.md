# codeoni.com

The personal site of Pasan Ratnayake: projects, notes on building software, and a few small games to play in the browser.

Live at [codeoni.com](https://codeoni.com).

## What is here

| Path | What it is |
|---|---|
| `Source/index.html` | The whole site: every page, the styles and the script that switches between pages |
| `Source/worker.js` | A small server script. It gives each page its own title and description, answers unknown addresses with a 404, and redirects `www` |
| `Source/assets/games/` | One script per game, fetched only when that game is opened |
| `Source/assets/` | Images, the symbol and the mascot, as served by the site |
| `Assets/` | Brand kit files and design mockups. Reference only; not served |
| `wrangler.jsonc` | Cloudflare Workers configuration. It serves the `Source` folder |

There is no framework and no build step. The files in this repository are the files that get served.

## Run it locally

You need Node.js. From the repository folder:

```
npx wrangler dev --port 4173
```

Then open http://localhost:4173.

## Deploy

The site runs on Cloudflare Workers. Cloudflare builds and deploys every push to `main`, and builds a preview for every pull request.

## Adding a page

1. Add a `<section data-view="name">` to `Source/index.html`.
2. Add its address to `ROUTES` and its title to `TITLES` in the script at the bottom of `Source/index.html`.
3. Add its address, title and description to `PAGES` in `Source/worker.js`.

## Copyright

Copyright © 2026 Pasan Ratnayake. All rights reserved.

Everything in this repository, including the code, images, artwork and text, is the property of the author. None of it may be copied, modified, distributed or used without prior written permission. See [LICENSE](LICENSE).
