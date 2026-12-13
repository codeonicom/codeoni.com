// Where the page's scripts start. Each line switches on one part of the site;
// the part itself is in the file of the same name.
import { startThemeControls } from './theme-controls.js';
import { startProjectFilters } from './project-filters.js';
import { startGameTable } from './game-table.js';
import { drawMiniBoards } from './mini-boards.js';
import { drawBrandColours, startCopyColoursButton } from './brand-colours.js';
import { startPageRouter } from './page-router.js';

startThemeControls(drawBrandColours); // the brand page shows the colours in use, so it redraws when they change
startProjectFilters();
startGameTable();
drawMiniBoards();
startCopyColoursButton();
startPageRouter(); // last, because it shows the page and may open a game
