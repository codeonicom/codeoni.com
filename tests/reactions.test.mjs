// Checks reading, adding, swapping and taking back reactions, and what is refused.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SITE_ADDRESS, PAGES } from '../Source/assets/scripts/site-pages.js';
import { reactionCountName } from '../Source/assets/scripts/reaction-kinds.js';
import { reactionsResponse, myReactions } from '../Source/worker/reactions.js';

const PERSON = 'Mozilla/5.0 (Windows NT 10.0) Firefox/140.0';
const POST = Object.keys(PAGES).find((address) => PAGES[address].posted);
const NOT_A_POST = Object.keys(PAGES).find((address) => !PAGES[address].posted);
const ALL_KINDS_AT_ZERO = { useful: 0, love: 0, fun: 0, think: 0, dislike: 0 };
const COOKIE_PATTERN =
  /^__Host-guest=([0-9a-f]{64}); Path=\/; Max-Age=34560000; HttpOnly; Secure; SameSite=Lax$/;

/*
 * A stand-in for the database that understands the requests reactions.js and
 * guests.js make. Everything fails until the tables are created, like a site
 * that has never stored anything.
 */
function fakeDatabase({ tablesExist = false } = {}) {
  const database = {
    tablesExist,
    accounts: new Map(),
    reactions: new Map(), // "account|post" -> kind
    counters: {},
    created: 0,
  };
  const requireTables = () => {
    if (!database.tablesExist) throw new Error('no such table');
  };
  const run = (sql, args) => {
    requireTables();
    if (sql.startsWith('UPDATE accounts SET last_seen')) {
      if (database.accounts.has(args[1])) database.accounts.get(args[1]).last_seen = args[0];
    } else if (sql.startsWith('UPDATE counters SET n = MAX')) {
      database.counters[args[0]] = Math.max((database.counters[args[0]] || 0) - 1, 0);
    } else if (sql.startsWith('DELETE FROM reactions WHERE account = ?')) {
      database.reactions.delete(args[0] + '|' + args[1]);
    } else if (sql.startsWith('INSERT INTO reactions')) {
      database.reactions.set(args[0] + '|' + args[1], args[2]);
    } else if (sql.startsWith('INSERT INTO counters')) {
      database.counters[args[0]] = (database.counters[args[0]] || 0) + 1;
    } else if (sql.startsWith('INSERT INTO accounts')) {
      database.accounts.set(args[0], { created: args[1], last_seen: args[2] });
    } else {
      throw new Error('the fake database does not know: ' + sql);
    }
  };
  const read = (sql, args) => {
    requireTables();
    if (sql.startsWith('SELECT kind FROM reactions')) {
      const kind = database.reactions.get(args[0] + '|' + args[1]);
      return kind ? [{ kind }] : [];
    }
    if (sql.startsWith('SELECT post, kind FROM reactions')) {
      return [...database.reactions]
        .filter(([key]) => key.startsWith(args[0] + '|'))
        .map(([key, kind]) => ({ post: key.split('|')[1], kind }));
    }
    if (sql.startsWith('SELECT id FROM accounts')) {
      return database.accounts.has(args[0]) ? [{ id: args[0] }] : [];
    }
    if (sql.startsWith('SELECT name, n FROM counters')) {
      return args
        .filter((name) => name in database.counters)
        .map((name) => ({ name, n: database.counters[name] }));
    }
    throw new Error('the fake database does not know: ' + sql);
  };
  const statement = (sql, args = []) => ({
    sql,
    args,
    bind: (...bound) => statement(sql, bound),
    first: async () => read(sql, args)[0] || null,
    all: async () => ({ results: read(sql, args) }),
    run: async () => run(sql, args),
  });
  database.prepare = (sql) => statement(sql);
  database.batch = async (statements) => {
    if (statements.every((one) => one.sql.startsWith('CREATE '))) {
      database.created++;
      database.tablesExist = true;
      return;
    }
    requireTables();
    for (const one of statements) await one.run();
  };
  return database;
}

function fakeContext() {
  const pending = [];
  return { pending, waitUntil: (promise) => pending.push(promise) };
}

async function react(
  DB,
  body,
  { cookie, origin = SITE_ADDRESS, userAgent = PERSON, method = 'POST', raw } = {}
) {
  const headers = { Origin: origin, 'User-Agent': userAgent };
  if (cookie) headers.Cookie = cookie;
  const url = new URL(SITE_ADDRESS + '/api/reactions');
  const request = new Request(url, {
    method,
    headers,
    body: method === 'POST' ? (raw ?? JSON.stringify(body)) : undefined,
  });
  const response = await reactionsResponse(request, url, { DB }, fakeContext());
  return { response, json: await response.json() };
}

const cookieFrom = (response) => response.headers.get('Set-Cookie').split(';')[0];

test('a first reaction makes a guest, saves the choice and answers with the totals and a cookie', async () => {
  const DB = fakeDatabase();
  const { response, json } = await react(DB, { post: POST, kind: 'love' });
  assert.equal(response.status, 200);
  assert.deepEqual(json, { totals: { ...ALL_KINDS_AT_ZERO, love: 1 }, mine: 'love' });
  assert.match(response.headers.get('Set-Cookie'), COOKIE_PATTERN);
  assert.equal(response.headers.get('Content-Type'), 'application/json');
  assert.equal(response.headers.get('Cache-Control'), 'no-store');
  assert.equal(response.headers.get('X-Frame-Options'), 'DENY');
  assert.equal(DB.created, 1);
  assert.equal(DB.accounts.size, 1);
});

