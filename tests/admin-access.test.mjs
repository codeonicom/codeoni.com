// Checks the owner check against passes signed with a key made for the test.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { isAdmin } from '../Source/worker/admin-access.js';

const TEAM = 'testteam.cloudflareaccess.com';
const AUD = 'audience-tag-123';
const env = { ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD };
let keys, otherKeys;

const base64Url = (bytes) => Buffer.from(bytes).toString('base64url');
const part = (object) => base64Url(JSON.stringify(object));

async function sign(payload, { privateKey = keys.privateKey, kid = 'key-1', alg = 'RS256' } = {}) {
  const text = part({ alg, kid, typ: 'JWT' }) + '.' + part(payload);
  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    privateKey,
    new TextEncoder().encode(text)
  );
  return text + '.' + base64Url(new Uint8Array(signature));
}
const goodPayload = () => ({
  aud: [AUD],
  iss: 'https://' + TEAM,
  exp: Math.floor(Date.now() / 1000) + 600,
  email: 'owner@example.com',
});
const withHeader = (pass, address = 'https://codeoni.com/admin/links') =>
  new Request(address, { headers: { 'Cf-Access-Jwt-Assertion': pass } });

before(async () => {
  const make = () =>
    crypto.subtle.generateKey(
      {
        name: 'RSASSA-PKCS1-v1_5',
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: 'SHA-256',
      },
      true,
      ['sign', 'verify']
    );
  keys = await make();
  otherKeys = await make();
  const publicJwk = { ...(await crypto.subtle.exportKey('jwk', keys.publicKey)), kid: 'key-1' };
  globalThis.fetch = async (address) => {
    assert.equal(String(address), 'https://' + TEAM + '/cdn-cgi/access/certs');
    return new Response(JSON.stringify({ keys: [publicJwk] }));
  };
});

test('accepts a genuine pass in the header', async () => {
  assert.equal(await isAdmin(withHeader(await sign(goodPayload())), env), true);
});

test('accepts a genuine pass in the cookie', async () => {
  const request = new Request('https://codeoni.com/u/abc', {
    headers: { Cookie: 'theme=dark; CF_Authorization=' + (await sign(goodPayload())) },
  });
  assert.equal(await isAdmin(request, env), true);
});

test('refuses a request with no pass', async () => {
  assert.equal(await isAdmin(new Request('https://codeoni.com/admin/links'), env), false);
});

test('refuses a pass signed by someone else', async () => {
  assert.equal(
    await isAdmin(withHeader(await sign(goodPayload(), { privateKey: otherKeys.privateKey })), env),
    false
  );
});

test('refuses a pass whose contents were changed after signing', async () => {
  const [header, , signature] = (await sign(goodPayload())).split('.');
  const forged =
    header + '.' + part({ ...goodPayload(), email: 'attacker@example.com' }) + '.' + signature;
  assert.equal(await isAdmin(withHeader(forged), env), false);
});

test('refuses an expired pass', async () => {
  assert.equal(
    await isAdmin(
      withHeader(await sign({ ...goodPayload(), exp: Math.floor(Date.now() / 1000) - 5 })),
      env
    ),
    false
  );
});

test('refuses a pass issued for another application or account', async () => {
  assert.equal(
    await isAdmin(withHeader(await sign({ ...goodPayload(), aud: ['something-else'] })), env),
    false
  );
  assert.equal(
    await isAdmin(
      withHeader(await sign({ ...goodPayload(), iss: 'https://other.cloudflareaccess.com' })),
      env
    ),
    false
  );
});

test('refuses an unsigned pass and an unknown key', async () => {
  const unsigned = part({ alg: 'none', kid: 'key-1' }) + '.' + part(goodPayload()) + '.';
  assert.equal(await isAdmin(withHeader(unsigned), env), false);
  assert.equal(await isAdmin(withHeader(await sign(goodPayload(), { kid: 'key-9' })), env), false);
  assert.equal(await isAdmin(withHeader('not-a-pass'), env), false);
});

test('is closed to everyone until Access is set up', async () => {
  assert.equal(await isAdmin(withHeader(await sign(goodPayload())), {}), false);
});

test('the local switch only works on localhost', async () => {
  assert.equal(
    await isAdmin(new Request('http://localhost:4173/admin/links'), { ADMIN_LOCAL: 'yes' }),
    true
  );
  assert.equal(
    await isAdmin(new Request('https://codeoni.com/admin/links'), { ADMIN_LOCAL: 'yes' }),
    false
  );
  assert.equal(await isAdmin(new Request('http://localhost:4173/admin/links'), {}), false);
});
