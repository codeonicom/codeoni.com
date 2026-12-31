// The clean start: keeping the totals from before the launch and setting the
// running ones back to zero, and who may do it. Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { SITE_ADDRESS, PAGES } from '../Source/assets/scripts/site-pages.js';
import { reactionCountName } from '../Source/assets/scripts/reaction-kinds.js';
import { createTables } from '../Source/worker/database.js';
import { startAgain } from '../Source/worker/archive.js';
import { countVisit, visitTotals } from '../Source/worker/visit-counter.js';
import worker from '../Source/worker.js';
import { useFakeDocument } from './fake-dom.mjs';

useFakeDocument();
const { introText, numberTables } = await import('../Source/assets/scripts/launch-numbers.js');

const LOCAL = 'http://localhost:4173';
const PERSON = 'Mozilla/5.0 (Windows NT 10.0) Firefox/140.0';
const POST = '/blog/hello-i-am-pasan';
const LOVED = reactionCountName(POST, 'love');
const COUNTS = { 'game:reversi': 12, ['post:' + POST]: 40, 'tool:dink:games': 7, [LOVED]: 2 };
const VISITS = { human: 204, bot: 46 };
const ZEROED = { 'game:reversi': 0, ['post:' + POST]: 0, 'tool:dink:games': 0 };

/*
 * A stand-in for D1 around a real SQLite database in memory, so the statements
 * run as written and a batch that fails is undone as a whole. "changes" counts
 * the statements that were not reads.
 */
function sqliteDatabase() {
  const sqlite = new DatabaseSync(':memory:');
  const statement = (sql, args = []) => {
    const run = () => {
      if (!sql.startsWith('SELECT')) database.changes++;
      return sqlite.prepare(sql).all(...args);
    };
    return {
      run,
      bind: (...bound) => statement(sql, bound),
      all: async () => ({ results: run() }),
      first: async () => run()[0] || null,
    };
  };
  const database = {
    sqlite,
    changes: 0,
    prepare: (sql) => statement(sql),
    exec: async (sql) => sqlite.exec(sql),
    batch: async (statements) => {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map((one) => ({ results: one.run() }));
        sqlite.exec('COMMIT');
        return results;
      } catch (problem) {
        sqlite.exec('ROLLBACK');
        throw problem;
      }
    },
  };
  return database;
}

/* A site that has been counting for a while, with a guest who left a reaction and a saved link. */
async function busySite() {
  const DB = sqliteDatabase();
  await createTables({ DB });
  const add = (sql, ...values) => DB.sqlite.prepare(sql).run(...values);
  for (const [name, n] of Object.entries(COUNTS))
    add('INSERT INTO counters (name, n) VALUES (?, ?)', name, n);
  for (const [kind, n] of Object.entries(VISITS))
    add('INSERT INTO visits (kind, n) VALUES (?, ?)', kind, n);
  add("INSERT INTO accounts (id, created, last_seen) VALUES ('guest-1', 1, 1)");
  add(
    "INSERT INTO reactions (account, post, kind, created) VALUES ('guest-1', ?, 'love', 1)",
    POST
  );
  add(
    "INSERT INTO links (code, url, title, site, type, created, updated) VALUES ('k3f9xa', 'https://example.com/', 'A link', 'example.com', 'article', 1, 1)"
  );
  DB.changes = 0;
  return DB;
}

/* Everything in the database, to compare before and after. */
function everythingIn(DB) {
  const tables = DB.sqlite
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name")
    .all();
  return tables.map(({ name }) => [name, DB.sqlite.prepare('SELECT * FROM ' + name).all()]);
}
const rowsIn = (DB, table) => DB.sqlite.prepare('SELECT * FROM ' + table).all().length;
const countersIn = (DB) =>
  Object.fromEntries(
    DB.sqlite
      .prepare('SELECT name, n FROM counters')
      .all()
      .map(({ name, n }) => [name, n])
  );

/* Sends a request to the whole server. The owner is at localhost with the local switch on. */
async function ask(DB, path, { site = LOCAL, env = { ADMIN_LOCAL: 'yes' }, body, ...init } = {}) {
  const request = new Request(site + path, {
    headers: { Origin: site, 'User-Agent': PERSON },
    body: body === undefined ? undefined : JSON.stringify(body),
    ...init,
  });
  const response = await worker.fetch(request, { DB, ...env }, { waitUntil: () => {} });
  const isJson = response.headers.get('Content-Type') === 'application/json';
  return { response, status: response.status, json: isJson ? await response.json() : null };
}
const press = (DB, options = {}) =>
  ask(DB, '/api/admin/counts', { method: 'POST', body: { confirm: 'RESET' }, ...options });

