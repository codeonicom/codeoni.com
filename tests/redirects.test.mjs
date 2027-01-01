// Checks which addresses are sent somewhere else, and which are left alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SITE_ADDRESS } from '../Source/assets/scripts/site-pages.js';
import { redirectTarget } from '../Source/worker/redirects.js';

const target = (address) => redirectTarget(new URL(address));

test('the www address goes to the main address, keeping the page and the search', () => {
  assert.equal(
    target('https://www.codeoni.com/blog?tag=cloudflare'),
    SITE_ADDRESS + '/blog?tag=cloudflare'
  );
  assert.equal(target('https://www.codeoni.com/'), SITE_ADDRESS + '/');
});

test('a trailing slash is taken off, keeping the search', () => {
  assert.equal(target(SITE_ADDRESS + '/blog/'), SITE_ADDRESS + '/blog');
  assert.equal(target(SITE_ADDRESS + '/blog///?q=cookie'), SITE_ADDRESS + '/blog?q=cookie');
});

test('the home page keeps its single slash', () => {
  assert.equal(target(SITE_ADDRESS + '/'), null);
});

test('a moved page goes to its new address', () => {
  assert.equal(
    target(SITE_ADDRESS + '/blog/one-page-no-build-step'),
    SITE_ADDRESS + '/blog/hello-i-am-pasan'
  );
  assert.equal(target(SITE_ADDRESS + '/brand'), SITE_ADDRESS + '/projects/codeoni');
});

test('a moved page keeps the address of the site it was asked on', () => {
  assert.equal(
    target('http://localhost:4173/blog/one-page-no-build-step'),
    'http://localhost:4173/blog/hello-i-am-pasan'
  );
});

test('any other address is left as it is', () => {
  assert.equal(target(SITE_ADDRESS + '/blog/hello-i-am-pasan'), null);
  assert.equal(target(SITE_ADDRESS + '/no/such/page'), null);
});
