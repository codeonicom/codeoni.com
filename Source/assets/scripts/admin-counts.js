// The owner's page for the clean start, at /admin/counts: it shows every total,
// then archives them and sets them back to zero. Only loaded when that page is
// shown; the server refuses everyone else (see worker/archive-api.js).
//
// It takes two steps on purpose: typing a word, then pressing the button. It
// can be done once. After that the page shows the archive.
import { byId } from './dom.js';
import { element } from './page-data.js';
import { drawNumbers, momentText } from './launch-numbers.js';

const API = '/api/admin/counts';
const CONFIRM_WORD = 'RESET';

/* Calls the server and returns { ok, data }. Never throws. */
async function callServer(method, body) {
  try {
    const response = await fetch(API, { method, body: body ? JSON.stringify(body) : undefined });
    return { ok: response.ok, data: await response.json() };
  } catch {
    return {
      ok: false,
      data: { error: 'The server could not be reached. Reload this page to see where things are.' },
    };
  }
}

function listOf(lines) {
  const list = element('ul');
  list.append(...lines.map((line) => element('li', '', line)));
  return list;
}

/* What will happen, in words. */
function explanation() {
  const parts = element('div', 'reset-facts');
  parts.append(
    element('h2', 'group-title', 'Goes to zero'),
    listOf([
      'Visits by people and by bots, the line in the footer',
      'Views of every post',
      'Plays of every game here',
      'The totals of the tools: Links, Dink and Bingo',
    ]),
    element('h2', 'group-title', 'Stays'),
    listOf([
      'Saved links, their notes and their pictures',
      'Guest accounts',
      'Reactions to posts, unless you tick the box below',
    ])
  );
  return parts;
}

/* The word, the tick box and the button. */
function resetForm(status) {
  const reactions = element('input');
  reactions.type = 'checkbox';
  const reactionsLine = element('label', 'check');
  reactionsLine.append(
    reactions,
    element('span', '', 'Also reset the reactions, and forget who chose which')
  );

  const word = element('input', 'input');
  word.type = 'text';
  word.autocomplete = 'off';
  const wordLine = element('label', 'field');
  wordLine.append(element('span', '', 'Type ' + CONFIRM_WORD + ' to confirm'), word);

  const press = element('button', 'btn', 'Archive and reset');
  press.type = 'submit';
  press.disabled = true;
  word.addEventListener('input', () => {
    press.disabled = word.value.trim() !== CONFIRM_WORD;
  });

  const form = element('form', 'editor');
  form.append(reactionsLine, wordLine, press, status);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (press.disabled) return;
    press.disabled = true;
    status.textContent = 'Archiving and resetting…';
    const reply = await callServer('POST', {
      confirm: CONFIRM_WORD,
      withReactions: reactions.checked,
    });
    if (reply.data.archive) showAdminCounts(reply.ok ? 'Done.' : reply.data.error);
    else status.textContent = reply.data.error;
  });
  return form;
}

/* Before: the totals that would be archived, what happens to them, and the form. */
function beforeParts({ now, canReset }, status) {
  const parts = [
    element('p', 'muted', 'These totals will be archived for good. Looking changes nothing.'),
    ...drawNumbers(now),
    explanation(),
  ];
  if (canReset) parts.push(resetForm(status));
  else parts.push(element('p', '', 'Nothing has been counted yet, so there is nothing to reset.'));
  return parts;
}

/* After: the totals since, and the archive. */
function afterParts({ archive, now }, status) {
  return [
    status,
    element('h2', 'group-title', 'Since then'),
    ...drawNumbers(now),
    element('h2', 'group-title', 'Archived on ' + momentText(archive.taken)),
    element(
      'p',
      'muted',
      archive.reactionsReset ? 'Reactions were reset too.' : 'Reactions were kept as they were.'
    ),
    ...drawNumbers(archive),
  ];
}

export async function showAdminCounts(message = '') {
  const page = byId('admin-counts');
  const back = element('a', 'back mono', '<- Manage links');
  back.href = '/admin/links';
  const head = element('div', 'view-head');
  head.append(
    element('p', 'mono eyebrow', 'Owner only'),
    element('h1', '', 'Start the counts again.')
  );
  const status = element('p', 'save-status', message);
  status.setAttribute('role', 'status');

  const { ok, data } = await callServer('GET');
  let parts = [element('p', '', data.error)];
  if (ok) parts = data.archive ? afterParts(data, status) : beforeParts(data, status);
  page.replaceChildren(back, head, ...parts);
}
