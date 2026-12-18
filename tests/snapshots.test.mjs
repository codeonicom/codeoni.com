// Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { wantsSnapshot } from '../Source/assets/scripts/link-kinds.js';
import { takeSnapshot } from '../Source/worker/snapshots.js';

test('articles and front pages get a picture; videos and deeper pages do not', () => {
  assert.equal(
    wantsSnapshot({ type: 'article', url: 'https://web.dev/articles/http-cache' }),
    true
  );
  assert.equal(wantsSnapshot({ type: 'tool', url: 'https://excalidraw.com/' }), true);
  assert.equal(wantsSnapshot({ type: 'repository', url: 'https://github.com/a/b' }), false);
  assert.equal(wantsSnapshot({ type: 'tool', url: 'https://example.com/?page=2' }), false);
  assert.equal(wantsSnapshot({ type: 'video', url: 'https://example.com/' }), false);
});

const link = { code: 'k3f9xa', url: 'https://example.com/' };

/* A stand-in for the browser and the database. */
function fakeEnv(reply) {
  const saved = [];
  const run = async () => {};
  return {
    saved,
    BROWSER: { quickAction: reply },
    DB: {
      prepare: () => ({
        bind: (...values) => {
          saved.push(values);
          return { run };
        },
      }),
    },
  };
}

test('keeps the picture it took', async () => {
  const env = fakeEnv(
    async () =>
      new Response(new Uint8Array([1, 2, 3]), { headers: { 'Content-Type': 'image/webp' } })
  );
  const taken = await takeSnapshot(env, link);
  assert.ok(taken > 0);
  assert.equal(env.saved.length, 1);
  assert.equal(env.saved[0][0], 'k3f9xa');
  assert.equal(env.saved[0][2], taken);
});

test('keeps nothing when no picture could be taken', async () => {
  const replies = [
    async () => {
      throw new Error('timed out');
    },
    async () =>
      new Response('{"errors":[]}', {
        status: 422,
        headers: { 'Content-Type': 'application/json' },
      }),
    async () => new Response('<p>no</p>', { headers: { 'Content-Type': 'text/html' } }),
    async () =>
      new Response(new Uint8Array(1500001), { headers: { 'Content-Type': 'image/webp' } }),
  ];
  for (const reply of replies) {
    const env = fakeEnv(reply);
    assert.equal(await takeSnapshot(env, link), null);
    assert.equal(env.saved.length, 0);
  }
  assert.equal(await takeSnapshot({}, link), null);
});
