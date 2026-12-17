// Where the page's scripts start. Each line switches on one part of the site;
// the part itself is in the file of the same name.
import { startThemeControls } from './theme-controls.js';
import { startGameTable } from './game-table.js';
import { drawMiniBoards } from './mini-boards.js';
import { drawBrandColours, startCopyColoursButton } from './brand-colours.js';
import { showAllCounts } from './counts.js';
import { startReactions } from './reactions.js';
import { startPostTags } from './blog-search.js';
import { startBlogSeries } from './blog-series.js';
import { startCodeBlocks } from './blog-code.js';
import { startLostReplyDemo } from './demo-lost-reply.js';
import { startPageRouter } from './page-router.js';

startThemeControls(drawBrandColours); // the specification shows the colours in use, so it redraws when they change
startGameTable();
drawMiniBoards();
startCopyColoursButton();
showAllCounts();
startReactions();
startPostTags();
startBlogSeries();
startCodeBlocks();
startLostReplyDemo();
startPageRouter(); // last, because it shows the page and may open a game
