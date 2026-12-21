// The appearance menu under the theme button in the header: light or dark, and
// the accent colour (ember, sakura or twilight). It is the same menu whether or
// not the visitor is signed in. Choices are saved in the browser, and
// apply-saved-look.js puts them back on the next visit. header-menus.js opens
// and closes the menu.
import { root, byId, all } from './dom.js';

const THEME_KEY = 'codeoni-theme';
const ACCENT_KEY = 'codeoni-scheme';
const DEFAULT_ACCENT = 'ember';
const OTHER_ACCENTS = ['sakura', 'twilight'];

// Storage can be blocked by the browser. The site works the same without it.
function recall(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function remember(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* not saved */
  }
}

/* Marks the button for the theme now showing, which apply-saved-look.js chose before the page was drawn. */
function showTheme() {
  const theme = root.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
  for (const button of all('.modes [data-mode]')) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === theme));
  }
}

function useTheme(name) {
  const theme = name === 'light' ? 'light' : 'dark';
  root.setAttribute('data-theme', theme);
  remember(THEME_KEY, theme);
  showTheme();
}

function useAccent(name) {
  const accent = OTHER_ACCENTS.includes(name) ? name : DEFAULT_ACCENT;
  if (accent === DEFAULT_ACCENT) root.removeAttribute('data-scheme');
  else root.setAttribute('data-scheme', accent);

  for (const button of all('.schemes [data-scheme]')) {
    button.setAttribute('aria-pressed', String(button.dataset.scheme === accent));
  }
  drawFavicon();
}

/* Redraws the browser tab icon in the current accent colour. */
function drawFavicon() {
  const colour = getComputedStyle(root).getPropertyValue('--accent').trim();
  const icon =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><rect x="2" y="2" width="124" height="124" rx="30" fill="#14121E"/><path d="M25 54 Q12 33 33 15 Q27 35 46 43 L35 57Z M103 54 Q116 33 95 15 Q101 35 82 43 L93 57Z" fill="' +
    colour +
    '"/><path d="M45 66 L27 80 L45 94 M83 66 L101 80 L83 94 M73 59 L55 101" fill="none" stroke="' +
    colour +
    '" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  byId('favicon').href = 'data:image/svg+xml,' + encodeURIComponent(icon);
}

/* Wires up the buttons. onLookChange runs after the theme or the accent changes. */
export function startThemeControls(onLookChange) {
  for (const button of all('.modes [data-mode]')) {
    button.addEventListener('click', () => {
      if (button.getAttribute('aria-pressed') === 'true') return;
      useTheme(button.dataset.mode);
      drawFavicon();
      onLookChange();
    });
  }
  showTheme();

  for (const button of all('.schemes [data-scheme]')) {
    button.addEventListener('click', () => {
      useAccent(button.dataset.scheme);
      remember(ACCENT_KEY, button.dataset.scheme);
      onLookChange();
    });
  }
  useAccent(recall(ACCENT_KEY));
}
