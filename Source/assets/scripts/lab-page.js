// The Lab page: the list of what the Lab holds, and the one item now open
// beside it. The items and their order are in /assets/lab/lab-items.js. Each
// item's own code is fetched only when that item is opened.
import { LAB_ITEMS, labAddress, labItemNamed } from '../lab/lab-items.js';
import { byId, root } from './dom.js';
import { element } from './page-data.js';
import { startCodeBlocks } from './blog-code.js';
import { pieceOfCode } from './lab-code.js';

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

/* One piece of the item's code, as a block like the ones in posts. */
function codeBlock(item, text, name) {
  const block = element('pre');
  block.dataset.file = 'lab / ' + item.folder + ' / ' + item.solution.file;
  block.append(element('code', '', pieceOfCode(text, name)));
  return block;
}

/* A line of links: where the whole of the code is, and what else is worth a look. */
function linkLine(words, links) {
  const line = element('p', '', words + ' ');
  links.forEach((link, place) => {
    if (place > 0) line.append(place === links.length - 1 ? ' and ' : ', ');
    const anchor = element('a', '', link.name);
    anchor.href = link.address;
    if (link.address.startsWith('http')) {
      anchor.target = '_blank';
      anchor.rel = 'noopener';
    }
    line.append(anchor);
  });
  line.append('.');
  return line;
}

/* Shows the heart of the item's answer under it: a piece or two cut from the
   file that runs, then where to read the rest. */
async function drawSolution(item, isStillOpen) {
  const holder = byId('lab-solution');
  holder.hidden = true;
  if (!item.solution) return;
  const address = LAB_FILES + item.folder + '/' + item.solution.file;
  const response = await fetch(address + '?v=' + (root.dataset.version || ''));
  if (!response.ok || !isStillOpen()) return;
  const text = await response.text();

  const heading = element('h2', '', 'The solution');
  heading.id = 'solution';
  const parts = [heading, element('p', '', item.solution.says)];
  for (const name of item.solution.shows) parts.push(codeBlock(item, text, name));
  parts.push(
    linkLine('These lines are cut from the code that runs above. The whole of it is in', item.repos)
  );
  if (item.posts.length > 0) {
    const posts = item.posts.map((post) => ({ name: post.title, address: post.address }));
    parts.push(linkLine('How it came about is told in', posts));
  }
  for (const other of item.also || []) {
    const line = element('p');
    const anchor = element('a', '', other.name);
    anchor.href = other.address;
    anchor.target = '_blank';
    anchor.rel = 'noopener';
    line.append(anchor, ' ' + other.about);
    parts.push(line);
  }
  holder.replaceChildren(...parts);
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
