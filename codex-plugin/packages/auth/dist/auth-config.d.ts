import type { AuthConfig, Logger } from './types.js';
export interface LoadAuthConfigOptions {
    /** Absolute default path for the cookie cache when no env var is set. */
    defaultTokenCacheFile: string;
    /** Env var names checked (in order) for an explicit cookie cache path. */
    tokenCacheEnvVars?: string[];
    sharedSsoTokenFastPath?: boolean;
    logger?: Logger;
    /** Override any resolved field (e.g. inject sapLoginUrl). */
    overrides?: Partial<AuthConfig>;
}
/**
 * Build an AuthConfig from the SAP MCP env vars. Reads both MAX_JWT_AGE_H and
 * MAX_COOKIE_AGE_H for backwards compatibility across the three servers.
 */
export declare function loadAuthConfigFromEnv(options: LoadAuthConfigOptions): AuthConfig;
//# sourceMappingURL=auth-config.d.ts.map