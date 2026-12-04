import { type Cookie } from 'playwright';
/** Check the same protected search API used by the Notes tool, without reading old state files. */
export declare function validateNotesSession(cookieHeader: string, cookies?: Cookie[]): Promise<boolean>;
//# sourceMappingURL=session-validation.d.ts.map