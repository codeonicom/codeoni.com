// Checks how page loads are told apart, counted and totalled.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SITE_ADDRESS } from '../Source/assets/scripts/site-pages.js';
import {
  visitorKind,
  countVisit,
  visitTotals,
  visitTotalsText,
} from '../Source/worker/visit-counter.js';

const PERSON = 'Mozilla/5.0 (Windows NT 10.0) Firefox/140.0';

/*
 * A stand-in for the database. The "visits" table is missing until exec creates
 * it, like a site that has never counted before. A save finishes at once and is
 * recorded in "saved"; the test context collects the promises that the real
 * code would leave running in the background.
 */
function fakeDatabase({ tableExists = false, totals = {} } = {}) {
  const database = {
    totals,
    tableExists,
    executed: [],
    saved: [],
    prepare(sql) {
      return {
        all: async () => {
          if (!database.tableExists) throw new Error('no such table: visits');
          return { results: Object.entries(database.totals).map(([kind, n]) => ({ kind, n })) };
        },
        bind: (kind) => ({
          run: async () => {
            if (!database.tableExists) throw new Error('no such table: visits');
            database.saved.push({ sql, kind });
            database.totals[kind] = (database.totals[kind] || 0) + 1;
          },
        }),
      };
    },
    exec: async (sql) => {
      database.executed.push(sql);
      database.tableExists = true;
    },
  };
  return database;
}

function fakeContext() {
  const pending = [];
  return { pending, waitUntil: (promise) => pending.push(promise) };
}

const visit = (userAgent = PERSON, { address = SITE_ADDRESS + '/', method = 'GET' } = {}) => {
  const headers = userAgent === null ? {} : { 'User-Agent': userAgent };
  return { request: new Request(address, { method, headers }), url: new URL(address) };
};

test('a visitor naming a browser is a person, and robots, tools and nameless visitors are bots', () => {
  assert.equal(visitorKind(visit(PERSON).request), 'human');
  assert.equal(visitorKind(visit('Googlebot/2.1').request), 'bot');
  assert.equal(visitorKind(visit('curl/8.4.0').request), 'bot');
  assert.equal(visitorKind(visit('python-requests/2.31').request), 'bot');
  assert.equal(visitorKind(visit(null).request), 'bot');
});

test('the first visit ever creates the visits table and counts itself', async () => {
  const DB = fakeDatabase();
  const ctx = fakeContext();
  const { request, url } = visit();
  countVisit(request, url, { DB }, ctx);
  await Promise.all(ctx.pending);
  assert.deepEqual(DB.executed, [
    'CREATE TABLE IF NOT EXISTS visits (kind TEXT PRIMARY KEY, n INTEGER NOT NULL)',
  ]);
  assert.deepEqual(DB.totals, { human: 1 });
});

test('later visits are added to the totals already there, in the background', async () => {
  const DB = fakeDatabase({ tableExists: true, totals: { human: 12, bot: 3 } });
  const ctx = fakeContext();
  const person = visit();
  countVisit(person.request, person.url, { DB }, ctx);
  const robot = visit('Googlebot/2.1');
  countVisit(robot.request, robot.url, { DB }, ctx);
  assert.equal(ctx.pending.length, 2);
  await Promise.all(ctx.pending);
  assert.deepEqual(DB.executed, []);
  assert.deepEqual(
    DB.saved.map((save) => save.kind),
    ['human', 'bot']
  );
  assert.deepEqual(await visitTotals({ DB }), { human: 13, bot: 4 });
});

test('a preview, a local copy or a request that is not a GET is not counted', async () => {
  const DB = fakeDatabase({ tableExists: true, totals: { human: 5 } });
  const ctx = fakeContext();
  for (const other of [
    visit(PERSON, { address: 'http://localhost:4173/' }),
    visit(PERSON, { address: SITE_ADDRESS + '/', method: 'POST' }),
  ]) {
    countVisit(other.request, other.url, { DB }, ctx);
  }
  assert.equal(ctx.pending.length, 0);
  assert.deepEqual(await visitTotals({ DB }), { human: 5, bot: 0 });
});

test('the totals of a site that has never counted are zero, and reading them creates the table', async () => {
  const DB = fakeDatabase();
  assert.deepEqual(await visitTotals({ DB }), { human: 0, bot: 0 });
  assert.equal(DB.tableExists, true);
});

test('a database that cannot be reached loses the count and gives no totals, rather than an error', async () => {
  const down = async () => Promise.reject(new Error('down'));
  const DB = {
    prepare: () => ({ all: down, bind: () => ({ run: down }) }),
    exec: down,
  };
  const ctx = fakeContext();
  const { request, url } = visit();
  countVisit(request, url, { DB }, ctx);
  await Promise.all(ctx.pending); // does not reject
  assert.equal(await visitTotals({ DB }), null);
});

test('the footer text counts visits and bots, with the singular for one', () => {
  assert.equal(visitTotalsText({ human: 1204, bot: 87 }), '1,204 visits · 87 bots');
  assert.equal(visitTotalsText({ human: 1, bot: 1 }), '1 visit · 1 bot');
  assert.equal(visitTotalsText({ human: 0, bot: 0 }), '0 visits · 0 bots');
});
