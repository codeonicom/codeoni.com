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

/* Changes what is shown, and the address with it. */
function changeView(changes, { keepFocus = false } = {}) {
  history.replaceState(null, '', addressFor({ ...readView(), ...changes }));
  drawLinks(keepFocus);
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

function linkCard(link) {
  const card = element('a', 'card panel link-card');
  card.href = '/u/' + link.code;
  const kind = element('span', 'mono eyebrow', typeLabel(link.type) + ' / ' + link.site);
  if (link.isPrivate) kind.append(' ', element('span', 'tag', 'Private'));
  card.append(kind, element('h3', '', link.title));
  if (link.author) card.append(element('p', 'muted', 'By ' + link.author));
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

function gridOf(shown) {
  const grid = element('div', 'grid');
  for (const link of shown) grid.append(linkCard(link));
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
      });
      title.append(only);
    } else {
      title.textContent = 'No ' + name;
    }
    title.append(' ', element('span', 'mono muted', String(groups.get(heading).length)));
    sections.push(title, gridOf(groups.get(heading)));
  }
  return sections;
}

function toolbar(view) {
  const search = element('input', 'input');
  search.type = 'search';
  search.id = 'links-search';
  search.placeholder = 'Search titles, notes, topics…';
  search.setAttribute('aria-label', 'Search the links');
  search.value = view.q;
  search.addEventListener('input', () =>
    changeView({ q: search.value.trim() }, { keepFocus: true })
  );

  const groupings = element('div', 'row');
  groupings.setAttribute('role', 'group');
  groupings.setAttribute('aria-label', 'How to group the links');
  for (const grouping of GROUPINGS) {
    const button = element('button', 'chip', grouping.label);
    button.type = 'button';
    button.setAttribute('aria-pressed', String(view.by === grouping.by));
    button.addEventListener('click', () => changeView({ by: grouping.by }));
    groupings.append(button);
  }

  const tools = element('div', 'links-tools');
  tools.append(search, groupings);

  // Filters in force, each with a way to drop it.
  const active = element('div', 'row');
  for (const name of FILTERS) {
    if (!view[name]) continue;
    const drop = element('button', 'chip', name + ': ' + labelOf(name, view[name]) + '  ✕');
    drop.type = 'button';
    drop.setAttribute('aria-pressed', 'true');
    drop.setAttribute('aria-label', 'Stop showing only ' + name + ' ' + labelOf(name, view[name]));
    drop.addEventListener('click', () => changeView({ [name]: '' }));
    active.append(drop);
  }
  if (active.children.length) tools.append(active);
  if (isOwner) {
    const manage = element('a', 'btn small', 'Manage links');
    manage.href = '/admin/links';
    tools.append(manage);
  }
  return tools;
}

function drawLinks(keepFocus) {
  const view = readView();
  const browser = byId('links-browser');

  let results;
  if (loadProblem) results = [element('p', 'muted', loadProblem)];
  else if (!links) results = [element('p', 'muted', 'Loading the links…')];
  else {
    const shown = links.filter((link) => matches(link, view));
    if (!links.length) results = [element('p', 'muted', 'Nothing has been saved yet.')];
    else if (!shown.length) results = [element('p', 'muted', 'No links match that.')];
    else results = view.by ? groupsOf(shown, view.by) : [gridOf(shown)];
  }

  const list = element('div', 'links-list');
  list.append(...results);

  // While typing, only the results are redrawn, so the search box keeps its place and focus.
  if (keepFocus && browser.querySelector('.links-list'))
    browser.querySelector('.links-list').replaceWith(list);
  else browser.replaceChildren(toolbar(view), list);
}

export function showLinksPage() {
  drawLinks(false);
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
    .then(() => drawLinks(false));
}
