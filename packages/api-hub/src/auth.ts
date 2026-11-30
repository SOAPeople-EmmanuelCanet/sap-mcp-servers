import { SapWebAuthenticator, type AuthConfig, type ServiceProfile } from '@marianfoo/sap-mcp-auth';
import type { ServerConfig } from './types.js';
import { logger } from './logger.js';
import { SapApiHubClient } from './api-hub-client.js';

/**
 * Build a SapWebAuthenticator configured for the SAP Business Accelerator Hub.
 * The client builds each request header from cookies scoped to its URL.
 */
export function createApiHubAuthenticator(config: ServerConfig): SapWebAuthenticator {
  const authConfig: AuthConfig = {
    authMethod: config.authMethod,
    sapUsername: config.sapUsername,
    sapPassword: config.sapPassword,
    pfxPath: config.pfxPath,
    pfxPassphrase: config.pfxPassphrase,
    // API Hub's OAuth flow can reject stale shared SSO/browser state with
    // state_not_verified. Go directly to API Hub in a clean context.
    sapLoginUrl: undefined,
    mfaTimeout: config.mfaTimeout,
    maxSessionAgeH: config.maxCookieAgeH,
    headful: config.headful,
    tokenCacheFile: config.tokenCacheFile,
    ssoStorageStateFile: undefined,
    logger
  };

  const appUrl = new URL('/api/salesorder/overview', config.apiHubBaseUrl);
  const client = new SapApiHubClient(config);
  const profile: ServiceProfile = {
    serviceName: 'SAP API Hub',
    appUrl: appUrl.href,
    cookieScope: { type: 'domain', includes: appUrl.hostname },
    expectedHost: appUrl.hostname,
    validateSession: (_cookieHeader, cookies) => client.validateSession(cookies)
  };

  return new SapWebAuthenticator(authConfig, profile);
}
