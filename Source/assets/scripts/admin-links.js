// The owner's page for adding and editing saved links, at /admin/links.
// Only loaded when that page is shown; the server refuses everyone else.
//
// Two screens, chosen by the address:
//   /admin/links              paste an address to add it, and the list of links
//   /admin/links?edit=<code>  the editor for one link
//
// Adding goes: paste -> the server cleans the address and suggests a title ->
// the editor opens with those filled in -> Save.
//
// For a video the editor shows the player beside the notes. "Add note at 12:34"
// stamps a note with wherever the video is up to, so a time never has to be typed.
// Facebook's player does not say where it is up to, so those notes have no times.
import { byId } from './dom.js';
import { element } from './page-data.js';
import { LINK_TYPES, facebookVideo, formatTime, parseTime, wantsSnapshot } from './link-kinds.js';
import { createFacebookPlayer, createVideoPlayer } from './video-player.js';
import { copyButton, snapshotFigure, videoIdOf } from './link-page.js';

const ADMIN_PAGE = '/admin/links';
const API = '/api/admin/links';

let hasUnsavedChanges = false;
window.addEventListener('beforeunload', (event) => {
  if (hasUnsavedChanges) event.preventDefault(); // the browser asks before leaving
});

/* Calls the server and returns { ok, status, data }. Never throws. */
async function callServer(method, path, body) {
  try {
    const response = await fetch(path, { method, body: body ? JSON.stringify(body) : undefined });
    return { ok: response.ok, status: response.status, data: await response.json() };
  } catch {
    return { ok: false, status: 0, data: { error: 'The server could not be reached.' } };
  }
}

function goTo(address) {
  history.pushState(null, '', address);
  showAdminLinks();
}

/* A labelled form field. The hint is optional. */
function field(label, input, hint) {
  const wrapper = element('label', 'field');
  wrapper.append(element('span', '', label), input);
  if (hint) wrapper.append(element('small', '', hint));
  return wrapper;
}

function textInput(value, placeholder) {
  const input = element('input', 'input');
  input.type = 'text';
  input.value = value || '';
  if (placeholder) input.placeholder = placeholder;
  return input;
}

/* ---------- the first screen: add a link, and the list ---------- */

function addBox(status) {
  const address = element('input', 'input');
  address.type = 'url';
  address.placeholder = 'Paste an address, such as https://…';
  address.setAttribute('aria-label', 'The address to save');
  address.required = true;

  const add = element('button', 'btn', 'Add');
  add.type = 'submit';

  const form = element('form', 'add-box');
  form.append(address, add);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    add.disabled = true;
    status.textContent = 'Cleaning the address and looking up its title…';
    const reply = await callServer('POST', API + '/preview', { url: address.value });
    add.disabled = false;
    if (!reply.ok) {
      status.textContent = reply.data.error;
      return;
    }
    if (reply.data.existing) {
      goTo(ADMIN_PAGE + '?edit=' + reply.data.existing + '&was=saved');
      return;
    }
    const draft = {
      code: null,
      url: reply.data.url,
      removed: reply.data.removed,
      title: reply.data.details.title,
      author: reply.data.details.author,
      type: reply.data.details.type,
      topics: [],
      summary: '',
      notes: [],
      isPrivate: false,
    };
    showEditor(draft);
  });
  setTimeout(() => address.focus(), 0);
  return form;
}

function linkRow(link) {
  const row = element('li', 'admin-row');
  const title = element('a', '', link.title);
  title.href = ADMIN_PAGE + '?edit=' + link.code;
  title.addEventListener('click', (event) => {
    event.preventDefault();
    goTo(title.getAttribute('href'));
  });
  const about = element('span', 'mono muted', link.site + ' · /u/' + link.code);
  if (link.isPrivate) about.append(' ', element('span', 'tag', 'Private'));
  const name = element('strong');
  name.append(title);
  const text = element('div');
  text.append(name, about);
  const view = element('a', 'chip', 'View');
  view.href = '/u/' + link.code;
  row.append(text, view);
  return row;
}

