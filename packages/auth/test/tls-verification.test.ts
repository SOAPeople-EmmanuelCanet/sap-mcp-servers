import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type BrowserContextOptions } from 'playwright';
import { afterEach, expect, it, vi } from 'vitest';
import { SapWebAuthenticator } from '../src/authenticator.js';

const logger = { warn() {}, error() {}, info() {}, debug() {} };
const dirs: string[] = [];
afterEach(() => {
  vi.restoreAllMocks();
  dirs.splice(0).forEach(dir => rmSync(dir, { recursive: true, force: true }));
});

for (const authMethod of ['password', 'certificate', 'interactive'] as const) {
  for (const state of ['fresh', 'restored', 'rejected'] as const) {
    it(`keeps TLS verification enabled for ${authMethod} login with ${state} SSO state`, async () => {
      const dir = mkdtempSync(join(tmpdir(), 'sap-auth-tls-'));
      dirs.push(dir);
      const stateFile = join(dir, 'state.json');
      const tokenFile = join(dir, 'token.json');
      const original = JSON.stringify({ cookies: [{ name: 'session', value: 'synthetic',
        domain: 'me.sap.com', path: '/', expires: -1, httpOnly: true, secure: true, sameSite: 'Lax'
      }], origins: [] });
      if (state !== 'fresh') writeFileSync(stateFile, original);
      // Only exercise certificate loading here; no real certificate or secret is used.
      const pfxPath = join(dir, 'synthetic.pfx');
      writeFileSync(pfxPath, 'synthetic certificate fixture');

      const tlsError = new Error('net::ERR_CERT_AUTHORITY_INVALID');
      const page = {
        on: vi.fn(),
        goto: vi.fn().mockRejectedValue(tlsError),
        url: () => 'about:blank',
        fill: vi.fn()
      };
      const context = {
        route: vi.fn(), routeWebSocket: vi.fn(),
        newPage: vi.fn().mockResolvedValue(page),
        cookies: vi.fn(), storageState: vi.fn()
      };
      const newContext = vi.fn(async (_options: BrowserContextOptions) => context);
      if (state === 'rejected') {
        newContext.mockRejectedValueOnce(new Error('Invalid saved cookie'));
      }
      const close = vi.fn().mockResolvedValue(undefined);
      vi.spyOn(chromium, 'launch').mockResolvedValue({ newContext, close } as unknown as Browser);
      const auth = new SapWebAuthenticator({
        authMethod, headful: authMethod === 'interactive', mfaTimeout: 100, maxSessionAgeH: 1,
        sapUsername: 'synthetic@example.invalid', sapPassword: 'synthetic-password',
        sapLoginUrl: 'https://me.sap.com/home', pfxPath, pfxPassphrase: 'synthetic-passphrase',
        tokenCacheFile: tokenFile, ssoStorageStateFile: stateFile, logger
      }, { serviceName: 'TLS regression', cookieScope: { type: 'all' } });

      await expect(auth.ensureSession()).rejects.toBe(tlsError);
      expect(newContext).toHaveBeenCalledTimes(state === 'rejected' ? 2 : 1);
      for (const [options] of newContext.mock.calls) {
        expect(options.ignoreHTTPSErrors ?? false).toBe(false);
        if (authMethod === 'certificate') {
          expect(options.clientCertificates?.[0].origin).toBe('https://accounts.sap.com');
        }
      }
      expect(newContext.mock.calls[0][0].storageState !== undefined).toBe(state !== 'fresh');
      if (state === 'rejected') expect(newContext.mock.calls[1][0].storageState).toBeUndefined();
      expect(page.goto).toHaveBeenCalledOnce();
      expect(page.fill).not.toHaveBeenCalled();
      expect(context.cookies).not.toHaveBeenCalled();
      expect(context.storageState).not.toHaveBeenCalled();
      expect(close).toHaveBeenCalledOnce();
      expect(existsSync(tokenFile)).toBe(false);
      if (state === 'fresh') expect(existsSync(stateFile)).toBe(false);
      else expect(readFileSync(stateFile, 'utf8')).toBe(original);
    });
  }
}
