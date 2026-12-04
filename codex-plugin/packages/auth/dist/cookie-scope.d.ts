import type { BrowserContext, Cookie } from 'playwright';
import type { CookieScope } from './types.js';
/** Select the cookies that make up the session header for a given service scope. */
export declare function selectCookies(context: BrowserContext, scope: CookieScope): Promise<Cookie[]>;
export declare function serializeCookies(cookies: Cookie[]): string;
//# sourceMappingURL=cookie-scope.d.ts.map