async function showList() {
  const root = byId('admin-links');
  const status = element('p', 'muted');
  status.setAttribute('role', 'status');
  const list = element('ul', 'panel admin-list');
  list.append(element('li', 'muted', 'Loading…'));

  const head = element('div', 'view-head');
  head.append(element('p', 'mono eyebrow', 'Owner only'), element('h1', '', 'Manage links.'));
  const browse = element('a', 'back mono', '<- The public Links page');
  browse.href = '/links';
  const counts = element('a', '', 'Archive the counts and start them again');
  counts.href = '/admin/counts';
  const countsLine = element('p', 'muted');
  countsLine.append(counts);
  root.replaceChildren(
    browse,
    head,
    addBox(status),
    status,
    element('h2', 'group-title list-title', 'Saved links'),
    list,
    countsLine
  );

  const reply = await callServer('GET', '/api/links');
  if (!reply.ok) {
    list.replaceChildren(
      element('li', 'muted', reply.data.error || 'The links could not be loaded.')
    );
    return;
  }
  const rows = reply.data.links.map(linkRow);
  list.replaceChildren(
    ...(rows.length
      ? rows
      : [element('li', 'muted', 'Nothing saved yet. Paste an address above to add the first one.')])
  );
}

/* ---------- the editor ---------- */

/* One note: its time (for a video), its text, and a button to remove it. */
function noteRow(note, { player, onChange, onEnter }) {
  const row = element('li', 'note-row');
  if (player) {
    const time = element('input', 'input time');
    time.type = 'text';
    time.value = note.at === null ? '' : formatTime(note.at);
    time.placeholder = '0:00';
    time.setAttribute('aria-label', 'Time in the video');
    time.addEventListener('change', () => {
      note.at = time.value.trim() ? parseTime(time.value) : null;
      time.value = note.at === null ? '' : formatTime(note.at);
      onChange();
    });
    const jump = element('button', 'chip icon', '▶');
    jump.type = 'button';
    jump.title = 'Play from this time';
    jump.setAttribute('aria-label', 'Play from this time');
    jump.addEventListener('click', () => {
      if (note.at !== null) player.seekTo(note.at);
    });
    row.append(time, jump);
  }

  const text = element('input', 'input');
  text.type = 'text';
  text.value = note.text;
  text.placeholder = 'What happens here, or what you noticed';
  text.setAttribute('aria-label', 'Note');
  text.addEventListener('input', () => {
    note.text = text.value;
    onChange();
  });
  text.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault(); // Enter adds the next note instead of saving the form
    onEnter();
  });

  const remove = element('button', 'chip icon', '✕');
  remove.type = 'button';
  remove.title = 'Remove this note';
  remove.setAttribute('aria-label', 'Remove this note');
  remove.addEventListener('click', () => onChange(note));

  row.append(text, remove);
  row.focusText = () => text.focus();
  return row;
}

/* The notes editor. Returns its element; it changes link.notes in place. */
function notesEditor(link, player, markChanged) {
  const list = element('ol', 'note-rows');
  const add = element('button', 'btn small');
  add.type = 'button';
  const setAddLabel = () => {
    add.textContent = player ? '＋ Add note at ' + formatTime(player.currentTime()) : '＋ Add note';
  };
  setAddLabel();
  if (player) player.onTimeChange(setAddLabel);

  function draw(focusNote) {
    const rows = link.notes.map((note) => {
      const row = noteRow(note, {
        player,
        onChange(removed) {
          markChanged();
          if (removed) {
            link.notes = link.notes.filter((other) => other !== removed);
            draw();
          }
        },
        onEnter: addNote,
      });
      if (note === focusNote) setTimeout(row.focusText, 0);
      return row;
    });
    list.replaceChildren(...rows);
    list.hidden = !rows.length;
  }

  function addNote() {
    const note = { at: player ? Math.floor(player.currentTime()) : null, text: '' };
    link.notes.push(note);
    // Timed notes stay in the order of the video.
    if (player)
      link.notes.sort((first, second) => (first.at ?? Infinity) - (second.at ?? Infinity));
    markChanged();
    draw(note);
  }
  add.addEventListener('click', addNote);
  draw();

  const hint = player
    ? 'Play the video, and press the button when something is worth noting. Press Enter in a note to add the next one.'
    : 'Press Enter in a note to add the next one.';
  const editor = element('div', 'notes-editor');
  // The button sits right under the video, above the list, so it never moves away as notes are added.
  editor.append(
    element('h2', 'group-title', player ? 'Notes, by time' : 'Notes'),
    element('p', 'muted', hint),
    add,
    list
  );
  return editor;
}

