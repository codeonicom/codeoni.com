// The totals from before the site opened to the public, in the post "Before
// the launch". They come from GET /api/archive (see worker/archive-api.js):
// the totals that were kept once the counts have started again, and until then
// the totals so far. A post asks for them with
//
//   <div data-launch-numbers>…</div>
//
// and what is inside that tag stays on show when they cannot be fetched. The
// owner's page, admin-counts.js, draws the same tables.
import { all } from './dom.js';
import { element } from './page-data.js';
import { PAGES } from './site-pages.js';
import { REACTIONS } from './reaction-kinds.js';

const NOT_AVAILABLE = 'The numbers could not be fetched just now. Reload the page to try again.';

const written = (n) => n.toLocaleString('en');
const counted = (n, one, many) => written(n) + ' ' + (n === 1 ? one : many);
const capitalised = (word) => word[0].toUpperCase() + word.slice(1);

/* The name of a game, from the title of its page: "Reversi · Playground" is "Reversi". */
function gameName(id) {
  const page = Object.values(PAGES).find((candidate) => candidate.game === id);
  return page ? page.title.split(' · ')[0] : id;
}

/* "dink:games" as "Dink, games played". */
function toolRowName(rest) {
  const [tool, what] = rest.split(':');
  return capitalised(tool) + ', ' + (what === 'games' ? 'games played' : what);
}

/* The rows under one kind of name, such as "post:", the largest first. A total of zero is left out. */
function rowsFor(counts, start, nameOf) {
  return Object.entries(counts)
    .filter(([name, n]) => name.startsWith(start) && n > 0)
    .map(([name, n]) => [nameOf(name.slice(start.length)), n])
    .sort((first, second) => second[1] - first[1]);
}

/* How often each kind of reaction was chosen, over all posts. */
function reactionRows(counts) {
  return REACTIONS.map(({ kind, label }) => {
    const names = Object.keys(counts).filter(
      (name) => name.startsWith('reaction:') && name.endsWith(':' + kind)
    );
    return [label, names.reduce((sum, name) => sum + counts[name], 0)];
  }).filter(([, n]) => n > 0);
}

/*
 * The totals as tables: { what, unit, rows: [[name, n]], addsUp }. addsUp says
 * whether a last row with the sum makes sense. A table with no rows is left out.
 */
export function numberTables({ visits, counts }) {
  return [
    {
      what: 'Page loads',
      unit: 'Visits',
      rows: [
        ['By people', visits.human],
        ['By bots', visits.bot],
      ],
      addsUp: true,
    },
    {
      what: 'Post',
      unit: 'Views',
      rows: rowsFor(counts, 'post:', (path) => (PAGES[path] ? PAGES[path].title : path)),
      addsUp: true,
    },
    { what: 'Game', unit: 'Plays', rows: rowsFor(counts, 'game:', gameName), addsUp: true },
    { what: 'Tool', unit: 'Total', rows: rowsFor(counts, 'tool:', toolRowName), addsUp: false },
    { what: 'Reaction', unit: 'Chosen', rows: reactionRows(counts), addsUp: true },
  ].filter((table) => table.rows.length);
}

function tableRow(cellName, name, value) {
  const row = element('tr');
  const number = element(cellName, 'num', value);
  row.append(element(cellName, '', name), number);
  return row;
}

function drawTable({ what, unit, rows, addsUp }) {
  const head = element('thead');
  head.append(tableRow('th', what, unit));
  const body = element('tbody');
  for (const [name, n] of rows) body.append(tableRow('td', name, written(n)));
  if (addsUp && rows.length > 1) {
    const total = tableRow('td', 'All together', written(rows.reduce((sum, [, n]) => sum + n, 0)));
    total.className = 'total';
    body.append(total);
  }
  const table = element('table');
  table.append(head, body);
  const wrapper = element('div', 'tablewrap numbers');
  wrapper.append(table);
  return wrapper;
}

/* Every table for these totals, ready to be put on a page. */
export function drawNumbers(totals) {
  return numberTables(totals).map(drawTable);
}

/* When the totals were kept, such as "31 December 2026 at 21:04 UTC". */
export function momentText(seconds) {
  const moment = new Date(seconds * 1000);
  const part = (options) => moment.toLocaleString('en-GB', { ...options, timeZone: 'UTC' });
  return (
    part({ day: 'numeric', month: 'long', year: 'numeric' }) +
    ' at ' +
    part({ hour: '2-digit', minute: '2-digit' }) +
    ' UTC'
  );
}

/* The line above the tables: whether these are the final numbers, and how many visits there were. */
export function introText({ taken, visits }) {
  const total =
    counted(visits.human, 'visit', 'visits') + ' by people and ' + written(visits.bot) + ' by bots';
  return taken
    ? 'The final count, taken on ' + momentText(taken) + ': ' + total + '.'
    : 'So far: ' + total + '. The counts have not been reset yet, so these still move.';
}

/* What the post says about reactions, once it is known that they were reset as well. */
const REACTIONS_WERE_RESET =
  'The reactions on posts went back to zero too. The ones chosen before the launch are in the table above.';

async function drawInto(box) {
  try {
    const response = await fetch('/api/archive');
    if (!response.ok) throw new Error('no numbers');
    const totals = await response.json();
    box.replaceChildren(element('p', '', introText(totals)), ...drawNumbers(totals));
    if (totals.reactionsReset)
      for (const line of all('[data-launch-reactions]')) line.textContent = REACTIONS_WERE_RESET;
  } catch {
    box.replaceChildren(element('p', 'muted', NOT_AVAILABLE));
    delete box.dataset.drawn; // the next time the page is drawn, it asks again
  }
}

export function showLaunchNumbers() {
  for (const box of all('[data-launch-numbers]')) {
    if (box.dataset.drawn) continue;
    box.dataset.drawn = 'yes';
    drawInto(box);
  }
}
