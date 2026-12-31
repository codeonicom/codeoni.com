// CodeOni Snake Bot as the site gives it to visitors, and as the posts quote it. Run with:  npm test
// The bot's own tests are in snake-bot/.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Script } from 'node:vm';
import { bookmarklet, bot } from '../snake-bot/browser/build.js';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const BUILD_AGAIN = 'run "node build.js" in snake-bot/browser';

// These files read the page when they load, so give them an empty one.
globalThis.document = { documentElement: {}, querySelectorAll: () => [] };
const { bookmarkFrom } = await import('../Source/assets/scripts/take-snake-bot.js');

test('the script the site serves is the one built from snake-bot/browser/src', () => {
  assert.ok(read('Source/assets/scripts/snake-bot.js') === bot, BUILD_AGAIN);
  assert.ok(read('snake-bot/browser/dist/snake-bot.js') === bot, BUILD_AGAIN);
});

test('the bookmark on the site is the one build.js makes, and holds a whole script', () => {
  assert.ok(bookmarkFrom(bot) === bookmarklet);
  assert.ok(read('snake-bot/browser/dist/install.html').includes(bookmarklet), BUILD_AGAIN);
  new Script(decodeURIComponent(bookmarklet.slice('javascript:'.length))); // throws if it is not good JavaScript
});

test('the posts quote the bot as it is', () => {
  const pages = readdirSync(new URL('../Source/assets/pages/', import.meta.url));
  const withoutIndents = (code) => code.replaceAll(/^ +/gm, '');
  let quotes = 0;
  for (const page of pages) {
    const html = read('Source/assets/pages/' + page);
    for (const [, file, quote] of html.matchAll(
      /<pre data-file="(snake-bot \/[^"]*)"><code>(.*?)<\/code>/gs
    )) {
      const code = quote.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
      const source = withoutIndents(read(file.replaceAll(' / ', '/')));
      assert.ok(source.includes(withoutIndents(code)), page + ' quotes ' + file + ':\n' + code);
      quotes++;
    }
  }
  assert.equal(quotes, 8);
});
