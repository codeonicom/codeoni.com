// Where the page's scripts start. Each line switches on one part of the site;
// the part itself is in the file of the same name.
import { startHeaderMenus } from './header-menus.js';
import { startThemeControls } from './theme-controls.js';
import { loadPageState } from './page-state.js';
import { startPageRouter, redrawAfterLookChange, redrawNumbers } from './page-router.js';
import { startWhoAmI } from './who-am-i.js';

startHeaderMenus();
startThemeControls(redrawAfterLookChange);
loadPageState(redrawNumbers); // counts, visit totals and reactions arrive a moment after the page
startPageRouter(); // shows the page, and from then on moves between pages without reloading
startWhoAmI(); // fills the account part of the header once Passport answers; the header stays as it was if not
