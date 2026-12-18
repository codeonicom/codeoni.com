// What the site counts, and who may add to each total. Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SITE_ADDRESS,
  OUTSIDE_TOOLS,
  countNames,
  addressThatCounts,
} from '../Source/assets/scripts/site-pages.js';
import { countsResponse } from '../Source/worker/counters.js';
import { CREATE_COUNTERS_TABLE } from '../Source/worker/database.js';

/* A stand-in for the database: remembers the totals and understands the two requests counters.js makes. */
function fakeDatabase() {
  const totals = {};
  return {
    totals,
    prepare() {
      return {
        all: async () => ({ results: Object.entries(totals).map(([name, n]) => ({ name, n })) }),
        bind: (name) => ({ first: async () => ({ n: (totals[name] = (totals[name] || 0) + 1) }) }),
      };
    },
    exec: async () => {},
  };
}

async function count(name, cameFrom) {
  const DB = fakeDatabase();
  const url = new URL(SITE_ADDRESS + '/api/counts');
  const request = new Request(url, {
    method: 'POST',
    headers: { Origin: cameFrom, 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Firefox/140.0' },
    body: JSON.stringify({ name }),
  });
  const response = await countsResponse(request, url, { DB });
  return { status: response.status, total: DB.totals[name] || 0 };
}

test('counts a visit to each tool on this site and what each outside tool reports', () => {
  const names = countNames();
  assert.ok(names.includes('tool:links:visits'));
  assert.ok(names.includes('tool:dink:visits'));
  assert.ok(names.includes('tool:dink:games'));
  assert.ok(names.includes('tool:bingo:visits'));
  assert.ok(names.includes('tool:bingo:games'));
  assert.ok(names.includes('game:reversi'));
});

test('an outside tool is counted from its own address, everything else from this site', () => {
  assert.equal(addressThatCounts('tool:dink:games', SITE_ADDRESS), OUTSIDE_TOOLS.dink.from);
  assert.equal(addressThatCounts('tool:links:visits', SITE_ADDRESS), SITE_ADDRESS);
  assert.equal(addressThatCounts('game:reversi', SITE_ADDRESS), SITE_ADDRESS);
});

test('Dink adds to its own totals', async () => {
  assert.deepEqual(await count('tool:dink:games', OUTSIDE_TOOLS.dink.from), {
    status: 200,
    total: 1,
  });
});

test('Dink cannot add to the totals of this site', async () => {
  assert.deepEqual(await count('game:reversi', OUTSIDE_TOOLS.dink.from), { status: 200, total: 0 });
  assert.deepEqual(await count('tool:links:visits', OUTSIDE_TOOLS.dink.from), {
    status: 200,
    total: 0,
  });
});

test('this site and other sites cannot add to the totals of Dink', async () => {
  assert.deepEqual(await count('tool:dink:games', SITE_ADDRESS), { status: 200, total: 0 });
  assert.deepEqual(await count('tool:dink:games', 'https://example.com'), {
    status: 200,
    total: 0,
  });
});

test('this site adds to its own totals', async () => {
  assert.deepEqual(await count('tool:links:visits', SITE_ADDRESS), { status: 200, total: 1 });
});

test('a name that is not counted is refused', async () => {
  assert.equal((await count('tool:dink:money', OUTSIDE_TOOLS.dink.from)).status, 400);
});

/* A stand-in for a database with no tables: every request fails until the counters table is created. */
function emptyDatabase({ canCreate = true } = {}) {
  const totals = {};
  let hasTable = false;
  const needTable = () => {
    if (!hasTable) throw new Error('D1_ERROR: no such table: counters');
  };
  return {
    totals,
    prepare() {
      return {
        all: async () => {
          needTable();
          return { results: Object.entries(totals).map(([name, n]) => ({ name, n })) };
        },
        bind: (name) => ({
          first: async () => {
            needTable();
            return { n: (totals[name] = (totals[name] || 0) + 1) };
          },
        }),
      };
    },
    exec: async (statement) => {
      if (!canCreate) throw new Error('D1_ERROR: the database is down');
      if (statement === CREATE_COUNTERS_TABLE) hasTable = true;
    },
  };
}

async function countOn(DB, name) {
  const url = new URL(SITE_ADDRESS + '/api/counts');
  const request = new Request(url, {
    method: 'POST',
    headers: { Origin: SITE_ADDRESS, 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0) Firefox/140.0' },
    body: JSON.stringify({ name }),
  });
  return countsResponse(request, url, { DB });
}

test('the first count on a database with no tables creates the table and is recorded', async () => {
  const DB = emptyDatabase();
  const response = await countOn(DB, 'tool:links:visits');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { n: 1 });
  assert.equal(DB.totals['tool:links:visits'], 1);
});

test('a database that fails for another reason still answers 503', async () => {
  const response = await countOn(emptyDatabase({ canCreate: false }), 'tool:links:visits');
  assert.equal(response.status, 503);
});
