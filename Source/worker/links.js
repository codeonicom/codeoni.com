// Saved links: reading and writing them in the database.
//
// Each link has a short code, used in its address (/u/k3f9xa). The topics and
// the notes are stored as JSON text in their columns.
//
// A link looks like this once read:
//
//   { code, url, title, site, author, type, topics: ['caching'],
//     summary, notes: [{ at: 754, text: '...' }], isPrivate, created, updated,
//     snapshot: when its picture was taken, or null }
//
// "at" is a time in a video, in seconds, or null for a note without a time.
import { LINK_TYPES } from '../assets/scripts/link-kinds.js';
import { secondsNow, withTables } from './database.js';
import { siteOf } from './clean-address.js';

// Letters and digits that are hard to confuse when read aloud or copied by hand.
const CODE_CHARACTERS = 'abcdefghjkmnpqrstuvwxyz23456789';
const CODE_LENGTH = 6;
const COLUMNS =
  'code, url, title, site, author, type, topics, summary, notes, private, created, updated';
const READ_LINKS =
  'SELECT ' +
  COLUMNS +
  ', (SELECT taken FROM link_snapshots WHERE link_snapshots.code = links.code) AS snapshot FROM links';

function newCode() {
  const randomBytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
  return Array.from(randomBytes, (byte) => CODE_CHARACTERS[byte % CODE_CHARACTERS.length]).join('');
}

export function isCode(text) {
  return new RegExp('^[' + CODE_CHARACTERS + ']{' + CODE_LENGTH + '}$').test(text);
}

function fromRow(row) {
  return {
    code: row.code,
    url: row.url,
    title: row.title,
    site: row.site,
    author: row.author,
    type: row.type,
    topics: JSON.parse(row.topics),
    summary: row.summary,
    notes: JSON.parse(row.notes),
    isPrivate: Boolean(row.private),
    created: row.created,
    updated: row.updated,
    snapshot: row.snapshot,
  };
}

const shortText = (value, longest) =>
  String(value ?? '')
    .trim()
    .slice(0, longest);

/* "Web Performance " -> "web-performance". */
function tidyTopic(value) {
  return shortText(value, 40)
    .toLowerCase()
    .replace(/[^a-z0-9+#.]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/*
 * Takes what the admin page sent and returns only the fields a link may have,
 * each cut to a sensible size. Nothing the page sends is trusted as it is.
 */
export function tidyLinkFields(input) {
  const topics = Array.isArray(input.topics) ? input.topics.map(tidyTopic).filter(Boolean) : [];
  const notes = Array.isArray(input.notes) ? input.notes : [];
  const type = LINK_TYPES.some((entry) => entry.type === input.type) ? input.type : 'article';
  return {
    title: shortText(input.title, 200),
    author: shortText(input.author, 120),
    type,
    topics: [...new Set(topics)].slice(0, 12),
    summary: String(input.summary ?? '')
      .trim()
      .slice(0, 5000),
    notes: notes
      .slice(0, 200)
      .map((note) => ({
        at: Number.isFinite(note.at) && note.at >= 0 ? Math.floor(note.at) : null,
        text: shortText(note.text, 1000),
      }))
      .filter((note) => note.text)
      .sort((first, second) => (first.at ?? Infinity) - (second.at ?? Infinity)),
    isPrivate: Boolean(input.isPrivate),
  };
}

/* Every link, newest first. Private ones only when asked for. */
export async function listLinks(env, { includePrivate }) {
  const where = includePrivate ? '' : ' WHERE private = 0';
  const { results } = await withTables(env, () =>
    env.DB.prepare(READ_LINKS + where + ' ORDER BY created DESC').all()
  );
  return results.map(fromRow);
}

export async function linkByCode(env, code) {
  const row = await withTables(env, () =>
    env.DB.prepare(READ_LINKS + ' WHERE code = ?')
      .bind(code)
      .first()
  );
  return row ? fromRow(row) : null;
}

export async function linkByUrl(env, url) {
  const row = await withTables(env, () =>
    env.DB.prepare(READ_LINKS + ' WHERE url = ?')
      .bind(url)
      .first()
  );
  return row ? fromRow(row) : null;
}

/* Saves a new link under a fresh code and returns it. The address must already be cleaned. */
export async function createLink(env, url, fields) {
  const now = secondsNow();
  const code = newCode();
  await withTables(env, () =>
    env.DB.prepare(
      'INSERT INTO links (' + COLUMNS + ') VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(
        code,
        url,
        fields.title,
        siteOf(url),
        fields.author,
        fields.type,
        JSON.stringify(fields.topics),
        fields.summary,
        JSON.stringify(fields.notes),
        fields.isPrivate ? 1 : 0,
        now,
        now
      )
      .run()
  );
  return linkByCode(env, code);
}

export async function updateLink(env, code, fields) {
  await env.DB.prepare(
    'UPDATE links SET title = ?, author = ?, type = ?, topics = ?, summary = ?, notes = ?, private = ?, updated = ? WHERE code = ?'
  )
    .bind(
      fields.title,
      fields.author,
      fields.type,
      JSON.stringify(fields.topics),
      fields.summary,
      JSON.stringify(fields.notes),
      fields.isPrivate ? 1 : 0,
      secondsNow(),
      code
    )
    .run();
  return linkByCode(env, code);
}

export async function deleteLink(env, code) {
  await withTables(env, () =>
    env.DB.batch([
      env.DB.prepare('DELETE FROM link_snapshots WHERE code = ?').bind(code),
      env.DB.prepare('DELETE FROM links WHERE code = ?').bind(code),
    ])
  );
}
