import { isAbsolute, join, resolve } from 'path';
import { homedir } from 'os';
/**
 * Build an AuthConfig from the SAP MCP env vars. Reads both MAX_JWT_AGE_H and
 * MAX_COOKIE_AGE_H for backwards compatibility across the three servers.
 */
export function loadAuthConfigFromEnv(options) {
    const env = process.env;
    const tokenCacheFile = firstEnv(options.tokenCacheEnvVars ?? ['TOKEN_CACHE_FILE']) ?? options.defaultTokenCacheFile;
    const config = {
        authMethod: normalizeAuthMethod(env.AUTH_METHOD, options.logger),
        sapUsername: env.SAP_USERNAME || undefined,
        sapPassword: env.SAP_PASSWORD || undefined,
        pfxPath: resolveOptionalPath(env.PFX_PATH),
        pfxPassphrase: env.PFX_PASSPHRASE || undefined,
        sapLoginUrl: env.SAP_LOGIN_URL || 'https://me.sap.com/home',
        mfaTimeout: Number.parseInt(env.MFA_TIMEOUT || '180000', 10),
        maxSessionAgeH: Number.parseInt(env.MAX_JWT_AGE_H || env.MAX_COOKIE_AGE_H || '12', 10),
        headful: env.HEADFUL === 'true',
        tokenCacheFile: resolveOptionalPath(tokenCacheFile) ?? tokenCacheFile,
        ssoStorageStateFile: resolveOptionalPath(env.SAP_SSO_STORAGE_STATE || join(env.HOME || homedir(), '.sap-mcp', 'sso-storage-state.json')),
        browserType: normalizeBrowserType(env.PLAYWRIGHT_BROWSER_TYPE),
        sharedSsoTokenFastPath: options.sharedSsoTokenFastPath,
        logger: options.logger
    };
    return { ...config, ...options.overrides };
}
function firstEnv(names) {
    for (const name of names) {
        if (process.env[name])
            return process.env[name];
    }
    return undefined;
}
function normalizeAuthMethod(value, logger) {
    if (value === 'password' || value === 'certificate' || value === 'interactive' || value === 'auto') {
        return value;
    }
    if (value) {
        logger?.warn(`Unsupported AUTH_METHOD="${value}", falling back to auto`);
    }
    return 'auto';
}
function normalizeBrowserType(value) {
    if (value === 'chromium' || value === 'firefox' || value === 'webkit')
        return value;
    return undefined;
}
function resolveOptionalPath(value) {
    if (!value)
        return undefined;
    let resolvedPath = value;
    if (resolvedPath.startsWith('~')) {
        const home = process.env.HOME || homedir();
        resolvedPath = join(home, resolvedPath.slice(1));
    }
    if (!isAbsolute(resolvedPath)) {
        resolvedPath = join(process.cwd(), resolvedPath);
    }
    return resolve(resolvedPath);
}
//# sourceMappingURL=auth-config.js.map