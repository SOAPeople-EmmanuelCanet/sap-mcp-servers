import test from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedSapBrowserUrl, protectSapBrowser } from '@marianfoo/sap-mcp-auth';
import { SapNotesApiClient } from '../dist/sap-notes-api.js';

test('browser policy rejects third parties, lookalikes and SAP Coveo bootstrap', () => {
  for (const url of ['https://sapamericaproductiontyfzmfz0.org.coveo.com/rest/search/v2',
    'https://static.cloud.coveo.com/a.js', 'https://sap.com.evil.test/',
    'https://me.sap.com/backend/raw/coveo/CoveoToken',
    'https://me.sap.com/backend/raw/core/Applications/%63oveo',
    'http://me.sap.com/', 'https://evil.test/']) assert.equal(isAllowedSapBrowserUrl(url), false, url);
  for (const url of ['https://me.sap.com/home', 'https://accounts.sap.com/',
    'https://documents.support.sap.com/customerkba/']) assert.equal(isAllowedSapBrowserUrl(url), true);
});

test('browser routes abort blocked requests and close WebSockets', async () => {
  let handler, wsHandler;
  await protectSapBrowser({ route: async (_, fn) => { handler = fn; },
    routeWebSocket: async (_, fn) => { wsHandler = fn; } });
  let aborted = 0, continued = 0, closed = 0;
  await handler({ request: () => ({ url: () => 'https://org.coveo.com/' }),
    abort: () => { aborted++; }, continue: () => { continued++; } });
  wsHandler({ close: () => { closed++; } });
  assert.deepEqual([aborted, continued, closed], [1, 0, 1]);
});

test('all backend search failures stop without a provider fallback', async () => {
  const client = new SapNotesApiClient({});
  for (const message of ['HTTP 500', 'Invalid JSON', 'SESSION_EXPIRED', 'HTTP 429']) {
    client.searchViaBackend = async () => { throw new Error(message); };
    await assert.rejects(client.searchNotes('private query', 'private cookie'), { message });
  }
  assert.equal(client.getCoveoToken, undefined);
});

test('browser checks redirects before forwarding a response to Chromium', async () => {
  let handler;
  await protectSapBrowser({ route: async (_, fn) => { handler = fn; }, routeWebSocket: async () => {} });
  for (const location of ['https://org.coveo.com/search', 'https://evil.test/']) {
    let aborted = false, disposed = false;
    await handler({ request: () => ({ url: () => 'https://me.sap.com/home' }),
      fetch: async options => {
        assert.equal(options.maxRedirects, 0);
        return { headers: () => ({ location }), dispose: async () => { disposed = true; } };
      }, abort: async () => { aborted = true; },
      fulfill: async () => assert.fail('Unsafe redirect reached browser') });
    assert.equal(aborted, true);
    assert.equal(disposed, true);
  }
});

test('backend calls cannot follow a redirect carrying query or cookies', async () => {
  const client = new SapNotesApiClient({});
  client.ensureBackendRequestContext = async () => ({ get: async (_, options) => {
    assert.equal(options.maxRedirects, 0);
    return { text: async () => '', status: () => 302, headers: () => ({}),
      ok: () => false, dispose: async () => {} };
  } });
  await assert.rejects(client.searchNotes('private query', 'private cookie'));
});
