// The page for one saved link, at /u/<code>: what it is, why it is worth
// opening, and the notes. A video can be played on the page, and each timed
// note jumps to its moment.
//
// The link arrives with the page (see page-data.js). Everything is written
// with textContent, never as HTML, so nothing saved in a link can run as code.
import { byId } from './dom.js';
import { pageData, element } from './page-data.js';
import { facebookVideo, formatTime, snapshotAddress, typeLabel, youtubeAddressAt } from './link-kinds.js';
import { createFacebookPlayer, createVideoPlayer } from './video-player.js';

/* The video id in a cleaned YouTube address, or null. Links are saved as youtube.com/watch?v=<id>. */
export function videoIdOf(link) {
  const url = new URL(link.url);
  return url.hostname === 'www.youtube.com' && url.pathname === '/watch' ? url.searchParams.get('v') : null;
}

function dateText(seconds) {
  return new Date(seconds * 1000).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

/* A button that copies text and says so for a moment. */
export function copyButton(label, text) {
  const button = element('button', 'chip', label);
  button.type = 'button';
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied';
    } catch {
      button.textContent = text; // copying was refused: show it so it can be selected by hand
    }
    setTimeout(() => { button.textContent = label; }, 1800);
  });
  return button;
}

/* The player area: a "play here" panel that becomes the player when asked. Give it a YouTube id or a Facebook video's address. */
function videoArea(link, videoId, facebook) {
  const area = element('div', 'player');
  let player = null;

  function startPlayer(startAt) {
    if (facebook) createFacebookPlayer(area, facebook, { title: link.title, autoplay: true });
    else if (player) player.seekTo(startAt);
    else player = createVideoPlayer(area, videoId, { title: link.title, autoplay: true, startAt });
    area.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }

  const playHere = element('button', 'btn', '▶  Play it here');
  playHere.type = 'button';
  playHere.addEventListener('click', () => startPlayer(0));
  area.append(playHere, element('small', 'muted', 'The player comes from ' + (facebook ? 'Facebook' : 'YouTube') + ' and loads when you press play.'));
  return { area, startPlayer };
}

/* The picture of the saved page, which opens the page itself. */
export function snapshotFigure(link) {
  const picture = element('img');
  picture.src = snapshotAddress(link);
  picture.alt = 'How ' + link.site + ' looked when it was saved';
  picture.width = 1280;
  picture.height = 800;
  const open = element('a');
  open.href = link.url;
  open.rel = 'noopener';
  open.append(picture);
  const figure = element('figure', 'snapshot');
  figure.append(open, element('figcaption', 'muted', 'Snapshot taken ' + dateText(link.snapshot)));
  return figure;
}

function notesList(link, videoId, startPlayer) {
  // Without any times there is no column to line up, so the text sits close to its mark.
  const hasTimes = videoId && link.notes.some((note) => note.at !== null);
  const list = element('ol', hasTimes ? 'notes' : 'notes untimed');
  for (const note of link.notes) {
    const item = element('li');
    if (note.at !== null && videoId) {
      // A real link, so it can be opened in a new tab. A plain click plays it on this page.
      const time = element('a', 'time mono', formatTime(note.at));
      time.href = youtubeAddressAt(videoId, note.at);
      time.title = 'Play from ' + formatTime(note.at);
      time.addEventListener('click', (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey) return;
        event.preventDefault();
        startPlayer(note.at);
      });
      item.append(time);
    } else {
      item.append(element('span', 'time mono', '·'));
    }
    item.append(element('p', '', note.text));
    list.append(item);
  }
  return list;
}

export function showLinkPage() {
  const link = pageData.link;
  const page = byId('link-page');
  if (!link || page.dataset.code === link.code) return;
  page.dataset.code = link.code;

  const videoId = videoIdOf(link);
  const facebook = facebookVideo(link.url);
  const shortAddress = location.origin + '/u/' + link.code;

  const back = element('a', 'back mono', '<- Links');
  back.href = '/links';

  const facts = [link.author && 'By ' + link.author, 'Added ' + dateText(link.created)].filter(Boolean).join(' · ');
  const meta = element('p', 'meta mono', facts);
  if (link.isPrivate) meta.append(' ', element('span', 'tag', 'Private'));

  const open = element('a', 'btn', (videoId ? 'Watch on YouTube' : facebook ? 'Watch on Facebook' : 'Open on ' + link.site) + ' ->');
  open.href = link.url;
  open.rel = 'noopener';
  const actions = element('div', 'row');
  actions.append(open, copyButton('Copy short link', shortAddress));
  if (pageData.isOwner) {
    const edit = element('a', 'chip', 'Edit');
    edit.href = '/admin/links?edit=' + link.code;
    actions.append(edit);
  }

  const topics = element('div', 'row topics');
  for (const topic of link.topics) {
    const tag = element('a', 'tag', topic);
    tag.href = '/links?topic=' + encodeURIComponent(topic);
    topics.append(tag);
  }

  const parts = [back, element('p', 'mono eyebrow', typeLabel(link.type) + ' / ' + link.site), element('h1', '', link.title), meta, actions, topics];

  let startPlayer = () => {};
  if (videoId || facebook) {
    const video = videoArea(link, videoId, facebook);
    startPlayer = video.startPlayer;
    parts.push(video.area);
  } else if (link.snapshot) parts.push(snapshotFigure(link));
  if (link.summary) {
    const summary = element('div', 'summary');
    summary.append(element('h2', '', 'Why it is worth your time'));
    for (const paragraph of link.summary.split(/\n\s*\n/)) summary.append(element('p', '', paragraph.trim()));
    parts.push(summary);
  }
  if (link.notes.length) {
    const notes = element('div', 'summary');
    notes.append(element('h2', '', videoId ? 'Notes, by time' : 'Notes'), notesList(link, videoId, startPlayer));
    parts.push(notes);
  }

  page.replaceChildren(...parts);
}
