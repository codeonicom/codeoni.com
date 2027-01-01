// The Links page: every saved link, searchable, and grouped by topic, site,
// type or author.
//
// What is being shown lives in the address, so any view can be shared:
//
//   /links?by=topic            grouped by topic
//   /links?topic=caching       only links with that topic
//   /links?q=cache&by=site     a search, grouped by site
//
// The links come from the server at /api/links.
import { byId } from './dom.js';
import { element } from './page-data.js';
import { typeLabel } from './link-kinds.js';

const GROUPINGS = [
  { by: '', label: 'Newest' },
  { by: 'topic', label: 'By topic' },
  { by: 'site', label: 'By site' },
  { by: 'type', label: 'By type' },
  { by: 'author', label: 'By author' },
];
const FILTERS = ['topic', 'site', 'type', 'author'];

let links = null; // null until the server has answered
let isOwner = false;
let loadProblem = '';

/* What the address asks for: { q, by, topic, site, type, author }. */
function readView() {
  const query = new URLSearchParams(location.search);
  const view = { q: query.get('q') || '', by: query.get('by') || '' };
  if (!GROUPINGS.some((grouping) => grouping.by === view.by)) view.by = '';
  for (const name of FILTERS) view[name] = query.get(name) || '';
  return view;
}

function addressFor(view) {
  const query = new URLSearchParams();
  for (const name of ['q', 'by', ...FILTERS]) if (view[name]) query.set(name, view[name]);
  const text = query.toString();
  return '/links' + (text ? '?' + text : '');
}

/*
 * Changes what is shown, and the address with it. A choice gets its own place
 * in the history, so Back returns to the view before it; typing in the search
 * box only rewrites the address.
 */
function changeView(changes, { typing = false } = {}) {
  const address = addressFor({ ...readView(), ...changes });
  if (typing) history.replaceState(history.state, '', address);
  else if (address !== location.pathname + location.search) {
    const state = { ...history.state, scroll: window.scrollY };
    history.replaceState(state, '');
    history.pushState(state, '', address);
  }
  drawLinks();
}

/* The values a link has for a grouping: its topics, or its one site, type or author. */
function valuesOf(link, name) {
  if (name === 'topic') return link.topics;
  if (name === 'type') return [link.type];
  return link[name] ? [link[name]] : [];
}

function labelOf(name, value) {
  return name === 'type' ? typeLabel(value) : value;
}

function matches(link, view) {
  for (const name of FILTERS) {
    if (view[name] && !valuesOf(link, name).includes(view[name])) return false;
  }
  if (!view.q) return true;
  const everything = [
    link.title,
    link.site,
    link.author,
    typeLabel(link.type),
    link.summary,
    ...link.topics,
    ...link.notes.map((note) => note.text),
  ]
    .join(' ')
    .toLowerCase();
  return view.q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => everything.includes(word));
}

function linkCard(link, headingTag) {
  const card = element('a', 'card panel link-card');
  card.href = '/u/' + link.code;
  const kind = element('span', 'mono eyebrow', typeLabel(link.type) + ' / ' + link.site);
  if (link.isPrivate) kind.append(' ', element('span', 'tag', 'Private'));
  card.append(kind, element(headingTag, '', link.title));
  if (link.author) card.append(element('p', 'muted', 'By ' + link.author));
  if (link.summary) card.append(element('p', 'muted link-summary', link.summary));
  if (link.topics.length) {
    const topics = element('div', 'row topics');
    for (const topic of link.topics) topics.append(element('span', 'tag', topic));
    card.append(topics);
  }
  const notesCount = link.notes.length;
  const foot = element('div', 'foot');
  foot.append(
    element(
      'span',
      'mono muted',
      notesCount ? notesCount + (notesCount === 1 ? ' note' : ' notes') : ''
    ),
    element('span', 'mono', 'Open ->')
  );
  card.append(foot);
  return card;
}

/* "headingTag" is the level of each card's title: h2 under the page's heading, h3 under a group's. */
function gridOf(shown, headingTag) {
  const grid = element('div', 'grid');
  for (const link of shown) grid.append(linkCard(link, headingTag));
  return grid;
}

/* The links under headings, one heading per topic, site, type or author. */
function groupsOf(shown, name) {
  const groups = new Map();
  const add = (heading, link) => groups.set(heading, [...(groups.get(heading) || []), link]);
  for (const link of shown) {
    const values = valuesOf(link, name);
    if (values.length) for (const value of values) add(value, link);
    else add('', link);
  }
  const headings = [...groups.keys()].sort(
    (first, second) => (first === '') - (second === '') || first.localeCompare(second)
  );

  const sections = [];
  for (const heading of headings) {
    const title = element('h2', 'group-title');
    if (heading) {
      // The heading is a link to just that group, so a group can be shared too.
      const only = element('a', '', labelOf(name, heading));
      only.href = addressFor({ [name]: heading });
      only.addEventListener('click', (event) => {
        event.preventDefault();
        changeView({ by: '', [name]: heading });
        // The heading pressed is gone: the keyboard moves to the filter it made.
        byId('links-browser')
          .querySelector('[data-drop="' + name + '"]')
          .focus();
      });
      title.append(only);
    } else {
      title.textContent = 'No ' + name;
    }
    title.append(' ', element('span', 'mono muted', String(groups.get(heading).length)));
    sections.push(title, gridOf(groups.get(heading), 'h3'));
  }
  return sections;
}

