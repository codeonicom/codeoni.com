// Checks the security headers added to responses and the rule that lets a page's scripts run.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fingerprintOf,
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
  assert.ok(
    rules.includes(
      'frame-src https://www.youtube-nocookie.com https://www.facebook.com https://www.instagram.com https://www.tiktok.com;'
    )
  );
});

test('scripts may ask Passport and this site only: no wider connect rule', () => {
  const rules = withSecurityHeaders(new Response('')).headers.get('Content-Security-Policy');
  assert.ok(rules.includes("connect-src 'self' https://passport.codeoni.com;"));
  assert.equal(rules.match(/connect-src [^;]*/g).length, 1);
  assert.ok(rules.startsWith("default-src 'self'; "));
  assert.ok(rules.includes("frame-ancestors 'none'"));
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

test('the fingerprint of a text is its SHA-256 in base64, the same every time', async () => {
  const fingerprint = await fingerprintOf('{"imports":{}}');
  assert.match(fingerprint, /^sha256-[A-Za-z0-9+/]{43}=$/);
  assert.equal(fingerprint, await fingerprintOf('{"imports":{}}'));
  assert.notEqual(fingerprint, await fingerprintOf('{"imports":{"a":"b"}}'));
  // The value any other tool gives for the empty text.
  assert.equal(await fingerprintOf(''), 'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=');
});

test('a page may run scripts from this site, the one tag with the fingerprint, and Cloudflare statistics', () => {
  const rules = contentRulesAllowingScripts('sha256-abc123');
  assert.ok(rules.startsWith("default-src 'self'; "));
  assert.ok(
    rules.endsWith("; script-src 'self' 'sha256-abc123' https://static.cloudflareinsights.com")
  );
  assert.ok(!rules.includes('nonce-'));
  assert.ok(!rules.includes("'unsafe-inline' https://static"));
});
