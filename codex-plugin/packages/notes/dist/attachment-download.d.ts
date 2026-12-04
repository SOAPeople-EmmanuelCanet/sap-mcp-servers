import type { Cookie as BrowserCookie } from 'playwright';
/** An explicit login challenge, distinct from download failures. */
export declare class AttachmentLoginRequiredError extends Error {
    readonly url: string;
    constructor(url: string);
}
export declare function validateAttachmentUrl(value: string): URL;
interface AttachmentAuth {
    cookies?: BrowserCookie[];
    pfx?: Buffer;
    passphrase?: string;
}
/**
 * One bounded download. Node HTTPS streams bytes and verifies TLS; the cookie jar
 * preserves browser domain/path/expiry rules across individually checked redirects.
 * No persistent request context or browser is kept after the call.
 */
export declare function downloadAttachment(value: string, auth: AttachmentAuth, { maxBytes, timeoutMs }?: {
    maxBytes?: number | undefined;
    timeoutMs?: number | undefined;
}): Promise<{
    body: Buffer;
    contentType: string;
    bytes: number;
    suggestedFilename?: string;
}>;
export {};
//# sourceMappingURL=attachment-download.d.ts.map