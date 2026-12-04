import type { BrowserContext } from 'playwright';
/** Fail closed: browser sessions may communicate only with SAP hosts. */
export declare function isAllowedSapBrowserUrl(value: string): boolean;
export declare function protectSapBrowser(context: BrowserContext): Promise<void>;
//# sourceMappingURL=network-policy.d.ts.map