test('a returning guest sends the cookie back, gets no new cookie and swaps their reaction', async () => {
  const DB = fakeDatabase();
  const first = await react(DB, { post: POST, kind: 'love' });
  const cookie = cookieFrom(first.response);

  const second = await react(DB, { post: POST, kind: 'fun' }, { cookie });
  assert.equal(second.response.status, 200);
  assert.equal(second.response.headers.get('Set-Cookie'), null);
  assert.deepEqual(second.json, { totals: { ...ALL_KINDS_AT_ZERO, fun: 1 }, mine: 'fun' });
  assert.equal(DB.accounts.size, 1);
});

test('choosing the same reaction again takes it back', async () => {
  const DB = fakeDatabase();
  const cookie = cookieFrom((await react(DB, { post: POST, kind: 'love' })).response);
  const again = await react(DB, { post: POST, kind: 'love' }, { cookie });
  assert.equal(again.response.status, 200);
  assert.deepEqual(again.json, { totals: ALL_KINDS_AT_ZERO, mine: null });
  assert.equal(DB.reactions.size, 0);
});

test('each guest has one reaction per post, and the totals add up across guests', async () => {
  const DB = fakeDatabase();
  await react(DB, { post: POST, kind: 'useful' });
  const second = await react(DB, { post: POST, kind: 'useful' });
  assert.deepEqual(second.json.totals, { ...ALL_KINDS_AT_ZERO, useful: 2 });
  assert.equal(DB.accounts.size, 2);
});

test('a guest cookie for an account that is gone is treated as a new guest', async () => {
  const DB = fakeDatabase({ tablesExist: true });
  const stale = '__Host-guest=' + 'a'.repeat(64);
  const { response, json } = await react(DB, { post: POST, kind: 'fun' }, { cookie: stale });
  assert.equal(response.status, 200);
  assert.equal(json.mine, 'fun');
  assert.match(response.headers.get('Set-Cookie'), COOKIE_PATTERN);
});

test('only POST is accepted', async () => {
  const { response, json } = await react(fakeDatabase(), null, { method: 'GET' });
  assert.equal(response.status, 405);
  assert.deepEqual(json, { error: 'Use POST.' });
});

test('a request from another site, or from a bot, is refused', async () => {
  const body = { post: POST, kind: 'love' };
  for (const options of [
    { origin: 'https://example.com' },
    { origin: 'http://localhost:4173' },
    { userAgent: 'Googlebot/2.1' },
  ]) {
    const { response, json } = await react(fakeDatabase(), body, options);
    assert.equal(response.status, 403);
    assert.deepEqual(json, { error: 'Reactions are sent from the site itself.' });
  }
});

test('anything that is not a blog post and a known reaction is refused', async () => {
  const unknown = { error: 'That is not a post and a reaction this site knows.' };
  const bad = [
    { post: NOT_A_POST, kind: 'love' },
    { post: '/blog/no-such-post', kind: 'love' },
    { post: POST, kind: 'applause' },
    { post: POST },
    { kind: 'love' },
  ];
  for (const body of bad) {
    const { response, json } = await react(fakeDatabase(), body);
    assert.equal(response.status, 400);
    assert.deepEqual(json, unknown);
  }
  const notJson = await react(fakeDatabase(), null, { raw: 'not json' });
  assert.equal(notJson.response.status, 400);
  assert.deepEqual(notJson.json, unknown);
});

test('a database that cannot be written gives 503 and no cookie', async () => {
  const DB = fakeDatabase();
  DB.batch = async () => {
    throw new Error('down');
  };
  DB.prepare = () => {
    throw new Error('down');
  };
  const { response, json } = await react(DB, { post: POST, kind: 'love' });
  assert.equal(response.status, 503);
  assert.deepEqual(json, { error: 'Reactions are not available right now.' });
  assert.equal(response.headers.get('Set-Cookie'), null);
});

test('myReactions lists the choices of the guest behind the cookie, by post', async () => {
  const DB = fakeDatabase();
  const cookie = cookieFrom((await react(DB, { post: POST, kind: 'think' })).response);
  const withCookie = new Request(SITE_ADDRESS + '/', { headers: { Cookie: cookie } });
  assert.deepEqual(await myReactions(withCookie, { DB }), { [POST]: 'think' });
  assert.equal(DB.counters[reactionCountName(POST, 'think')], 1);
});

test('myReactions is empty without a cookie, with a malformed cookie, and when the database is down', async () => {
  const DB = fakeDatabase({ tablesExist: true });
  assert.deepEqual(await myReactions(new Request(SITE_ADDRESS + '/'), { DB }), {});
  const malformed = new Request(SITE_ADDRESS + '/', { headers: { Cookie: '__Host-guest=short' } });
  assert.deepEqual(await myReactions(malformed, { DB }), {});
  const valid = new Request(SITE_ADDRESS + '/', {
    headers: { Cookie: '__Host-guest=' + 'b'.repeat(64) },
  });
  assert.deepEqual(await myReactions(valid, { DB: fakeDatabase() }), {});
});
