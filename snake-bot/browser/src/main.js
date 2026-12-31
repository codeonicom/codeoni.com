// Puts the panel on the page and joins it to the bot.

import { Bot } from './bot.js';
import { Panel } from './panel.js';

// Running the file twice replaces the old panel with a new one.
window.snakeBot?.close();

const panel = new Panel({ onStart: () => bot.start(), onStop: () => bot.stop() });
const bot = new Bot((news) => panel.show(news, bot.running));

function stopOnEscape(event) {
  if (event.key === 'Escape') bot.stop();
}
// `true` means this hears the key before the game does, whatever the game does with it.
window.addEventListener('keydown', stopOnEscape, true);

function close() {
  bot.stop();
  panel.remove();
  window.removeEventListener('keydown', stopOnEscape, true);
}

// So that the bot can be looked at from the browser's console.
window.snakeBot = { bot, close };