test('without Access nobody sees the page, the preview or the reset, and nothing changes', async () => {
  const DB = await busySite();
  const before = everythingIn(DB);
  const closed = [
    { site: SITE_ADDRESS, env: {} },
    { site: SITE_ADDRESS, env: { ADMIN_LOCAL: 'yes' } }, // the local switch does nothing on the live site
    { site: SITE_ADDRESS, env: { ACCESS_TEAM_DOMAIN: 'team.example', ACCESS_AUD: 'tag' } }, // no pass
    { site: LOCAL, env: {} },
  ];
  for (const options of closed) {
    assert.equal((await ask(DB, '/admin/counts', { ...options, method: 'POST' })).status, 404);
    assert.equal((await ask(DB, '/admin/counts', options)).status, 404);
    assert.equal((await ask(DB, '/api/admin/counts', options)).status, 404);
    const pressed = await press(DB, options);
    assert.equal(pressed.status, 404);
    assert.deepEqual(pressed.json, { error: 'Not found.' });
  }
  // The visits to "/admin/counts" itself are not counted either: it answers "not found".
  assert.deepEqual(everythingIn(DB), before);
});

test('looking shows what would be archived and changes nothing', async () => {
  const DB = await busySite();
  const before = everythingIn(DB);
  const { status, json } = await ask(DB, '/api/admin/counts?confirm=RESET');
  assert.equal(status, 200);
  assert.deepEqual(json, {
    archive: null,
    now: { visits: VISITS, counts: COUNTS },
    canReset: true,
  });
  await ask(DB, '/api/archive?confirm=RESET');
  assert.equal(DB.changes, 0);
  assert.deepEqual(everythingIn(DB), before);
});

test('looking at a database with no tables does not create them', async () => {
  const DB = sqliteDatabase();
  const { json } = await ask(DB, '/api/admin/counts');
  assert.deepEqual(json, {
    archive: null,
    now: { visits: { human: 0, bot: 0 }, counts: {} },
    canReset: false,
  });
  assert.deepEqual(everythingIn(DB), []);
});

test('a reset needs the word, and must come from the site itself', async () => {
  const DB = await busySite();
  const before = everythingIn(DB);
  for (const body of [{}, null, { confirm: 'reset' }, { confirm: true }, 'RESET'])
    assert.equal((await press(DB, { body })).status, 400);
  const elsewhere = { Origin: 'https://example.com', 'User-Agent': PERSON };
  assert.equal((await press(DB, { headers: elsewhere })).status, 403);
  assert.equal((await press(DB, { headers: { 'User-Agent': PERSON } })).status, 403);
  assert.equal((await press(DB, { method: 'PUT' })).status, 405);
  assert.deepEqual(everythingIn(DB), before);
});

test('keeps every total, then sets the running ones to zero', async () => {
  const DB = await busySite();
  const { status, json } = await press(DB);
  assert.equal(status, 200);
  assert.ok(Math.abs(json.archive.taken - Date.now() / 1000) < 60);
  assert.equal(json.archive.reactionsReset, false);
  assert.deepEqual(json.archive.visits, VISITS);
  assert.deepEqual(json.archive.counts, COUNTS);

  assert.deepEqual(await visitTotals({ DB }), { human: 0, bot: 0 });
  // Reactions, accounts and links belong to people, so they stay.
  assert.deepEqual(countersIn(DB), { ...ZEROED, [LOVED]: 2 });
  for (const table of ['reactions', 'accounts', 'links']) assert.equal(rowsIn(DB, table), 1, table);
});

test('resets the reactions too when asked, with the choices behind them', async () => {
  const DB = await busySite();
  const { json } = await press(DB, { body: { confirm: 'RESET', withReactions: true } });
  assert.equal(json.archive.reactionsReset, true);
  assert.deepEqual(json.archive.counts, COUNTS);
  assert.deepEqual(countersIn(DB), { ...ZEROED, [LOVED]: 0 });
  assert.equal(rowsIn(DB, 'reactions'), 0);
  assert.equal(rowsIn(DB, 'accounts'), 1);
});

test('a second reset is refused: the first archive and the new counts stay as they are', async () => {
  const DB = await busySite();
  const first = await press(DB);
  DB.sqlite.exec("UPDATE visits SET n = 3 WHERE kind = 'human'");
  const before = everythingIn(DB);
  const second = await press(DB, { body: { confirm: 'RESET', withReactions: true } });
  assert.equal(second.status, 409);
  assert.match(second.json.error, /already archived/);
  assert.deepEqual(second.json.archive, first.json.archive);
  assert.deepEqual(everythingIn(DB), before);
});

