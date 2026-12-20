// The account link in the header: where Passport is, what its answer means and what the link shows. Run with:  npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  passportFor,
  returnAddressFor,
  passportLink,
  readReply,
  linksFor,
  askWho,
} from '../Source/assets/scripts/who-links.js';

const PASSPORT = 'https://passport.codeoni.com';
const FULL = { id: 'a1', kind: 'full', name: 'Ann Lee', handle: 'ann_1' };

function answering(status, body) {
  return async () => ({ status, json: async () => body });
}

test('only the live site has a Passport to ask: local copies and previews have none', () => {
  assert.equal(passportFor('https://codeoni.com'), PASSPORT);
  assert.equal(passportFor('http://localhost:4173'), null);
  assert.equal(passportFor('http://127.0.0.1:4173'), null);
  assert.equal(passportFor('https://preview-1.codeoni.workers.dev'), null);
  assert.equal(passportFor('https://www.codeoni.com'), null);
  assert.equal(passportFor('https://codeoni.com.evil.example'), null);
});

test('the return address is always a codeoni.com address, built from the page', () => {
  assert.equal(returnAddressFor('/blog/a-post', ''), 'https://codeoni.com/blog/a-post');
  assert.equal(
    returnAddressFor('/blog', '?tag=cloudflare'),
    'https://codeoni.com/blog?tag=cloudflare'
  );
  assert.equal(returnAddressFor('/', ''), 'https://codeoni.com/');
});

test('a link names the Passport page and carries the encoded address to come back to', () => {
  const link = passportLink(PASSPORT, '/sign-in', returnAddressFor('/blog', '?q=a&b=c'));
  assert.equal(
    link,
    'https://passport.codeoni.com/sign-in?return=https%3A%2F%2Fcodeoni.com%2Fblog%3Fq%3Da%26b%3Dc'
  );
  assert.equal(new URL(link).searchParams.get('return'), 'https://codeoni.com/blog?q=a&b=c');
});

test('a reply with no one, a guest or a full account is understood', () => {
  assert.deepEqual(readReply({ ticket: null, expires: null, account: null }), { account: null });
  assert.deepEqual(readReply({ ticket: 't', expires: 1, account: { ...FULL } }), {
    account: { kind: 'full', name: 'Ann Lee', handle: 'ann_1' },
  });
  assert.deepEqual(readReply({ account: { kind: 'guest', name: 'Ann', handle: null } }), {
    account: { kind: 'guest', name: 'Ann', handle: null },
  });
  assert.deepEqual(readReply({ account: { kind: 'full', name: 'Ann' } }), {
    account: { kind: 'full', name: 'Ann', handle: null },
  });
});

test('an odd reply is refused', () => {
  for (const body of [
    null,
    undefined,
    'text',
    42,
    [],
    {},
    { account: undefined },
    { account: 'ann' },
    { account: [] },
    { account: { kind: 'admin', name: 'Ann', handle: null } },
    { account: { kind: 'full', handle: 'ann' } },
    { account: { kind: 'full', name: 7, handle: 'ann' } },
    { account: { kind: 'full', name: '   ', handle: null } },
    { account: { kind: 'full', name: 'Ann', handle: 7 } },
  ])
    assert.equal(readReply(body), null, JSON.stringify(body));
});

test('nobody and a guest are asked to sign in; a guest name is not shown', () => {
  const expected = [{ page: '/sign-in', text: 'Sign in', className: 'who-sign' }];
  assert.deepEqual(linksFor(null), expected);
  assert.deepEqual(linksFor({ kind: 'guest', name: 'Ann', handle: null }), expected);
});

test('a full account shows its username, or its name when it has none, and a way to sign out', () => {
  assert.deepEqual(linksFor({ kind: 'full', name: 'Ann Lee', handle: 'ann_1' }), [
    { page: '/account', text: '@ann_1', className: 'who-name' },
    { page: '/sign-out', text: 'Sign out', className: 'who-sign who-out' },
  ]);
  assert.equal(linksFor({ kind: 'full', name: 'Ann Lee', handle: null })[0].text, 'Ann Lee');
});

test('a name with markup in it stays plain text for the page to write', () => {
  const name = '<img src=x onerror=alert(1)>';
  assert.equal(linksFor({ kind: 'full', name, handle: null })[0].text, name);
});

test('asking sends only the audience, with credentials, to Passport', async () => {
  let seen;
  const reply = await askWho(async (url, options) => {
    seen = { url, options };
    return { status: 200, json: async () => ({ ticket: 't', expires: 1, account: { ...FULL } }) };
  }, PASSPORT);
  assert.equal(seen.url, 'https://passport.codeoni.com/api/ticket');
  assert.equal(seen.options.method, 'POST');
  assert.equal(seen.options.credentials, 'include');
  assert.equal(seen.options.body, '{"aud":"site"}');
  assert.deepEqual(reply, { account: { kind: 'full', name: 'Ann Lee', handle: 'ann_1' } });
  assert.ok(!('ticket' in reply));
});

test('no answer, an error, a refusal, a limit or an odd reply all give nothing to show', async () => {
  for (const status of [400, 403, 429, 500, 204])
    assert.equal(
      await askWho(answering(status, { account: null }), PASSPORT),
      null,
      String(status)
    );
  assert.equal(await askWho(answering(200, { error: 'no' }), PASSPORT), null);
  assert.equal(
    await askWho(async () => {
      throw new TypeError('Failed to fetch');
    }, PASSPORT),
    null
  );
  assert.equal(
    await askWho(
      async () => ({ status: 200, json: async () => Promise.reject(new SyntaxError()) }),
      PASSPORT
    ),
    null
  );
});

test('a slow Passport is given up on', async () => {
  const slow = (url, { signal }) =>
    new Promise((resolve, reject) =>
      signal.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
    );
  assert.equal(await askWho(slow, PASSPORT, 20), null);
});
