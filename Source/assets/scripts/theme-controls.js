// The theme button in the header: dark or light, and the accent colour
// (ember, sakura or twilight). Choices are saved in the browser, and
// apply-saved-look.js puts them back on the next visit.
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

function switchTheme() {
  const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  root.setAttribute('data-theme', next);
  remember(THEME_KEY, next);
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
  const menu = byId('theme-menu');
  const isTouchScreen = window.matchMedia('(hover:none)');

  // With a mouse: a click switches the theme, and hovering shows the accent menu.
  // On a touch screen: a tap opens the menu, which holds both choices.
  byId('theme-toggle').addEventListener('click', () => {
    if (isTouchScreen.matches) {
      menu.classList.toggle('open');
    } else {
      switchTheme();
      onLookChange();
    }
  });
  byId('mode-switch').addEventListener('click', () => {
    switchTheme();
    onLookChange();
  });
  // A click anywhere else closes the menu.
  document.addEventListener('click', (event) => {
    if (!menu.contains(event.target)) menu.classList.remove('open');
  });

  for (const button of all('.schemes [data-scheme]')) {
    button.addEventListener('click', () => {
      useAccent(button.dataset.scheme);
      remember(ACCENT_KEY, button.dataset.scheme);
      onLookChange();
    });
  }
  useAccent(recall(ACCENT_KEY));
}