test('two presses at the same moment make one archive, and it holds the real totals', async () => {
  const DB = await busySite();
  const env = { DB };
  const results = await Promise.all([startAgain(env), startAgain(env)]);
  assert.equal(results.filter((result) => result.refused === 'already done').length, 1);
  for (const { archive } of results) assert.deepEqual(archive.visits, VISITS);
  assert.equal(rowsIn(DB, 'count_archives'), 1);
});

test('when a step fails nothing is archived and nothing is reset', async () => {
  const DB = await busySite();
  const before = everythingIn(DB);
  const { prepare } = DB;
  DB.prepare = (sql) =>
    prepare(sql.startsWith('UPDATE counters') ? 'UPDATE no_such SET n = 0' : sql);
  assert.equal((await press(DB)).status, 503);
  assert.deepEqual(everythingIn(DB), before);
});

test('there is nothing to archive on a site that has counted nothing', async () => {
  const DB = sqliteDatabase();
  assert.equal((await press(DB)).status, 409);
  await createTables({ DB });
  DB.sqlite.exec("INSERT INTO visits VALUES ('human', 0)");
  assert.equal((await press(DB)).status, 409);
  assert.equal(rowsIn(DB, 'count_archives'), 0);
});

test('counting carries on from zero afterwards', async () => {
  const DB = await busySite();
  await press(DB);
  const count = (name) =>
    ask(DB, '/api/counts', { site: SITE_ADDRESS, method: 'POST', body: { name } });
  assert.deepEqual((await count('post:' + POST)).json, { n: 1 });
  assert.deepEqual((await count('post:' + POST)).json, { n: 2 });
  assert.deepEqual((await count('game:four')).json, { n: 1 });

  const pending = [];
  const url = new URL(SITE_ADDRESS + '/');
  const visit = new Request(url, { headers: { 'User-Agent': PERSON } });
  countVisit(visit, url, { DB }, { waitUntil: (promise) => pending.push(promise) });
  await Promise.all(pending);
  assert.equal((await ask(DB, '/api/state')).json.visits, '1 visit · 0 bots');
  // The archive does not move with them.
  assert.deepEqual((await ask(DB, '/api/archive')).json.visits, VISITS);
});

test('anyone may read the numbers: the totals so far, and after the reset the archive', async () => {
  const DB = await busySite();
  const options = { site: SITE_ADDRESS, env: {} };
  const before = await ask(DB, '/api/archive', options);
  assert.deepEqual(before.json, {
    taken: null,
    reactionsReset: false,
    visits: VISITS,
    counts: COUNTS,
  });
  assert.equal(before.response.headers.get('Cache-Control'), 'no-store');

  const { json } = await press(DB);
  const after = await ask(DB, '/api/archive', options);
  assert.deepEqual(after.json, json.archive);
  assert.equal(after.response.headers.get('Cache-Control'), 'public, max-age=3600');
  assert.equal((await ask(DB, '/api/archive', { ...options, method: 'POST' })).status, 405);
});

test('a database that cannot be reached gives 503', async () => {
  const DB = {
    prepare() {
      throw new Error('down');
    },
  };
  assert.equal((await ask(DB, '/api/archive')).status, 503);
  assert.equal((await ask(DB, '/api/admin/counts')).status, 503);
  assert.equal((await press(DB)).status, 503);
});

test('the tables name posts, games and tools, largest first, and leave out what is zero', () => {
  const counts = {
    ...COUNTS,
    'post:/blog/how-the-visit-counter-works': 55,
    'post:/blog/a-post-taken-down': 1,
    'game:four': 0,
    [reactionCountName('/blog/how-the-visit-counter-works', 'love')]: 3,
  };
  const tables = numberTables({ visits: VISITS, counts });
  assert.deepEqual(
    tables.map(({ what, rows }) => [what, rows]),
    [
      [
        'Page loads',
        [
          ['By people', 204],
          ['By bots', 46],
        ],
      ],
      [
        'Post',
        [
          [PAGES['/blog/how-the-visit-counter-works'].title, 55],
          [PAGES[POST].title, 40],
          ['/blog/a-post-taken-down', 1],
        ],
      ],
      ['Game', [['Reversi', 12]]],
      ['Tool', [['Dink, games played', 7]]],
      ['Reaction', [['Love it', 5]]],
    ]
  );
});

test('the line above the tables says whether the numbers are final', () => {
  assert.equal(
    introText({ taken: null, visits: { human: 1, bot: 1204 } }),
    'So far: 1 visit by people and 1,204 by bots. The counts have not been reset yet, so these still move.'
  );
  assert.equal(
    introText({ taken: Date.parse('2026-12-31T21:04:00Z') / 1000, visits: VISITS }),
    'The final count, taken on 31 December 2026 at 21:04 UTC: 204 visits by people and 46 by bots.'
  );
});
