import type { BrowserContextOptions, Cookie } from 'playwright';
import type { ServerConfig } from './types.js';
export type StorageState = Exclude<BrowserContextOptions['storageState'], string | undefined>;
export declare const DOCUMENT_HOST = "documents.support.sap.com";
export declare function isDocumentCookie(cookie: Cookie): boolean;
export declare function withDocumentCookies(cookies: Cookie[], documents: Cookie[]): Cookie[];
/** Use existing SAP login handling without replacing the working Notes session. */
export declare function loginForDocumentAttachments(config: ServerConfig): Promise<Cookie[]>;
/** Save only verified Documents cookies; preserve the latest Notes/identity state. */
export declare function saveDocumentCookies(file: string | undefined, cookies: Cookie[]): Promise<void>;
//# sourceMappingURL=document-attachment-auth.d.ts.map