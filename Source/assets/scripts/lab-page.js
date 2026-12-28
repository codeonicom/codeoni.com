// The Lab page: the list of what the Lab holds, and the one item now open
// beside it. The items and their order are in /assets/lab/lab-items.js. Each
// item's own code is fetched only when that item is opened.
import { LAB_ITEMS, labAddress, labItemNamed } from '../lab/lab-items.js';
import { byId, root } from './dom.js';
import { element } from './page-data.js';
import { startCodeBlocks } from './blog-code.js';

const LAB_FILES = '/assets/lab/';

let takeAway = null; // removes the item now on the page
let opened = 0; // counts calls to showLabPage, so a slow item cannot replace a newer one

function drawList(current) {
  byId('lab-list').replaceChildren(
    ...LAB_ITEMS.map((item) => {
      const link = element('a', '', item.name);
      link.href = labAddress(item);
      if (item === current) link.setAttribute('aria-current', 'page');
      const row = element('li');
      row.append(link);
      return row;
    })
  );
}

function linkButton(text, address, opensElsewhere) {
  const link = element('a', 'chip', text);
  link.href = address;
  if (opensElsewhere) {
    link.target = '_blank';
    link.rel = 'noopener';
  }
  return link;
}

function drawHeading(item) {
  byId('lab-kind').textContent = item.kind;
  byId('lab-name').textContent = item.name;
  byId('lab-summary').textContent = item.summary;
  byId('lab-links').replaceChildren(
    ...item.posts.map((post) => linkButton('Read: ' + post.title + ' ->', post.address, false)),
    ...item.repos.map((repo) => linkButton('Code: ' + repo.name + ' ->', repo.address, true))
  );
}

/* Shows the item's answer under it: the file itself, so what is read is what runs. */
async function drawSolution(item, isStillOpen) {
  const holder = byId('lab-solution');
  holder.hidden = true;
  if (!item.solution) return;
  const address = LAB_FILES + item.folder + '/' + item.solution;
  const response = await fetch(address + '?v=' + (root.dataset.version || ''));
  if (!response.ok || !isStillOpen()) return;

  const code = element('code', '', await response.text());
  const block = element('pre');
  block.dataset.file = 'lab / ' + item.folder + ' / ' + item.solution;
  block.append(code);
  const heading = element('h2', '', 'The solution');
  heading.id = 'solution';
  holder.replaceChildren(
    heading,
    element('p', '', 'This is the code that runs when you press the button above, as it is.'),
    block
  );
  holder.hidden = false;
  startCodeBlocks();
}

/* Opens the item with this folder name, or the newest one when no name is given. */
export async function showLabPage(folder) {
  const thisOpen = ++opened;
  const isStillOpen = () => thisOpen === opened && Boolean(byId('lab-item'));
  const item = labItemNamed(folder);
  drawList(item);

  const stage = byId('lab-item');
  if (stage.dataset.item === item.folder) return; // already on the page
  if (takeAway) takeAway();
  takeAway = null;
  stage.dataset.item = item.folder;
  drawHeading(item);

  const code = await import(LAB_FILES + item.folder + '/item.js');
  if (!isStillOpen()) return;
  takeAway = code.mount(stage);
  drawSolution(item, isStillOpen);
}
