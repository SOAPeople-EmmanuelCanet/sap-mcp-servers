import { SapWebAuthenticator } from '@marianfoo/sap-mcp-auth';
import { logger } from './logger.js';
import { validateNotesSession } from './session-validation.js';
function resolveBrowserType(value) {
    return value === 'chromium' || value === 'firefox' || value === 'webkit' ? value : undefined;
}
/**
 * Build a SapWebAuthenticator configured for SAP Notes (me.sap.com).
 * Notes logs in directly on the SAP login page, keeps all cookies, and enables
 * the shared-SSO fast path so validated SSO cookies are reused without
 * launching a browser. The persistent-browser note retrieval lives in
 * SapNotesApiClient and only consumes the resulting cookie header.
 */
export function createNotesAuthenticator(config) {
    const authConfig = {
        authMethod: config.authMethod,
        sapUsername: config.sapUsername,
        sapPassword: config.sapPassword,
        pfxPath: config.pfxPath || undefined,
        pfxPassphrase: config.pfxPassphrase || undefined,
        sapLoginUrl: config.sapLoginUrl ?? 'https://me.sap.com/home',
        mfaTimeout: config.mfaTimeout,
        maxSessionAgeH: config.maxJwtAgeH,
        headful: config.headful,
        tokenCacheFile: config.tokenCacheFile,
        ssoStorageStateFile: config.ssoStorageStateFile,
        browserType: resolveBrowserType(process.env.PLAYWRIGHT_BROWSER_TYPE),
        sharedSsoTokenFastPath: true,
        logger
    };
    const profile = {
        serviceName: 'SAP Notes',
        cookieScope: { type: 'all' },
        validateSession: validateNotesSession
    };
    return new SapWebAuthenticator(authConfig, profile);
}
//# sourceMappingURL=auth.js.map