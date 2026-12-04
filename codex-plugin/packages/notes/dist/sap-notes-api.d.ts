import type { ServerConfig } from './types.js';
export interface SapNoteResult {
    id: string;
    title: string;
    summary: string;
    language: string;
    releaseDate: string;
    component?: string;
    url: string;
}
export interface SapNoteSearchResponse {
    results: SapNoteResult[];
    totalResults: number;
    query: string;
}
export interface SapNoteReference {
    noteNumber: string;
    title: string;
    noteType?: string;
}
export interface SapNoteValidity {
    softwareComponent: string;
    versionFrom: string;
    versionTo: string;
}
export interface SapNoteSupportPackage {
    softwareComponent: string;
    name: string;
    level?: string;
}
export interface SapNoteCorrectionSummary {
    softwareComponent: string;
    pakId: string;
    count?: number;
}
export interface SapNoteCorrectionDetail {
    softwareComponent: string;
    versionFrom: string;
    versionTo: string;
    sapNotesNumber: string;
    sapNotesTitle: string;
    objects?: Array<{
        objectName: string;
        objectType: string;
    }>;
    prerequisites?: Array<{
        noteNumber: string;
        title: string;
    }>;
    downloadUrl?: string;
}
export interface SapNoteDetail {
    id: string;
    title: string;
    summary: string;
    content: string;
    language: string;
    releaseDate: string;
    component?: string;
    componentText?: string;
    priority?: string;
    category?: string;
    version?: string;
    status?: string;
    url: string;
    validity?: SapNoteValidity[];
    supportPackages?: SapNoteSupportPackage[];
    supportPackagePatches?: SapNoteSupportPackage[];
    references?: {
        referencedBy?: SapNoteReference[];
        referencesTo?: SapNoteReference[];
    };
    prerequisites?: SapNoteReference[];
    sideEffects?: {
        causing?: SapNoteReference[];
        solving?: SapNoteReference[];
    };
    correctionsSummary?: SapNoteCorrectionSummary[];
    manualActions?: string;
    correctionsInfo?: {
        totalCorrections?: number;
        totalManualActivities?: number;
        totalPrerequisites?: number;
    };
    attachments?: Array<{
        filename: string;
        url?: string;
    }>;
    downloadUrl?: string;
}
/**
 * SAP Notes API Client - direct SAP backend
 * Search and retrieval use authenticated SAP endpoints.
 */
export declare class SapNotesApiClient {
    private config;
    private baseUrl;
    private rawNotesUrl;
    private browser;
    private browserContext;
    private browserLastUsed;
    private readonly BROWSER_IDLE_TIMEOUT;
    private backendRequestContext;
    private backendRequestContextPromise;
    private documentCookies?;
    private documentLogin?;
    private documentLoginRejected;
    constructor(config: ServerConfig);
    private loadBackendStorageState;
    private ensureBackendRequestContext;
    /** Download directly; establish a Documents session only when that host asks for login. */
    fetchAttachment(attachmentUrl: string, token: string): Promise<{
        body: Buffer;
        contentType: string;
        bytes: number;
        suggestedFilename?: string;
    }>;
    private invalidateBackendRequestContext;
    private fetchBackendJson;
    private buildNoteDetail;
    private searchViaBackend;
    private getNoteViaBackend;
    /** Search only the authenticated SAP backend; failures never change providers. */
    searchNotes(query: string, token: string, maxResults?: number): Promise<SapNoteSearchResponse>;
    /**
     * Get a specific SAP Note by ID
     */
    getNote(noteId: string, token: string): Promise<SapNoteDetail | null>;
    /**
     * Health check for the SAP Notes API
     */
    healthCheck(token: string): Promise<boolean>;
    /**
     * Fetch detailed correction instructions for a note via the CorrIns OData service.
     * Uses the snogwscorrins OData V2 service on me.sap.com.
     * Returns an array of correction entries with affected ABAP objects and prerequisites.
     * This is an optional enrichment — failures are non-fatal.
     */
    getCorrectionDetails(noteId: string, correctionsSummary: SapNoteCorrectionSummary[], token: string): Promise<SapNoteCorrectionDetail[]>;
    /**
     * Fetch every page from a CorrIns OData collection.
     *
     * The W7LegacyProxy returns an empty collection unless `$top` is present, so every request uses
     * the paging shape sent by SAP for Me. Continue until the advertised count or a short page is
     * reached instead of silently truncating notes or navigation collections above 100 rows.
     */
    private fetchCorrInsCollection;
    /**
     * Fetch CorrInsSet entries for a note + software component from the OData service.
     */
    private fetchCorrInsSet;
    /**
     * Fetch a navigation property (TADIR or Prerequisite) for a specific CorrIns entry.
     */
    private fetchCorrInsNavigation;
    /**
     * Cleanup method - call this when shutting down the server
     */
    cleanup(): Promise<void>;
    /**
     * Make HTTP request to SAP API
     */
    private makeRequest;
    /**
     * Parse note detail response
     */
    private parseNoteResponse;
    /**
     * Map OData result to our SapNoteDetail format
     */
    private mapToSapNoteDetail;
    /**
     * Make HTTP request to SAP Raw Notes API (me.sap.com)
     */
    private makeRawRequest;
    /**
     * Parse raw note response for detailed note information
     */
    private parseRawNoteDetail;
    /**
     * Read a field from a Detail-API item.
     *
     * The SAP for Me Detail API is inconsistent: scalar sections (Header, Title, LongText) wrap values
     * as `{ value: … }`, while table sections (Validity, SupportPackage, CorrectionInstructions,
     * References, …) return **plain** fields. Accept both, and try several candidate names so the
     * extraction survives naming differences between sections/releases.
     */
    private itemField;
    /** Read and normalize a scalar string from either Detail-API field shape. */
    private stringField;
    /** Read a normalized HTTPS URL, rejecting non-web or malformed values. */
    private httpsUrlField;
    /** Read a non-negative integer without accepting partially numeric strings. */
    private integerField;
    /** Map a reference-style item (References.RefTo/RefBy, Preconditions, SideEffects). */
    private mapReference;
    /** Collapse version-specific duplicate rows into one reference per note. */
    private mapUniqueReferences;
    /**
     * Extract enriched metadata from the SAP Note Detail API response.
     * All extraction is best-effort — if any section fails, the rest still proceeds.
     */
    private extractEnrichedMetadata;
    private sanitizeCookiesForStorageState;
    private buildStorageStateFromTokenCache;
    private isAuthenticationResponse;
    private savePersistentStorageState;
    /**
     * Ensure the persistent browser is available and has cookies loaded.
     * Used by note retrieval.
     */
    private ensurePersistentBrowser;
    private getNoteWithPlaywright;
    /**
     * Parse cookies from token string
     */
    private parseCookiesFromToken;
    /**
     * Get cached cookies from the token cache file
     */
    /**
     * Get cookies filtered for a specific domain
     * Handles domain matching: .sap.com matches me.sap.com, me.sap.com matches exactly
     */
    private getCookiesForDomain;
    private getCachedCookies;
}
//# sourceMappingURL=sap-notes-api.d.ts.map