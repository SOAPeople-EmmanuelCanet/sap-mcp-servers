import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { SapApiHubClient } from '../packages/api-hub/dist/api-hub-client.js';
import { createApiHubAuthenticator } from '../packages/api-hub/dist/auth.js';

const config = {
  apiHubBaseUrl: 'https://api.sap.com',
  authMethod: 'auto',
  mfaTimeout: 100,
  maxCookieAgeH: 1,
  headful: false
};

const cookie = {
  name: 'session',
  value: 'fixture',
  domain: 'api.sap.com',
  path: '/',
  expires: -1,
  httpOnly: true,
  secure: true,
  sameSite: 'Lax'
};

test('API Hub rejects caches with no verifiable cookie for the validation URL', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'api-hub-cookie-scope-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const tokenCacheFile = join(dir, 'token.json');
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));

  for (const cookies of [undefined, [{ ...cookie, domain: 'accounts.sap.com' }]]) {
    await writeFile(tokenCacheFile, JSON.stringify({
      access_token: 'session=legacy',
      expiresAt: Date.now() + 3600000,
      cookies
    }));
    const auth = createApiHubAuthenticator({ ...config, tokenCacheFile });
    await assert.rejects(auth.ensureSession(), /No authentication credentials configured/);
    await auth.destroy();
  }
  assert.equal(fetch.mock.callCount(), 0);
});

test('API Hub validates a cached session using only cookies that match the request URL', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'api-hub-cookie-scope-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const tokenCacheFile = join(dir, 'token.json');
  await writeFile(tokenCacheFile, JSON.stringify({
    access_token: 'session=legacy',
    expiresAt: Date.now() + 3600000,
    cookies: [
      cookie,
      { ...cookie, name: 'other', domain: 'other.api.sap.com' },
      { ...cookie, name: 'odata', path: '/odata' },
      { ...cookie, name: 'expired', expires: 1 }
    ]
  }));
  const fetch = t.mock.method(globalThis, 'fetch', async () => Response.json({}));
  const auth = createApiHubAuthenticator({ ...config, tokenCacheFile });
  t.after(() => auth.destroy());

  await auth.ensureSession();
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(fetch.mock.calls[0].arguments[1].headers.cookie, 'session=fixture');
});

test('API Hub recalculates the cookie header on same-origin redirects', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async url => url.pathname.startsWith('/api/')
    ? new Response(null, { status: 302, headers: { location: '/odata/catalog' } })
    : Response.json({}));
  const client = new SapApiHubClient(config);

  assert.equal(await client.validateSession([
    cookie,
    { ...cookie, name: 'api', path: '/api' },
    { ...cookie, name: 'odata', path: '/odata' }
  ]), true);
  assert.deepEqual(fetch.mock.calls.map(call => call.arguments[1].headers.cookie), [
    'api=fixture; session=fixture',
    'odata=fixture; session=fixture'
  ]);
});

test('API Hub requires reauthentication on a redirect to another origin', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    new Response(null, { status: 302, headers: { location: 'https://accounts.sap.com/' } }));
  const client = new SapApiHubClient(config);

  await assert.rejects(client.categories([cookie]), /SESSION_EXPIRED/);
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(fetch.mock.calls[0].arguments[1].redirect, 'manual');
});
