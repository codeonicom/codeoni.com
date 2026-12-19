// Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';

// These files read the page when they load, so give them an empty one.
globalThis.document = {
  documentElement: {},
  getElementById: () => null,
  querySelectorAll: () => [],
};
const { codePieces } = await import('../Source/assets/scripts/blog-code.js');
const { headingId } = await import('../Source/assets/scripts/page-contents.js');
const { playLostReply } = await import('../Source/assets/scripts/demo-lost-reply.js');

/* The HTML of every blog post, by view: each post is a file in assets/pages/. */
async function postFiles() {
  const folder = new URL('../Source/assets/pages/', import.meta.url);
  const names = (await readdir(folder)).filter((name) => name.startsWith('post-'));
  return Promise.all(
    names.map(async (name) => [name.slice(0, -5), await readFile(new URL(name, folder), 'utf8')])
  );
}

const kindsIn = (code) => codePieces(code).filter(([kind]) => kind);

test('colouring never changes the code', async () => {
  const page = (await postFiles()).map(([, html]) => html).join('\n');
  const blocks = [...page.matchAll(/<pre[^>]*><code>([\s\S]*?)<\/code>/g)].map((match) => match[1]);
  assert.ok(blocks.length > 20);
  for (const code of blocks)
    assert.equal(
      codePieces(code)
        .map(([, text]) => text)
        .join(''),
      code
    );
});

test('finds comments, quotes and keywords', () => {
  assert.deepEqual(kindsIn("const a = 'b'; // the guest's name"), [
    ['keyword', 'const'],
    ['quote', "'b'"],
    ['comment', "// the guest's name"],
  ]);
});

test('an address is not a comment', () => {
  assert.deepEqual(kindsIn('https://youtu.be/abc'), []);
});

test('turns headings into addresses', () => {
  assert.equal(headingId("The server's honest part, again!"), 'the-servers-honest-part-again');
});

test('no post has two headings with the same address', async () => {
  for (const [view, post] of await postFiles()) {
    const ids = [...post.matchAll(/<h2>(.*?)<\/h2>/g)].map((match) => headingId(match[1]));
    assert.equal(new Set(ids).size, ids.length, view);
  }
});

test('the demo counts a lost reply twice only without the guard', () => {
  assert.equal(playLostReply(false).rows, 2);
  assert.equal(playLostReply(true).rows, 1);
});
