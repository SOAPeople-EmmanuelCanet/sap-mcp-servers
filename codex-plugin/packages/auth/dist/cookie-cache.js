import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from 'fs';
import { dirname } from 'path';
export function loadCachedToken(file, logger) {
    try {
        if (!existsSync(file))
            return null;
        const cached = JSON.parse(readFileSync(file, 'utf-8'));
        if (typeof cached?.access_token !== 'string' || typeof cached?.expiresAt !== 'number') {
            logger.warn('Cached token has invalid structure, ignoring');
            return null;
        }
        return cached;
    }
    catch (error) {
        logger.warn('Failed to load token cache', error);
        return null;
    }
}
export function saveCachedToken(file, data, logger) {
    try {
        mkdirSync(dirname(file), { recursive: true });
        writeFileSync(file, JSON.stringify(data, null, 2));
        logger.warn('Cached session cookies for future use');
    }
    catch (error) {
        logger.warn('Failed to cache session cookies', error);
    }
}
export function removeCachedToken(file, logger) {
    try {
        if (existsSync(file)) {
            unlinkSync(file);
            logger.warn('Removed cached session token');
        }
    }
    catch (error) {
        logger.warn('Failed to remove token cache', error);
    }
}
//# sourceMappingURL=cookie-cache.js.map