/* The picture of the saved page, with buttons to take it again or remove it. */
function snapshotEditor(link, takeNow) {
  const box = element('div', 'snapshot-editor');
  const status = element('span', 'muted');
  status.setAttribute('role', 'status');

  async function change(method, waiting) {
    for (const button of box.querySelectorAll('button')) button.disabled = true;
    status.textContent = waiting;
    const reply = await callServer(method, API + '/' + link.code + '/snapshot');
    if (reply.ok) link.snapshot = reply.data.snapshot;
    draw(reply.ok ? '' : reply.data.error);
  }

  function button(label, method, waiting) {
    const made = element('button', 'chip', label);
    made.type = 'button';
    made.addEventListener('click', () => change(method, waiting));
    return made;
  }

  function draw(message) {
    status.textContent = message;
    const row = element('div', 'row');
    row.append(
      button(
        link.snapshot ? 'Take again' : 'Take a snapshot',
        'POST',
        'Taking a picture of the page…'
      )
    );
    if (link.snapshot) row.append(button('Remove', 'DELETE', 'Removing…'));
    row.append(status);
    box.replaceChildren(
      element('h2', 'group-title', 'Snapshot'),
      ...(link.snapshot ? [snapshotFigure(link)] : []),
      row
    );
  }

  draw('');
  if (takeNow) change('POST', 'Taking a picture of the page…');
  return box;
}

/* One line of the address panel: what the address is, the address as a link, and an optional button. */
function addressLine(label, text, href, button) {
  const address = element('a', '', text);
  address.href = href;
  address.target = '_blank';
  address.rel = 'noopener';
  address.title = text; // a long address is cut short on screen
  const line = element('div');
  line.append(element('span', 'muted', label), address);
  if (button) line.append(button);
  return line;
}

/*
 * The form fields for one link, and the block that holds them. Returns the
 * inputs, so the form can read them when it is saved.
 */
function editorFields(link, hasVideo, markChanged) {
  const title = textInput(link.title, 'The title');
  title.required = true;
  const author = textInput(link.author, hasVideo ? 'The channel' : 'Who wrote or made it');
  const type = element('select', 'input');
  for (const entry of LINK_TYPES) {
    const option = element('option', '', entry.label);
    option.value = entry.type;
    option.selected = entry.type === link.type;
    type.append(option);
  }
  const topics = textInput(link.topics.join(', '), 'caching, performance');
  const summary = element('textarea', 'input');
  summary.value = link.summary;
  summary.placeholder = 'Why it is worth someone’s time. A blank line starts a new paragraph.';
  const isPrivate = element('input');
  isPrivate.type = 'checkbox';
  isPrivate.checked = link.isPrivate;
  const privateLine = element('label', 'check');
  privateLine.append(isPrivate, element('span', '', 'Private: only I can see it'));
  for (const input of [title, author, type, topics, summary, isPrivate])
    input.addEventListener('input', markChanged);

  const details = element('div', 'editor-fields');
  details.append(
    field('Title', title),
    field(hasVideo ? 'Channel' : 'Author', author),
    field('Type', type),
    field('Topics', topics, 'Separate them with commas.'),
    field('What I like about it', summary),
    privateLine
  );
  return { title, author, type, topics, summary, isPrivate, details };
}

/* The video player (when there is a video), the snapshot (for a saved link that wants one) and the notes. */
function editorMedia(link, { videoId, facebook, isNew, takeSnapshot }, markChanged) {
  let player = null;
  const media = element('div', 'editor-media');
  if (videoId) {
    const screen = element('div', 'player');
    player = createVideoPlayer(screen, videoId, { title: link.title });
    media.append(screen);
  } else if (facebook) {
    const screen = element('div', 'player');
    createFacebookPlayer(screen, facebook, { title: link.title });
    media.append(screen);
  }
  if (!isNew && wantsSnapshot(link)) media.append(snapshotEditor(link, takeSnapshot));
  media.append(notesEditor(link, player, markChanged));
  return media;
}

/* Saves the form: a new link is added, an existing one is changed. */
async function saveLink(link, inputs, save, status) {
  const { title, author, type, topics, summary, isPrivate } = inputs;
  save.disabled = true;
  status.textContent = 'Saving…';
  const fields = {
    url: link.url,
    title: title.value,
    author: author.value,
    type: type.value,
    topics: topics.value.split(','),
    summary: summary.value,
    notes: link.notes,
    isPrivate: isPrivate.checked,
  };
  const reply = link.code
    ? await callServer('PUT', API + '/' + link.code, fields)
    : await callServer('POST', API, fields);
  save.disabled = false;
  if (!reply.ok) {
    status.textContent = reply.data.error || 'It could not be saved.';
    return;
  }
  hasUnsavedChanges = false;
  if (link.code) {
    // Stay exactly where we are, so a playing video is not interrupted.
    topics.value = reply.data.link.topics.join(', ');
    status.textContent = 'Saved.';
    return;
  }
  // A new link now has its code: show it under its own address, with its short link.
  history.replaceState(null, '', ADMIN_PAGE + '?edit=' + reply.data.link.code);
  showEditor(reply.data.link, 'Saved.', { takeSnapshot: true });
}

