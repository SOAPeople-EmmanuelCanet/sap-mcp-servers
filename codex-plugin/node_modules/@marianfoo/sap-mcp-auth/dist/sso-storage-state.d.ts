import type { BrowserContext, BrowserContextOptions } from 'playwright';
import type { CachedToken, Logger } from './types.js';
type StorageState = Exclude<BrowserContextOptions['storageState'], string | undefined>;
/** Read defensively so browser login and cookie reuse tolerate an unfinished state file. */
export declare function loadSharedSsoStorageState(file: string | undefined, logger: Logger): StorageState | undefined;
/**
 * Read the shared SAP SSO Playwright storage-state file and turn its unexpired
 * cookies into a session token, without launching a browser. Used only when
 * AuthConfig.sharedSsoTokenFastPath is enabled.
 */
export declare function loadSharedSsoToken(file: string | undefined, maxSessionAgeH: number, logger: Logger): CachedToken | null;
export declare function saveSharedSsoStorageState(context: BrowserContext | null, file: string | undefined, logger: Logger): Promise<void>;
export {};
//# sourceMappingURL=sso-storage-state.d.ts.map