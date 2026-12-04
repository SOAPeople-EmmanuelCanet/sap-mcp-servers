import type { NextFunction, Request, Response } from 'express';
export interface LineSeparatorEscaper {
    /** Escape one chunk. May return fewer bytes than given if the chunk ends inside a sequence. */
    push(chunk: Buffer): Buffer;
    /** Release any held-back bytes (call once, when the stream ends). */
    flush(): Buffer;
}
export declare function createLineSeparatorEscaper(): LineSeparatorEscaper;
/**
 * Express middleware: escapes Unicode line separators in `text/event-stream` responses only. JSON responses
 * keep their bytes (and their Content-Length) untouched.
 *
 * The MCP SDK sets the content type through `writeHead(status, headers)` rather than `setHeader()`,
 * so both are checked.
 */
export declare function escapeSseLineSeparators(_req: Request, res: Response, next: NextFunction): void;
//# sourceMappingURL=sse-line-separators.d.ts.map