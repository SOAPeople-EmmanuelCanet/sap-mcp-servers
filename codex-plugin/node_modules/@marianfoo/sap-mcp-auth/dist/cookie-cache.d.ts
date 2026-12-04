import type { CachedToken, Logger } from './types.js';
export declare function loadCachedToken(file: string, logger: Logger): CachedToken | null;
export declare function saveCachedToken(file: string, data: CachedToken, logger: Logger): void;
export declare function removeCachedToken(file: string, logger: Logger): void;
//# sourceMappingURL=cookie-cache.d.ts.map