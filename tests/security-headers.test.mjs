// Checks the security headers added to responses and the page-by-page script pass.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createScriptPass,
  contentRulesAllowingScripts,
  withSecurityHeaders,
} from '../Source/worker/security-headers.js';

test('every response gets the five security headers', () => {
  const secured = withSecurityHeaders(new Response('hello'));
  assert.equal(secured.headers.get('X-Content-Type-Options'), 'nosniff');
  assert.equal(secured.headers.get('X-Frame-Options'), 'DENY');
  assert.equal(secured.headers.get('Referrer-Policy'), 'strict-origin-when-cross-origin');
  assert.equal(
    secured.headers.get('Permissions-Policy'),
    'camera=(), microphone=(), geolocation=()'
  );
  assert.match(secured.headers.get('Content-Security-Policy'), /^default-src 'self'; /);
});

test('without a script rule, no script may run', () => {
  const rules = withSecurityHeaders(new Response('')).headers.get('Content-Security-Policy');
  assert.ok(!rules.includes('script-src'));
  assert.ok(rules.includes("frame-ancestors 'none'"));
  assert.ok(rules.includes('https://www.youtube-nocookie.com https://www.facebook.com'));
});

test('the body, status and existing headers of the response are kept', async () => {
  const original = new Response('page text', {
    status: 404,
    headers: { 'Content-Type': 'text/plain' },
  });
  const secured = withSecurityHeaders(original);
  assert.equal(secured.status, 404);
  assert.equal(secured.headers.get('Content-Type'), 'text/plain');
  assert.equal(await secured.text(), 'page text');
});

test('extra headers are added, and replace a security header of the same name', () => {
  const secured = withSecurityHeaders(new Response(''), {
    'Cache-Control': 'no-store',
    'X-Frame-Options': 'SAMEORIGIN',
  });
  assert.equal(secured.headers.get('Cache-Control'), 'no-store');
  assert.equal(secured.headers.get('X-Frame-Options'), 'SAMEORIGIN');
});

test('a script pass is different each time and is plain base64 of 16 bytes', () => {
  const first = createScriptPass();
  assert.notEqual(first, createScriptPass());
  assert.equal(Buffer.from(first, 'base64').length, 16);
});

test('a page that has a script pass may run scripts from this site and tags carrying the pass', () => {
  const rules = contentRulesAllowingScripts('abc123');
  assert.ok(rules.startsWith("default-src 'self'; "));
  assert.ok(rules.endsWith("; script-src 'self' 'nonce-abc123'"));
});