/* The search box and the groupings. It is built once and then kept, so pressing a button does not lose the keyboard's place. */
function toolbar() {
  const search = element('input', 'input');
  search.type = 'search';
  search.id = 'links-search';
  search.placeholder = 'Search titles, notes, topics…';
  search.setAttribute('aria-label', 'Search the links');
  search.addEventListener('input', () => changeView({ q: search.value.trim() }, { typing: true }));

  const groupings = element('div', 'row');
  groupings.setAttribute('role', 'group');
  groupings.setAttribute('aria-label', 'How to group the links');
  for (const grouping of GROUPINGS) {
    const button = element('button', 'chip', grouping.label);
    button.type = 'button';
    button.dataset.by = grouping.by;
    button.addEventListener('click', () => changeView({ by: grouping.by }));
    groupings.append(button);
  }

  // The owner's way in. It is something to do, not a way to look at the list, so it
  // stands apart from the chips: at the far end of the search box's row, with a pencil.
  const manage = element('a', 'btn small links-manage');
  manage.href = '/admin/links';
  manage.append(pencilIcon(), 'Manage links');

  const top = element('div', 'links-top');
  top.append(search, manage);

  const tools = element('div', 'links-tools');
  tools.append(top, groupings, element('div', 'row links-filters'));
  return tools;
}

/* A small pencil, drawn in the colour of the text beside it. */
function pencilIcon() {
  const shape = 'http://www.w3.org/2000/svg';
  const icon = document.createElementNS(shape, 'svg');
  icon.setAttribute('viewBox', '0 0 24 24');
  icon.setAttribute('aria-hidden', 'true');
  const line = document.createElementNS(shape, 'path');
  line.setAttribute('d', 'M4 20h4L19 9l-4-4L4 16z M13 7l4 4');
  icon.append(line);
  return icon;
}

/* One filter in force, as a button that drops it. */
function filterChip(name, value) {
  const drop = element('button', 'chip', name + ': ' + labelOf(name, value) + '  ✕');
  drop.type = 'button';
  drop.dataset.drop = name;
  drop.setAttribute('aria-pressed', 'true');
  drop.setAttribute('aria-label', 'Stop showing only ' + name + ' ' + labelOf(name, value));
  drop.addEventListener('click', () => {
    changeView({ [name]: '' });
    byId('links-browser').querySelector('[data-by][aria-pressed="true"]').focus();
  });
  return drop;
}

/* Brings the toolbar up to date with what the address asks for. */
function updateToolbar(tools, view) {
  const search = tools.querySelector('input');
  // Left alone while it already says the same, so a space being typed stays.
  if (search.value.trim() !== view.q) search.value = view.q;
  for (const button of tools.querySelectorAll('[data-by]'))
    button.setAttribute('aria-pressed', String(button.dataset.by === view.by));
  const active = tools.querySelector('.links-filters');
  active.replaceChildren(
    ...FILTERS.filter((name) => view[name]).map((name) => filterChip(name, view[name]))
  );
  active.hidden = !active.children.length;
  tools.querySelector('a[href="/admin/links"]').hidden = !isOwner;
}

/* The filters in force, in words, such as "search “cache”, topic caching". */
function filtersInUse(view) {
  return [
    view.q && 'search “' + view.q + '”',
    ...FILTERS.map((name) => view[name] && name + ' ' + labelOf(name, view[name])),
  ]
    .filter(Boolean)
    .join(', ');
}

/* Drops the search, the filters and the grouping, and puts the keyboard on the first link. */
function showAllLinks() {
  changeView(Object.fromEntries(['q', 'by', ...FILTERS].map((name) => [name, ''])));
  const first = byId('links-browser').querySelector('.link-card');
  if (first) first.focus();
}

function nothingMatches(view) {
  const reset = element('button', 'chip', 'Show all links');
  reset.type = 'button';
  reset.addEventListener('click', showAllLinks);
  return [element('p', 'muted', 'No links match: ' + filtersInUse(view) + '.'), reset];
}

function drawLinks() {
  const view = readView();
  const browser = byId('links-browser');

  let results;
  if (loadProblem) results = [element('p', 'muted', loadProblem)];
  else if (!links) results = [element('p', 'muted', 'Loading the links…')];
  else {
    const shown = links.filter((link) => matches(link, view));
    if (!links.length) results = [element('p', 'muted', 'Nothing has been saved yet.')];
    else if (!shown.length) results = nothingMatches(view);
    else results = view.by ? groupsOf(shown, view.by) : [gridOf(shown, 'h2')];
  }

  const list = element('div', 'links-list');
  list.append(...results);

  // Only the results are replaced; the toolbar keeps its place and the keyboard's.
  if (!browser.querySelector('.links-tools'))
    browser.replaceChildren(toolbar(), element('div', 'links-list'));
  updateToolbar(browser.querySelector('.links-tools'), view);
  browser.querySelector('.links-list').replaceWith(list);
}

export function showLinksPage() {
  drawLinks();
  fetch('/api/links')
    .then((response) => (response.ok ? response.json() : Promise.reject()))
    .then((reply) => {
      links = reply.links;
      isOwner = Boolean(reply.isOwner);
      loadProblem = '';
    })
    .catch(() => {
      loadProblem = 'The links could not be loaded. Please try again later.';
    })
    .then(() => drawLinks());
}
