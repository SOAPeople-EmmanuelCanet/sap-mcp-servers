import type { SapNoteSearchResponse } from './sap-notes-api.js';
export declare const SAP_NOTES_DETAIL_PATH = "/backend/raw/sapnotes/Detail";
export declare const SAP_NOTES_SEARCH_PATH = "/backend/raw/core/W7LegacyProxyVerticle/odata/sfm/snogwsmynotes/SAPNotes";
export interface SapNotesBackendError {
    code?: string;
    message?: string;
}
type JsonRecord = Record<string, unknown>;
export declare function buildSapNotesSearchParams(query: string, maxResults: number): URLSearchParams;
export declare function parseODataDate(value: unknown): string | null;
export declare function mapSapNotesSearchResponse(payload: unknown, query: string): SapNoteSearchResponse;
export declare function extractSapNotePayload(payload: unknown): JsonRecord | null;
export declare function extractSapNotesBackendError(payload: unknown): SapNotesBackendError | null;
export declare function isAuthenticationBootstrapResponse(status: number, contentType: string | undefined, body: string): boolean;
export {};
//# sourceMappingURL=sap-notes-backend.d.ts.map