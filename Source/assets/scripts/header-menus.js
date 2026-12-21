// The pop-up menus in the header: the account menu under the username and the
// appearance menu under the theme button. Both work the same way, with a mouse,
// a finger or the keyboard: the button opens and closes its menu, and only one
// is open at a time. A click elsewhere, Escape, or moving the focus out closes it.
// What is inside each menu belongs to who-am-i.js and theme-controls.js.
import { all } from './dom.js';

function buttonOf(menu) {
  return menu.querySelector('[aria-expanded]');
}

function setOpen(menu, open) {
  menu.classList.toggle('open', open);
  buttonOf(menu).setAttribute('aria-expanded', String(open));
}

/* Closes every header menu. Used when the header is redrawn. */
export function closeHeaderMenus() {
  for (const menu of all('.head-menu')) setOpen(menu, false);
}

export function startHeaderMenus() {
  const menus = all('.head-menu');

  for (const menu of menus) {
    buttonOf(menu).addEventListener('click', () => {
      const open = !menu.classList.contains('open');
      for (const other of menus) setOpen(other, other === menu && open);
    });
    // Tabbing past the last thing in a menu closes it, so it never hangs open behind the focus.
    menu.addEventListener('focusout', (event) => {
      if (event.relatedTarget && !menu.contains(event.relatedTarget)) setOpen(menu, false);
    });
  }

  document.addEventListener('click', (event) => {
    for (const menu of menus) if (!menu.contains(event.target)) setOpen(menu, false);
  });
  // Escape closes the open menu, and a keyboard user lands back on the button that opened it.
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    for (const menu of menus) {
      if (!menu.classList.contains('open')) continue;
      setOpen(menu, false);
      buttonOf(menu).focus();
    }
  });
}