/* The button that deletes the link, after asking. */
function deleteButton(link, status) {
  const remove = element('button', 'chip danger', 'Delete');
  remove.type = 'button';
  remove.addEventListener('click', async () => {
    if (!confirm('Delete "' + link.title + '" and its notes? This cannot be undone.')) return;
    const reply = await callServer('DELETE', API + '/' + link.code);
    if (!reply.ok) {
      status.textContent = reply.data.error || 'It could not be deleted.';
      return;
    }
    hasUnsavedChanges = false;
    goTo(ADMIN_PAGE);
  });
  return remove;
}

function showEditor(link, message, { takeSnapshot = false } = {}) {
  const root = byId('admin-links');
  const isNew = !link.code;
  const videoId = videoIdOf(link);
  const facebook = facebookVideo(link.url);
  const hasVideo = Boolean(videoId || facebook);
  hasUnsavedChanges = isNew;

  const status = element('p', 'save-status muted', message || '');
  status.setAttribute('role', 'status');
  const markChanged = () => {
    hasUnsavedChanges = true;
    status.textContent = 'Not saved yet.';
  };

  const back = element('a', 'back mono', '<- All links');
  back.href = ADMIN_PAGE;
  back.addEventListener('click', (event) => {
    event.preventDefault();
    if (hasUnsavedChanges && !confirm('Leave without saving your changes?')) return;
    hasUnsavedChanges = false;
    goTo(ADMIN_PAGE);
  });

  // The address, as it will be saved, and what cleaning took out of it.
  const addresses = element('div', 'panel addresses');
  addresses.append(addressLine('Original', link.url.replace(/^https?:\/\/(www\.)?/, ''), link.url));
  const removed =
    link.removed && link.removed.length
      ? element('p', 'muted', 'Cleaned: removed ' + link.removed.join(', ') + '.')
      : null;

  const inputs = editorFields(link, hasVideo, markChanged);
  const media = editorMedia(link, { videoId, facebook, isNew, takeSnapshot }, markChanged);

  const save = element('button', 'btn', isNew ? 'Save link' : 'Save changes');
  save.type = 'submit';
  const actions = element('div', 'row editor-actions');
  actions.append(save, status);

  const form = element('form', 'editor' + (hasVideo ? ' with-video' : ''));
  // A video's player and notes come first, since that is where the time is spent. Otherwise the fields do.
  form.append(...(hasVideo ? [media, inputs.details] : [inputs.details, media]), actions);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    saveLink(link, inputs, save, status);
  });

  const head = element('div', 'view-head');
  head.append(
    element('p', 'mono eyebrow', isNew ? 'New link' : 'Edit link'),
    element('h1', '', isNew ? 'Add a link.' : 'Edit link.')
  );
  const parts = [back, head, addresses];
  if (removed) parts.push(removed);

  if (!isNew) {
    // Sharing and removing only make sense once the link exists.
    const shortAddress = location.origin + '/u/' + link.code;
    addresses.append(
      addressLine(
        'Short link',
        shortAddress.replace(/^https?:\/\//, ''),
        '/u/' + link.code,
        copyButton('Copy', shortAddress)
      )
    );
    actions.append(deleteButton(link, status));
  }
  parts.push(form);
  root.replaceChildren(...parts);
  if (isNew) setTimeout(() => (inputs.title.value ? inputs.summary : inputs.title).focus(), 0);
}

/* Shows the screen the address asks for. */
export async function showAdminLinks() {
  const query = new URLSearchParams(location.search);
  const code = query.get('edit');
  if (!code) {
    await showList();
    return;
  }
  const reply = await callServer('GET', '/api/links');
  const link = reply.ok ? reply.data.links.find((candidate) => candidate.code === code) : null;
  if (!link) {
    await showList();
    return;
  }
  showEditor(
    link,
    query.get('was') === 'saved' ? 'This address was already saved. Here it is.' : ''
  );
}
