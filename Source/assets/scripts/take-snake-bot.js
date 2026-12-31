// The box in "How to use CodeOni Snake Bot" where a visitor takes the bot: a
// bookmark to drag to the bookmarks bar, and a button that copies the script.
//
// The script is snake-bot.js beside this file. It is made from the folder
// snake-bot/browser by its build.js and never edited here. This page only reads
// it as text: it runs on the game's page, not on this site. The bookmark holds
// the whole script, so nothing is fetched from this site when it is pressed.
import { all, root } from './dom.js';
import { element } from './page-data.js';

const SCRIPT = '/assets/scripts/snake-bot.js';

/* The script as the address of a bookmark, without its comments. build.js makes the same one, and a test compares them. */
export function bookmarkFrom(script) {
  const withoutComments = script.replace(/^\s*\/\/.*\n/gm, '').replace(/ +\/\/ .*$/gm, '');
  return 'javascript:' + encodeURIComponent(withoutComments);
}

function drawBox(box, script) {
  const news = element('p', 'demo-result');
  news.setAttribute('role', 'status');

  const bookmark = element('a', 'btn', 'CodeOni Snake Bot');
  bookmark.href = bookmarkFrom(script);
  bookmark.addEventListener('click', (event) => {
    event.preventDefault(); // the bot has nothing to play here
    news.textContent = "Drag it to your bookmarks bar, then press it there, on the game's page.";
  });

  const copy = element('button', 'chip', 'Copy the script');
  copy.type = 'button';
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(script);
      news.textContent = "Copied. Paste it into the console on the game's page.";
    } catch {
      news.textContent =
        'The browser did not allow copying. The link to the one file below has the same script.';
    }
  });

  const buttons = element('div', 'row');
  buttons.append(bookmark, copy);
  box.replaceChildren(
    element('p', 'mono eyebrow', 'Drag the first to your bookmarks bar, or copy the script'),
    buttons,
    news
  );
}

export async function showSnakeBot() {
  for (const box of all('[data-take-snake-bot]')) {
    if (box.dataset.drawn) continue;
    box.dataset.drawn = 'yes';
    try {
      const response = await fetch(SCRIPT + '?v=' + (root.dataset.version || ''));
      if (!response.ok) throw new Error('No script at ' + SCRIPT);
      drawBox(box, await response.text());
    } catch {
      box.textContent = 'The script could not be fetched. The link to the one file below has it.';
    }
  }
}
