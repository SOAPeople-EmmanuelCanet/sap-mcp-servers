import { protectSapBrowser } from '@marianfoo/sap-mcp-auth';
import { readFile } from 'fs/promises';
import { downloadAttachment, AttachmentLoginRequiredError } from './attachment-download.js';
import { DOCUMENT_HOST, loginForDocumentAttachments, saveDocumentCookies, withDocumentCookies } from './document-attachment-auth.js';
import { logger } from './logger.js';
import { existsSync } from 'fs';
import { chromium, request } from 'playwright';
import { SAP_NOTES_DETAIL_PATH, SAP_NOTES_SEARCH_PATH, buildSapNotesSearchParams, extractSapNotePayload, extractSapNotesBackendError, isAuthenticationBootstrapResponse, mapSapNotesSearchResponse } from './sap-notes-backend.js';
const CORRINS_PATH = '/backend/raw/core/W7LegacyProxyVerticle/odata/svt/snogwscorrins/CorrInsSet';
const CORRINS_PAGE_SIZE = 100;
function escapeODataString(value) {
    return String(value ?? '').replaceAll("'", "''");
}
function isSessionExpiredError(error) {
    return (error instanceof Error ? error.message : String(error)).includes('SESSION_EXPIRED');
}
function isRateLimitError(error) {
    const message = error instanceof Error ? error.message : String(error);
    return /\bHTTP 429\b|request failed \(429\)/i.test(message);
}
function plainNoteContent(value) {
    if (!value || typeof value !== 'object')
        return null;
    const data = value;
    for (const key of ['Content', 'content', 'Text', 'text', 'LongText', 'Html']) {
        const text = data[key];
        if (typeof text === 'string' && text.trim())
            return text;
    }
    return null;
}
/**
 * SAP Notes API Client - direct SAP backend
 * Search and retrieval use authenticated SAP endpoints.
 */
export class SapNotesApiClient {
    config;
    baseUrl = 'https://launchpad.support.sap.com';
    rawNotesUrl = 'https://me.sap.com/backend/raw/sapnotes';
    // Persistent browser session to avoid session cookie expiration
    browser = null;
    browserContext = null;
    browserLastUsed = 0;
    BROWSER_IDLE_TIMEOUT = 5 * 60 * 1000; // Close browser after 5 minutes idle
    // SAP for Me backend requests use Playwright's authenticated HTTP context. Unlike
    // native fetch, it can initialize directly from Playwright storage state and receives
    // backend JSON without retaining a browser process.
    backendRequestContext = null;
    backendRequestContextPromise = null;
    documentCookies;
    documentLogin;
    documentLoginRejected = false;
    constructor(config) {
        this.config = config;
    }
    async loadBackendStorageState(token) {
        if (this.config.ssoStorageStateFile && existsSync(this.config.ssoStorageStateFile)) {
            try {
                const { readFileSync } = await import('fs');
                const rawState = JSON.parse(readFileSync(this.config.ssoStorageStateFile, 'utf-8'));
                const cookies = this.sanitizeCookiesForStorageState(Array.isArray(rawState.cookies) ? rawState.cookies : []);
                if (cookies.length > 0) {
                    return {
                        cookies,
                        origins: Array.isArray(rawState.origins) ? rawState.origins : []
                    };
                }
            }
            catch (error) {
                logger.warn(`Failed to load SAP SSO storage state for backend requests: ${error instanceof Error ? error.message : String(error)}`);
            }
        }
        const tokenState = await this.buildStorageStateFromTokenCache(token);
        return typeof tokenState === 'object' ? tokenState : undefined;
    }
    async ensureBackendRequestContext(token) {
        if (this.backendRequestContext)
            return this.backendRequestContext;
        if (this.backendRequestContextPromise)
            return this.backendRequestContextPromise;
        this.backendRequestContextPromise = (async () => {
            const storageState = await this.loadBackendStorageState(token);
            if (!storageState) {
                throw new Error('SESSION_EXPIRED: no SAP cookies were available for backend requests');
            }
            return request.newContext({
                baseURL: 'https://me.sap.com',
                storageState,
                // Session cookies require a verified server just as login credentials do.
                ignoreHTTPSErrors: false,
                extraHTTPHeaders: { Accept: 'application/json' },
                timeout: 30000
            });
        })();
        try {
            this.backendRequestContext = await this.backendRequestContextPromise;
            return this.backendRequestContext;
        }
        finally {
            this.backendRequestContextPromise = null;
        }
    }
    /** Download directly; establish a Documents session only when that host asks for login. */
    async fetchAttachment(attachmentUrl, token) {
        const state = await this.loadBackendStorageState(token);
        const pfx = this.config.pfxPath ? await readFile(this.config.pfxPath) : undefined;
        const download = (documents = this.documentCookies) => downloadAttachment(attachmentUrl, {
            cookies: documents ? withDocumentCookies(state?.cookies ?? [], documents) : state?.cookies,
            pfx, passphrase: this.config.pfxPassphrase
        });
        const attemptedCookies = this.documentCookies;
        try {
            return await download();
        }
        catch (error) {
            if (!(error instanceof AttachmentLoginRequiredError))
                throw error;
            if (new URL(error.url).hostname !== DOCUMENT_HOST) {
                // Other attachment hosts still use the regular Notes session.
                throw new Error(`SESSION_EXPIRED: ${error.message}`);
            }
        }
        if (this.documentLoginRejected) {
            throw new Error('The previous SAP document sign-in was rejected. Check SAP_USERNAME/SAP_PASSWORD or certificate settings, or ' +
                'use HEADFUL=true for interactive sign-in, then restart the server before trying again.');
        }
        try {
            // A concurrent request may already have refreshed this host's cookies.
            if (this.documentCookies === attemptedCookies) {
                this.documentLogin ??= loginForDocumentAttachments(this.config)
                    .then(cookies => { this.documentCookies = cookies; })
                    .finally(() => { this.documentLogin = undefined; });
                await this.documentLogin;
            }
        }
        catch (error) {
            logger.warn('SAP document sign-in failed', error);
            throw new Error('Could not sign in to SAP document attachments. Check the configured SAP credentials; ' +
                'use HEADFUL=true to complete MFA or an interactive sign-in. No further login was attempted.');
        }
        const retryCookies = this.documentCookies;
        try {
            const result = await download(retryCookies); // One retry; its bytes validate the new session.
            await saveDocumentCookies(this.config.ssoStorageStateFile, retryCookies);
            return result;
        }
        catch (error) {
            if (error instanceof AttachmentLoginRequiredError) {
                this.documentLoginRejected = true;
                throw new Error('SAP still requires document sign-in after one login attempt. ' +
                    'Check the configured SAP credentials or certificate and document access; use HEADFUL=true for interactive sign-in, ' +
                    'then restart the server before trying again.');
            }
            throw error; // Preserve access denials, outages and download errors.
        }
    }
    async invalidateBackendRequestContext() {
        const context = this.backendRequestContext;
        this.backendRequestContext = null;
        if (context) {
            await context.dispose({ reason: 'SAP Notes session invalidated' }).catch(() => { });
        }
    }
    async fetchBackendJson(path, token, params) {
        const context = await this.ensureBackendRequestContext(token);
        const response = await context.get(path, { params, failOnStatusCode: false, maxRedirects: 0 });
        let body = '';
        try {
            body = await response.text();
            const status = response.status();
            const contentType = response.headers()['content-type'];
            if (isAuthenticationBootstrapResponse(status, contentType, body)) {
                await this.invalidateBackendRequestContext();
                throw new Error(`SESSION_EXPIRED: SAP backend rejected the session for ${path}`);
            }
            if (!response.ok()) {
                throw new Error(`SAP backend request failed (${status}) for ${path}`);
            }
            try {
                return JSON.parse(body);
            }
            catch {
                throw new Error(`SAP backend returned non-JSON content for ${path}`);
            }
        }
        finally {
            await response.dispose().catch(() => { });
        }
    }
    buildNoteDetail(sapNote, noteId) {
        const header = sapNote.Header || {};
        const detail = {
            id: header.Number?.value || noteId,
            title: sapNote.Title?.value || `SAP Note ${noteId}`,
            summary: header.Type?.value || 'SAP Knowledge Base Article',
            content: sapNote.LongText?.value || 'No content available',
            language: header.Language?.value || 'EN',
            releaseDate: header.ReleasedOn?.value || 'Unknown',
            component: header.SAPComponentKey?.value,
            componentText: header.SAPComponentKeyText?.value,
            priority: header.Priority?.value,
            category: header.Category?.value,
            version: header.Version?.value != null ? String(header.Version.value) : undefined,
            status: header.Status?.value,
            url: `https://me.sap.com/notes/${header.Number?.value || noteId}`
        };
        this.extractEnrichedMetadata(sapNote, detail);
        return detail;
    }
    async searchViaBackend(query, token, maxResults) {
        const payload = await this.fetchBackendJson(SAP_NOTES_SEARCH_PATH, token, buildSapNotesSearchParams(query, maxResults));
        const result = mapSapNotesSearchResponse(payload, query);
        logger.info(`✅ Found ${result.results.length} SAP Note(s) via SAP for Me backend`);
        return result;
    }
    async getNoteViaBackend(noteId, token) {
        const payload = await this.fetchBackendJson(SAP_NOTES_DETAIL_PATH, token, { q: noteId });
        const sapNote = extractSapNotePayload(payload);
        if (!sapNote) {
            const backendError = extractSapNotesBackendError(payload);
            if (backendError?.code === 'DOES_NOT_EXIST') {
                logger.info(`SAP Note ${noteId} does not exist`);
                return null;
            }
            const detail = [backendError?.code, backendError?.message].filter(Boolean).join(': ');
            throw new Error(detail
                ? `SAP backend Detail error: ${detail}`
                : 'SAP backend Detail response did not contain Response.SAPNote');
        }
        const detail = this.buildNoteDetail(sapNote, noteId);
        logger.info(`✅ Retrieved SAP Note ${noteId} via SAP for Me backend`);
        return detail;
    }
    /** Search only the authenticated SAP backend; failures never change providers. */
    async searchNotes(query, token, maxResults = 10) {
        return this.searchViaBackend(query, token, maxResults);
    }
    /**
     * Get a specific SAP Note by ID
     */
    async getNote(noteId, token) {
        logger.info(`📄 Fetching SAP Note: ${noteId}`);
        try {
            // Primary path: the authenticated SAP for Me Detail endpoint. Session errors
            // must propagate so the server can invalidate auth and retry with fresh state.
            try {
                const backendNote = await this.getNoteViaBackend(noteId, token);
                if (backendNote)
                    return backendNote;
            }
            catch (backendError) {
                const message = backendError instanceof Error ? backendError.message : String(backendError);
                if (isSessionExpiredError(backendError) || isRateLimitError(backendError))
                    throw backendError;
                logger.warn(`⚠️ SAP for Me backend Detail failed, trying legacy fallbacks: ${message}`);
            }
            // Try Playwright-based raw notes API first (most likely to get actual content)
            try {
                logger.info(`🎭 Trying Playwright approach for note ${noteId}`);
                const note = await this.getNoteWithPlaywright(noteId, token);
                if (note) {
                    logger.info(`✅ Retrieved SAP Note ${noteId} via Playwright`);
                    return note;
                }
            }
            catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                if (isSessionExpiredError(error) || isRateLimitError(error))
                    throw error;
                logger.warn(`⚠️ Playwright approach failed: ${errorMessage}, trying HTTP fallbacks`);
            }
            // Try the raw notes API with HTTP (might get redirects)
            try {
                const rawResponse = await this.makeRawRequest(`/Detail?q=${noteId}&t=E&isVTEnabled=false`, token);
                if (rawResponse.ok) {
                    const note = await this.parseRawNoteDetail(rawResponse, noteId);
                    if (note) {
                        logger.info(`✅ Retrieved SAP Note ${noteId} via raw HTTP API`);
                        return note;
                    }
                }
            }
            catch (error) {
                const errorMessage = error instanceof Error ? error.message : String(error);
                if (isSessionExpiredError(error) || isRateLimitError(error))
                    throw error;
                logger.debug(`Raw notes HTTP API failed: ${errorMessage}, trying OData fallbacks`);
            }
            // Fallback to OData endpoints
            const fallbackEndpoints = [
                `/services/odata/svt/snogwscorr/Notes('${noteId}')?$format=json`,
                `/services/odata/svt/snogwscorr/KnowledgeBaseEntries?$filter=SapNote eq '${noteId}'&$format=json`,
                `/support/notes/${noteId}` // HTML fallback
            ];
            for (const endpoint of fallbackEndpoints) {
                try {
                    const response = await this.makeRequest(endpoint, token);
                    const note = await this.parseNoteResponse(response, noteId);
                    if (note) {
                        logger.info(`✅ Retrieved SAP Note ${noteId} via fallback`);
                        return note;
                    }
                }
                catch (error) {
                    const errorMessage = error instanceof Error ? error.message : String(error);
                    if (isSessionExpiredError(error) || isRateLimitError(error))
                        throw error;
                    logger.warn(`⚠️ Endpoint ${endpoint} failed: ${errorMessage}`);
                }
            }
            logger.warn(`❌ SAP Note ${noteId} not found`);
            return null;
        }
        catch (error) {
            logger.error(`❌ Failed to get SAP Note ${noteId}:`, error);
            if (isRateLimitError(error)) {
                throw new Error(`HTTP 429: SAP Notes rate limited for ${noteId}; retry later`);
            }
            const errorMessage = error instanceof Error ? error.message : String(error);
            throw new Error(`Failed to get SAP Note ${noteId}: ${errorMessage}`);
        }
    }
    /**
     * Health check for the SAP Notes API
     */
    async healthCheck(token) {
        try {
            const response = await this.makeRequest('/services/odata/svt/snogwscorr/$metadata', token);
            return response.ok;
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            logger.warn('SAP Notes API health check failed:', errorMessage);
            return false;
        }
    }
    /**
     * Fetch detailed correction instructions for a note via the CorrIns OData service.
     * Uses the snogwscorrins OData V2 service on me.sap.com.
     * Returns an array of correction entries with affected ABAP objects and prerequisites.
     * This is an optional enrichment — failures are non-fatal.
     */
    async getCorrectionDetails(noteId, correctionsSummary, token) {
        logger.info(`🔧 Fetching correction details for note ${noteId} (${correctionsSummary.length} components)`);
        const allCorrections = [];
        const paddedNoteId = noteId.padStart(10, '0');
        for (const summary of correctionsSummary) {
            const pakId = summary.pakId;
            if (!pakId) {
                logger.debug(`Skipping correction for ${summary.softwareComponent} — no pakId`);
                continue;
            }
            try {
                // Fetch correction instructions list for this software component
                const corrInsEntries = await this.fetchCorrInsSet(paddedNoteId, pakId, token);
                if (!corrInsEntries || corrInsEntries.length === 0) {
                    logger.debug(`No correction entries found for PakId=${pakId}`);
                    continue;
                }
                // For each correction instruction, fetch TADIR (objects) and Prerequisites
                for (const entry of corrInsEntries) {
                    const correction = {
                        softwareComponent: this.stringField(entry, 'Name') ?? summary.softwareComponent,
                        versionFrom: this.stringField(entry, 'VerFrom') ?? '',
                        versionTo: this.stringField(entry, 'VerTo') ?? '',
                        sapNotesNumber: this.stringField(entry, 'SapNotesNumber') ?? noteId,
                        sapNotesTitle: this.stringField(entry, 'SapNotesTitle') ?? '',
                    };
                    // Populated only for Transport-Based Correction Instructions (TCI): the transport
                    // package on softwaredownloads.sap.com. Absent for classic correction instructions,
                    // so it doubles as a structural TCI indicator.
                    const downloadUrl = this.httpsUrlField(entry, 'DownloadURL');
                    if (downloadUrl)
                        correction.downloadUrl = downloadUrl;
                    // Fetch TADIR (affected objects) — optional, may fail
                    try {
                        const tadirEntries = await this.fetchCorrInsNavigation(entry, 'TADIR', token);
                        if (tadirEntries && tadirEntries.length > 0) {
                            const objects = tadirEntries.map((t) => ({
                                objectName: this.stringField(t, 'ObjName') ?? '',
                                objectType: this.stringField(t, 'ObjType') ?? '',
                            })).filter((o) => o.objectName);
                            if (objects.length)
                                correction.objects = objects;
                        }
                    }
                    catch (tadirErr) {
                        if (isSessionExpiredError(tadirErr))
                            throw tadirErr;
                        logger.debug(`TADIR fetch failed for correction ${entry.Aleid}: ${tadirErr}`);
                    }
                    // Fetch Prerequisites — optional, may fail
                    try {
                        const preEntries = await this.fetchCorrInsNavigation(entry, 'Prerequisite', token);
                        if (preEntries && preEntries.length > 0) {
                            const prerequisites = this.mapUniqueReferences(preEntries)
                                .map(({ noteNumber, title }) => ({ noteNumber, title }));
                            if (prerequisites.length)
                                correction.prerequisites = prerequisites;
                        }
                    }
                    catch (preErr) {
                        if (isSessionExpiredError(preErr))
                            throw preErr;
                        logger.debug(`Prerequisite fetch failed for correction ${entry.Aleid}: ${preErr}`);
                    }
                    allCorrections.push(correction);
                }
            }
            catch (compError) {
                if (isSessionExpiredError(compError))
                    throw compError;
                logger.warn(`⚠️ Correction fetch failed for PakId=${pakId} (non-fatal): ${compError instanceof Error ? compError.message : String(compError)}`);
            }
        }
        logger.info(`🔧 Fetched ${allCorrections.length} correction entries for note ${noteId}`);
        return allCorrections;
    }
    /**
     * Fetch every page from a CorrIns OData collection.
     *
     * The W7LegacyProxy returns an empty collection unless `$top` is present, so every request uses
     * the paging shape sent by SAP for Me. Continue until the advertised count or a short page is
     * reached instead of silently truncating notes or navigation collections above 100 rows.
     */
    async fetchCorrInsCollection(path, token, params = {}) {
        const results = [];
        let skip = 0;
        while (true) {
            const json = await this.fetchBackendJson(path, token, {
                ...params,
                $skip: String(skip),
                $top: String(CORRINS_PAGE_SIZE),
                $inlinecount: 'allpages'
            });
            const page = json?.d?.results;
            if (!Array.isArray(page)) {
                if (skip === 0 && json?.d && typeof json.d === 'object')
                    return [json.d];
                return results;
            }
            results.push(...page);
            const rawCount = json?.d?.__count;
            const parsedTotal = /^\d+$/.test(String(rawCount ?? '')) ? Number(rawCount) : undefined;
            const total = Number.isSafeInteger(parsedTotal) ? parsedTotal : undefined;
            if (page.length < CORRINS_PAGE_SIZE || (total !== undefined && results.length >= total)) {
                return total !== undefined ? results.slice(0, total) : results;
            }
            if (total === undefined) {
                throw new Error('CorrIns response omitted a valid __count for a full page');
            }
            skip += page.length;
        }
    }
    /**
     * Fetch CorrInsSet entries for a note + software component from the OData service.
     */
    async fetchCorrInsSet(paddedNoteId, pakId, token) {
        return this.fetchCorrInsCollection(CORRINS_PATH, token, {
            $filter: `SapNotesNumber eq '${escapeODataString(paddedNoteId)}' and PakId eq '${escapeODataString(pakId)}'`
        });
    }
    /**
     * Fetch a navigation property (TADIR or Prerequisite) for a specific CorrIns entry.
     */
    async fetchCorrInsNavigation(entry, navProperty, token) {
        const keyParts = [
            `Aleid='${escapeODataString(entry.Aleid)}'`,
            `PakId='${escapeODataString(entry.PakId)}'`,
            `Insta='${escapeODataString(entry.Insta)}'`,
            `Vernr='${escapeODataString(entry.Vernr)}'`,
            `Name='${escapeODataString(entry.Name)}'`,
            `VerFrom='${escapeODataString(entry.VerFrom)}'`,
            `VerTo='${escapeODataString(entry.VerTo)}'`,
        ].join(',');
        return this.fetchCorrInsCollection(`${CORRINS_PATH}(${keyParts})/${navProperty}`, token);
    }
    /**
     * Cleanup method - call this when shutting down the server
     */
    async cleanup() {
        await this.invalidateBackendRequestContext();
        if (this.browser) {
            logger.debug('🧹 Closing persistent browser session');
            await this.browser.close().catch(() => { });
            this.browser = null;
            this.browserContext = null;
        }
    }
    /**
     * Make HTTP request to SAP API
     */
    async makeRequest(endpoint, token) {
        const url = `${this.baseUrl}${endpoint}`;
        logger.debug(`🌐 Making request to: ${url}`);
        const osUA = (() => {
            const platform = process.platform;
            if (platform === 'win32')
                return 'Windows NT 10.0; Win64; x64';
            if (platform === 'linux')
                return 'X11; Linux x86_64';
            return 'Macintosh; Intel Mac OS X 10_15_7';
        })();
        const headers = {
            'Cookie': token,
            'User-Agent': `Mozilla/5.0 (${osUA}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36`,
            'Accept': 'application/json, text/html, */*',
            'Accept-Language': 'en-US,en;q=0.9',
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache'
        };
        const response = await fetch(url, {
            method: 'GET',
            headers,
            redirect: 'error' // Never forward credentials or queries through redirects
        });
        logger.debug(`📊 Response: ${response.status} ${response.statusText}`);
        if (!response.ok && response.status !== 404) {
            const errorText = await response.text();
            throw new Error(`HTTP ${response.status}: ${errorText.substring(0, 200)}`);
        }
        return response;
    }
    /**
     * Parse note detail response
     */
    async parseNoteResponse(response, noteId) {
        const responseText = await response.text();
        // Try JSON first
        try {
            const jsonData = JSON.parse(responseText);
            if (jsonData.d) {
                return this.mapToSapNoteDetail(jsonData.d, noteId);
            }
        }
        catch (jsonError) {
            logger.debug('Note response is not JSON');
        }
        // A generic HTML page cannot prove that note content was retrieved.
        return null;
    }
    /**
     * Map OData result to our SapNoteDetail format
     */
    mapToSapNoteDetail(item, noteId) {
        const content = plainNoteContent(item);
        if (!content)
            return null;
        return {
            id: item.SapNote || item.Id || item.id || noteId,
            title: item.Title || item.title || 'Unknown Title',
            summary: item.Summary || item.summary || item.Description || 'No summary available',
            content,
            language: item.Language || item.language || 'EN',
            releaseDate: item.ReleaseDate || item.releaseDate || item.CreationDate || 'Unknown',
            component: item.Component || item.component,
            priority: item.Priority || item.priority,
            category: item.Category || item.category,
            url: `https://launchpad.support.sap.com/#/notes/${noteId}`
        };
    }
    /**
     * Make HTTP request to SAP Raw Notes API (me.sap.com)
     */
    async makeRawRequest(endpoint, token) {
        const url = `${this.rawNotesUrl}${endpoint}`;
        logger.debug(`🌐 Making raw request to: ${url}`);
        // Use browser-like headers (no XMLHttpRequest to avoid 401)
        const osUA2 = (() => {
            const platform = process.platform;
            if (platform === 'win32')
                return 'Windows NT 10.0; Win64; x64';
            if (platform === 'linux')
                return 'X11; Linux x86_64';
            return 'Macintosh; Intel Mac OS X 10_15_7';
        })();
        const headers = {
            'Cookie': token,
            'User-Agent': `Mozilla/5.0 (${osUA2}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36`,
            'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
            'Accept-Language': 'en-US,en;q=0.9',
            'Accept-Encoding': 'gzip, deflate, br',
            'Cache-Control': 'no-cache',
            'Pragma': 'no-cache',
            'Referer': 'https://me.sap.com/',
            'Sec-Fetch-Dest': 'document',
            'Sec-Fetch-Mode': 'navigate',
            'Sec-Fetch-Site': 'same-origin',
            'Upgrade-Insecure-Requests': '1'
        };
        const response = await fetch(url, {
            method: 'GET',
            headers,
            redirect: 'error' // Never forward credentials or queries through redirects
        });
        logger.debug(`📊 Raw response: ${response.status} ${response.statusText} (${response.url})`);
        // For raw notes API, even redirects might be useful
        if (!response.ok && response.status !== 404 && response.status !== 302 && response.status !== 301) {
            const errorText = await response.text();
            throw new Error(`HTTP ${response.status}: ${errorText.substring(0, 200)}`);
        }
        return response;
    }
    /**
     * Parse raw note response for detailed note information
     */
    async parseRawNoteDetail(response, noteId) {
        const responseText = await response.text();
        try {
            const jsonData = JSON.parse(responseText);
            const sapNote = extractSapNotePayload(jsonData);
            if (sapNote) {
                return this.buildNoteDetail(sapNote, noteId);
            }
            // Check if we have a valid note response
            if (jsonData && (jsonData.SapNote || jsonData.id || jsonData.noteId)) {
                const content = plainNoteContent(jsonData);
                if (!content)
                    return null;
                return {
                    id: jsonData.SapNote || jsonData.id || jsonData.noteId || noteId,
                    title: jsonData.Title || jsonData.title || jsonData.ShortText || `SAP Note ${noteId}`,
                    summary: jsonData.Summary || jsonData.summary || jsonData.Abstract || jsonData.abstract || 'SAP Note details',
                    content,
                    language: jsonData.Language || jsonData.language || 'EN',
                    releaseDate: jsonData.ReleaseDate || jsonData.releaseDate || jsonData.CreationDate || 'Unknown',
                    component: jsonData.Component || jsonData.component,
                    priority: jsonData.Priority || jsonData.priority,
                    category: jsonData.Category || jsonData.category || jsonData.Type,
                    url: `https://launchpad.support.sap.com/#/notes/${noteId}`
                };
            }
        }
        catch (jsonError) {
            logger.debug('Raw note response is not JSON, checking for HTML redirect/content');
        }
        // SAP returns a 200 HTML bootstrap page for invalid sessions. Treating it as
        // a note hid auth expiry from the server retry and produced false success.
        if (isAuthenticationBootstrapResponse(response.status, response.headers.get('content-type') ?? undefined, responseText)) {
            throw new Error('SESSION_EXPIRED: raw Detail endpoint returned the SAP login bootstrap');
        }
        return null;
    }
    /**
     * Read a field from a Detail-API item.
     *
     * The SAP for Me Detail API is inconsistent: scalar sections (Header, Title, LongText) wrap values
     * as `{ value: … }`, while table sections (Validity, SupportPackage, CorrectionInstructions,
     * References, …) return **plain** fields. Accept both, and try several candidate names so the
     * extraction survives naming differences between sections/releases.
     */
    itemField(item, ...names) {
        if (!item)
            return undefined;
        for (const name of names) {
            const raw = item[name];
            if (raw === undefined || raw === null)
                continue;
            const value = (typeof raw === 'object' && !Array.isArray(raw) && 'value' in raw) ? raw.value : raw;
            if (value !== undefined && value !== null && value !== '')
                return value;
        }
        return undefined;
    }
    /** Read and normalize a scalar string from either Detail-API field shape. */
    stringField(item, ...names) {
        const value = this.itemField(item, ...names);
        if (typeof value === 'string') {
            const normalized = value.trim();
            return normalized || undefined;
        }
        if (typeof value === 'number' && Number.isFinite(value))
            return String(value);
        return undefined;
    }
    /** Read a normalized HTTPS URL, rejecting non-web or malformed values. */
    httpsUrlField(item, ...names) {
        const value = this.stringField(item, ...names);
        if (!value)
            return undefined;
        try {
            const url = new URL(value);
            return url.protocol === 'https:' ? url.toString() : undefined;
        }
        catch {
            return undefined;
        }
    }
    /** Read a non-negative integer without accepting partially numeric strings. */
    integerField(item, ...names) {
        const value = this.itemField(item, ...names);
        if (typeof value === 'number') {
            return Number.isInteger(value) && value >= 0 ? value : undefined;
        }
        if (typeof value !== 'string' || !/^\d+$/.test(value.trim()))
            return undefined;
        const parsed = Number(value.trim());
        return Number.isSafeInteger(parsed) ? parsed : undefined;
    }
    /** Map a reference-style item (References.RefTo/RefBy, Preconditions, SideEffects). */
    mapReference(item) {
        return {
            noteNumber: this.stringField(item, 'RefNumber', 'SAPNoteNumber', 'SapNotesNumber', 'Number') ?? '',
            title: this.stringField(item, 'RefTitle', 'Title') ?? '',
            noteType: this.stringField(item, 'RefComponent', 'Component', 'Type')
        };
    }
    /** Collapse version-specific duplicate rows into one reference per note. */
    mapUniqueReferences(items) {
        const references = [];
        const seen = new Set();
        for (const item of items) {
            const reference = this.mapReference(item);
            if (!reference.noteNumber || seen.has(reference.noteNumber))
                continue;
            seen.add(reference.noteNumber);
            references.push(reference);
        }
        return references;
    }
    /**
     * Extract enriched metadata from the SAP Note Detail API response.
     * All extraction is best-effort — if any section fails, the rest still proceeds.
     */
    extractEnrichedMetadata(sapNote, detail) {
        // Validity (software component version ranges) — items: { SoftwareComponent, From, To }
        try {
            const validityItems = sapNote.Validity?.Items;
            if (Array.isArray(validityItems) && validityItems.length > 0) {
                const mapped = validityItems.map((item) => ({
                    softwareComponent: this.stringField(item, 'SoftwareComponent', 'Name', 'SoftwareComponentID') ?? '',
                    versionFrom: this.stringField(item, 'From', 'VersionFrom') ?? '',
                    versionTo: this.stringField(item, 'To', 'VersionTo') ?? ''
                })).filter((v) => v.softwareComponent);
                if (mapped.length)
                    detail.validity = mapped;
            }
        }
        catch (e) {
            logger.debug(`Validity extraction skipped: ${e}`);
        }
        // Support Packages — items: { SoftwareComponentVersion, SupportPackage, URL }
        try {
            const spItems = sapNote.SupportPackage?.Items;
            if (Array.isArray(spItems) && spItems.length > 0) {
                const mapped = spItems.map((item) => ({
                    softwareComponent: this.stringField(item, 'SoftwareComponentVersion', 'SoftwareComponent', 'Name') ?? '',
                    name: this.stringField(item, 'SupportPackage', 'SupportPackageName', 'SPName') ?? '',
                    level: this.stringField(item, 'Level')
                })).filter((sp) => sp.softwareComponent || sp.name);
                if (mapped.length)
                    detail.supportPackages = mapped;
            }
        }
        catch (e) {
            logger.debug(`SupportPackage extraction skipped: ${e}`);
        }
        // Support Package Patches — same item shape as Support Packages
        try {
            const sppItems = sapNote.SupportPackagePatch?.Items;
            if (Array.isArray(sppItems) && sppItems.length > 0) {
                const mapped = sppItems.map((item) => ({
                    softwareComponent: this.stringField(item, 'SoftwareComponentVersion', 'SoftwareComponent', 'Name') ?? '',
                    name: this.stringField(item, 'SupportPackagePatch', 'SupportPackage', 'SupportPackagePatchName', 'SPPName') ?? '',
                    level: this.stringField(item, 'Level')
                })).filter((sp) => sp.softwareComponent || sp.name);
                if (mapped.length)
                    detail.supportPackagePatches = mapped;
            }
        }
        catch (e) {
            logger.debug(`SupportPackagePatch extraction skipped: ${e}`);
        }
        // References — items: { RefNumber, RefTitle, RefComponent, RefUrl }
        try {
            const refs = {};
            const refTo = sapNote.References?.RefTo?.Items;
            if (Array.isArray(refTo) && refTo.length > 0) {
                const mapped = this.mapUniqueReferences(refTo);
                if (mapped.length)
                    refs.referencesTo = mapped;
            }
            const refBy = sapNote.References?.RefBy?.Items;
            if (Array.isArray(refBy) && refBy.length > 0) {
                const mapped = this.mapUniqueReferences(refBy);
                if (mapped.length)
                    refs.referencedBy = mapped;
            }
            if (refs.referencesTo || refs.referencedBy) {
                detail.references = refs;
            }
        }
        catch (e) {
            logger.debug(`References extraction skipped: ${e}`);
        }
        // Prerequisites
        try {
            const preItems = sapNote.Preconditions?.Items;
            if (Array.isArray(preItems) && preItems.length > 0) {
                const mapped = this.mapUniqueReferences(preItems)
                    .map(({ noteNumber, title }) => ({ noteNumber, title }));
                if (mapped.length)
                    detail.prerequisites = mapped;
            }
        }
        catch (e) {
            logger.debug(`Prerequisites extraction skipped: ${e}`);
        }
        // Side Effects
        try {
            const sideEffects = {};
            const causing = sapNote.SideEffects?.SideEffectsCausing?.Items;
            if (Array.isArray(causing) && causing.length > 0) {
                const mapped = this.mapUniqueReferences(causing);
                if (mapped.length)
                    sideEffects.causing = mapped;
            }
            const solving = sapNote.SideEffects?.SideEffectsSolving?.Items;
            if (Array.isArray(solving) && solving.length > 0) {
                const mapped = this.mapUniqueReferences(solving);
                if (mapped.length)
                    sideEffects.solving = mapped;
            }
            if (sideEffects.causing || sideEffects.solving) {
                detail.sideEffects = sideEffects;
            }
        }
        catch (e) {
            logger.debug(`SideEffects extraction skipped: ${e}`);
        }
        // Correction Instructions summary (from Detail API — just the list, not the OData detail).
        // Items look like: { SoftwareComponent: "SAP_BASIS", NumberOfCorrin: 11, URL: "/corrins/0003096734/41" }
        // The trailing URL segment is the PakId that CorrInsSet needs.
        try {
            const corrItems = sapNote.CorrectionInstructions?.Items;
            if (Array.isArray(corrItems) && corrItems.length > 0) {
                const mapped = corrItems.map((item) => {
                    const url = this.stringField(item, 'URL', 'Url') ?? '';
                    const count = this.integerField(item, 'NumberOfCorrin', 'Count');
                    const summary = {
                        softwareComponent: this.stringField(item, 'SoftwareComponent', 'Name', 'SoftwareComponentName') ?? '',
                        pakId: url.match(/corrins\/\d+\/([^/?#]+)/)?.[1] ?? this.stringField(item, 'PakId') ?? ''
                    };
                    if (count !== undefined)
                        summary.count = count;
                    return summary;
                }).filter((c) => c.softwareComponent && c.pakId);
                if (mapped.length)
                    detail.correctionsSummary = mapped;
            }
        }
        catch (e) {
            logger.debug(`CorrectionInstructions summary extraction skipped: ${e}`);
        }
        // Manual Actions
        try {
            const manualActions = sapNote.ManualActions?.value;
            if (manualActions && typeof manualActions === 'string' && manualActions.trim()) {
                detail.manualActions = manualActions;
            }
        }
        catch (e) {
            logger.debug(`ManualActions extraction skipped: ${e}`);
        }
        // Corrections Info (summary counts) — the API names these
        // { Corrections: {value}, ManualActivities: {value}, Prerequisites: {value} }
        try {
            const corrInfo = sapNote.CorrectionsInfo;
            if (corrInfo) {
                const info = {
                    totalCorrections: this.integerField(corrInfo, 'Corrections', 'TotalCorrections'),
                    totalManualActivities: this.integerField(corrInfo, 'ManualActivities', 'TotalManualActivities'),
                    totalPrerequisites: this.integerField(corrInfo, 'Prerequisites', 'TotalPrerequisites')
                };
                // Only attach when at least one count is present, so callers don't get an empty object.
                if (Object.values(info).some(v => v !== undefined))
                    detail.correctionsInfo = info;
            }
        }
        catch (e) {
            logger.debug(`CorrectionsInfo extraction skipped: ${e}`);
        }
        // Attachments
        try {
            const attachItems = sapNote.Attachments?.Items;
            if (Array.isArray(attachItems) && attachItems.length > 0) {
                const mapped = attachItems.map((item) => {
                    const filename = this.stringField(item, 'FileName', 'Filename', 'Name');
                    const url = this.stringField(item, 'URL', 'Url');
                    if (!filename && !url)
                        return null;
                    return { filename: filename ?? 'unknown', ...(url ? { url } : {}) };
                }).filter((item) => item !== null);
                if (mapped.length)
                    detail.attachments = mapped;
            }
        }
        catch (e) {
            logger.debug(`Attachments extraction skipped: ${e}`);
        }
        // Download URL (SNOTE download — for importing the note into a system)
        try {
            const downloadUrl = this.stringField(sapNote.Actions?.Download, 'url', 'URL');
            if (downloadUrl) {
                detail.downloadUrl = downloadUrl;
            }
        }
        catch (e) {
            logger.debug(`DownloadURL extraction skipped: ${e}`);
        }
    }
    sanitizeCookiesForStorageState(cookies) {
        const validSameSite = new Set(['Strict', 'Lax', 'None']);
        const controlChars = /[\n\r\0]/;
        return cookies
            .filter(cookie => (cookie &&
            typeof cookie.name === 'string' &&
            typeof cookie.value === 'string' &&
            typeof cookie.domain === 'string' &&
            cookie.domain.length > 0 &&
            !controlChars.test(cookie.name) &&
            !controlChars.test(cookie.value)))
            .map(cookie => {
            const sanitized = {
                name: cookie.name,
                value: cookie.value,
                domain: cookie.domain,
                path: typeof cookie.path === 'string' && cookie.path.length > 0 ? cookie.path : '/',
                expires: -1,
                httpOnly: false,
                secure: false,
                sameSite: 'Lax'
            };
            const expires = typeof cookie.expires === 'string' ? Number.parseFloat(cookie.expires) : cookie.expires;
            if (typeof expires === 'number' && Number.isFinite(expires)) {
                sanitized.expires = expires;
            }
            if (typeof cookie.httpOnly === 'boolean')
                sanitized.httpOnly = cookie.httpOnly;
            if (typeof cookie.secure === 'boolean')
                sanitized.secure = cookie.secure;
            const sameSite = typeof cookie.sameSite === 'string'
                ? cookie.sameSite.charAt(0).toUpperCase() + cookie.sameSite.slice(1).toLowerCase()
                : undefined;
            if (sameSite && validSameSite.has(sameSite)) {
                sanitized.sameSite = sameSite;
                if (sameSite === 'None') {
                    sanitized.secure = true;
                }
            }
            return sanitized;
        });
    }
    async buildStorageStateFromTokenCache(token) {
        const cachedCookies = await this.getCachedCookies();
        const sourceCookies = cachedCookies.length > 0 ? cachedCookies : this.parseCookiesFromToken(token);
        const cookies = this.sanitizeCookiesForStorageState(sourceCookies);
        if (cookies.length === 0) {
            return undefined;
        }
        logger.debug(`Prepared ${cookies.length} cookies for browser storage state`);
        return { cookies, origins: [] };
    }
    isAuthenticationResponse(url, title, content) {
        const lowerUrl = url.toLowerCase();
        const lowerTitle = title.toLowerCase();
        const lowerContent = content.slice(0, 5000).toLowerCase();
        return (lowerUrl.includes('accounts.sap.com') ||
            lowerUrl.includes('/login') ||
            lowerUrl.includes('saml') ||
            lowerUrl.includes('authentication.') ||
            lowerTitle.includes('sign in') ||
            lowerTitle.includes('login') ||
            lowerContent.includes('sign in') && lowerContent.includes('accounts.sap.com'));
    }
    async savePersistentStorageState() {
        const context = this.browserContext;
        if (!context || !this.config.ssoStorageStateFile)
            return;
        try {
            const { dirname } = await import('path');
            const { mkdirSync } = await import('fs');
            if (this.browserContext !== context)
                return;
            mkdirSync(dirname(this.config.ssoStorageStateFile), { recursive: true });
            await context.storageState({ path: this.config.ssoStorageStateFile });
            logger.debug(`Saved updated SAP SSO browser state to ${this.config.ssoStorageStateFile}`);
        }
        catch (error) {
            logger.warn(`Failed to save SAP SSO browser state: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    /**
     * Ensure the persistent browser is available and has cookies loaded.
     * Used by note retrieval.
     */
    async ensurePersistentBrowser(token) {
        const now = Date.now();
        // Close idle browser
        if (this.browser && (now - this.browserLastUsed > this.BROWSER_IDLE_TIMEOUT)) {
            logger.debug('Closing idle persistent browser');
            await this.browser.close().catch(() => { });
            this.browser = null;
            this.browserContext = null;
        }
        if (this.browser && this.browser.isConnected()) {
            this.browserLastUsed = Date.now();
            return;
        }
        // Detect container environment
        const isDocker = process.env.DOCKER_ENV === 'true' ||
            process.env.NODE_ENV === 'production' ||
            !process.env.DISPLAY ||
            !process.stdin.isTTY ||
            process.env.CI === 'true';
        const forceHeadless = isDocker || process.platform === 'linux';
        const shouldUseHeadless = forceHeadless || !this.config.headful;
        this.browser = await chromium.launch({
            headless: shouldUseHeadless,
            args: [
                '--disable-dev-shm-usage',
                '--no-sandbox',
                '--disable-gpu',
                '--disable-features=VizDisplayCompositor',
                '--no-first-run',
                '--disable-background-timer-throttling',
                '--disable-backgrounding-occluded-windows',
                '--disable-renderer-backgrounding'
            ]
        });
        const contextOptions = {
            userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/145.0.0.0 Safari/537.36'
        };
        const storageStateCandidates = [];
        if (this.config.ssoStorageStateFile && existsSync(this.config.ssoStorageStateFile)) {
            try {
                const { readFileSync } = await import('fs');
                const rawState = JSON.parse(readFileSync(this.config.ssoStorageStateFile, 'utf-8'));
                const rawCookies = Array.isArray(rawState.cookies) ? rawState.cookies : [];
                const sanitizedCookies = this.sanitizeCookiesForStorageState(rawCookies);
                if (sanitizedCookies.length > 0) {
                    storageStateCandidates.push({
                        source: 'shared SAP SSO browser state',
                        storageState: {
                            cookies: sanitizedCookies,
                            origins: Array.isArray(rawState.origins) ? rawState.origins : []
                        }
                    });
                    logger.info(`Loading shared SAP SSO browser state from ${this.config.ssoStorageStateFile} (${sanitizedCookies.length} cookies)`);
                }
                else {
                    logger.warn('Shared SAP SSO browser state has no valid cookies, falling back to token cache');
                }
            }
            catch (readErr) {
                logger.warn(`Failed to read SSO storage state, falling back to token cache: ${readErr instanceof Error ? readErr.message : String(readErr)}`);
            }
        }
        const tokenCacheStorageState = await this.buildStorageStateFromTokenCache(token);
        if (tokenCacheStorageState) {
            storageStateCandidates.push({
                source: 'token cache',
                storageState: tokenCacheStorageState
            });
        }
        let activeStorageState = storageStateCandidates.shift();
        if (activeStorageState) {
            contextOptions.storageState = activeStorageState.storageState;
        }
        while (true) {
            try {
                this.browserContext = await this.browser.newContext({ ...contextOptions, serviceWorkers: 'block' });
                await protectSapBrowser(this.browserContext);
                break;
            }
            catch (error) {
                if (!contextOptions.storageState) {
                    throw error;
                }
                const errorMessage = error instanceof Error ? error.message : String(error);
                const nextStorageState = storageStateCandidates.shift();
                if (nextStorageState) {
                    logger.warn(`Failed to create browser context with ${activeStorageState?.source || 'saved SAP state'}, retrying with ${nextStorageState.source}: ${errorMessage}`);
                    contextOptions.storageState = nextStorageState.storageState;
                    activeStorageState = nextStorageState;
                    continue;
                }
                logger.warn(`Failed to create browser context with ${activeStorageState?.source || 'saved SAP state'}, retrying without it: ${errorMessage}`);
                delete contextOptions.storageState;
                activeStorageState = undefined;
            }
        }
        this.browserLastUsed = Date.now();
        logger.info('Persistent browser session created');
    }
    async getNoteWithPlaywright(noteId, token) {
        let page;
        let callBrowser = null;
        let sessionExpired = false;
        try {
            // Reuse persistent browser instead of launching a new one each call
            await this.ensurePersistentBrowser(token);
            callBrowser = this.browser;
            const callContext = this.browserContext;
            page = await callContext.newPage();
            // Navigate to the raw notes endpoint
            const rawUrl = `https://me.sap.com/backend/raw/sapnotes/Detail?q=${noteId}&t=E&isVTEnabled=false`;
            logger.debug(`🌐 Navigating to: ${rawUrl}`);
            const response = await page.goto(rawUrl, {
                waitUntil: 'domcontentloaded',
                timeout: 30000
            });
            if (!response || !response.ok()) {
                throw new Error(`HTTP ${response?.status()}: Failed to load page`);
            }
            // Wait a bit for any JavaScript to execute
            await page.waitForTimeout(2000);
            // Get page content and check what we received
            const content = await page.content();
            const pageTitle = await page.title();
            const currentUrl = page.url();
            logger.debug(`📄 Page loaded - Title: "${pageTitle}", URL: ${currentUrl}`);
            logger.debug(`📄 Content length: ${content.length} characters`);
            // Log first few lines of content for debugging
            const contentPreview = content.substring(0, 500);
            logger.debug(`📄 Content preview: ${contentPreview}`);
            if (this.isAuthenticationResponse(currentUrl, pageTitle, content)) {
                throw new Error('SESSION_EXPIRED: SAP returned the sign-in page instead of note content');
            }
            // Check if page contains JSON data in body text
            try {
                // First, try to get text content from body
                const bodyText = await page.locator('body').textContent();
                if (bodyText) {
                    logger.debug(`📊 Body text length: ${bodyText.length}`);
                    // Try to parse body text as JSON
                    const trimmedBodyText = bodyText.trim();
                    if (trimmedBodyText.startsWith('{') && trimmedBodyText.endsWith('}')) {
                        const jsonData = JSON.parse(trimmedBodyText);
                        logger.info(`🎉 Successfully parsed JSON from page body!`);
                        logger.debug(`📊 JSON keys: ${Object.keys(jsonData).join(', ')}`);
                        // Handle the actual SAP Note API response structure
                        if (jsonData.Response && jsonData.Response.SAPNote) {
                            const sapNote = jsonData.Response.SAPNote;
                            const header = sapNote.Header || {};
                            logger.info(`📄 Extracting SAP Note data from API response`);
                            const detail = {
                                id: header.Number?.value || noteId,
                                title: sapNote.Title?.value || `SAP Note ${noteId}`,
                                summary: header.Type?.value || 'SAP Knowledge Base Article',
                                content: sapNote.LongText?.value || 'No content available',
                                language: header.Language?.value || 'EN',
                                releaseDate: header.ReleasedOn?.value || 'Unknown',
                                component: header.SAPComponentKey?.value,
                                componentText: header.SAPComponentKeyText?.value,
                                priority: header.Priority?.value,
                                category: header.Category?.value,
                                version: header.Version?.value != null ? String(header.Version.value) : undefined,
                                status: header.Status?.value,
                                url: `https://launchpad.support.sap.com/#/notes/${noteId}`
                            };
                            // Extract enriched metadata (all wrapped in try/catch so main extraction always succeeds)
                            try {
                                this.extractEnrichedMetadata(sapNote, detail);
                            }
                            catch (enrichError) {
                                logger.warn(`⚠️ Enriched metadata extraction failed (non-fatal): ${enrichError instanceof Error ? enrichError.message : String(enrichError)}`);
                            }
                            return detail;
                        }
                        // Fallback to generic JSON parsing for other structures
                        const genericContent = plainNoteContent(jsonData);
                        if (!genericContent)
                            return null;
                        return {
                            id: jsonData.SapNote || jsonData.id || noteId,
                            title: jsonData.Title || jsonData.title || jsonData.ShortText || `SAP Note ${noteId}`,
                            summary: jsonData.Summary || jsonData.summary || jsonData.Abstract || jsonData.Description || 'Note content extracted via Playwright',
                            content: genericContent,
                            language: jsonData.Language || 'EN',
                            releaseDate: jsonData.ReleaseDate || jsonData.CreationDate || 'Unknown',
                            component: jsonData.Component,
                            priority: jsonData.Priority,
                            category: jsonData.Category || jsonData.Type,
                            url: `https://launchpad.support.sap.com/#/notes/${noteId}`
                        };
                    }
                }
            }
            catch (jsonError) {
                const errorMessage = jsonError instanceof Error ? jsonError.message : String(jsonError);
                logger.debug(`JSON parsing failed: ${errorMessage}`);
            }
            // Check if the entire page content is JSON
            try {
                const jsonMatch = content.match(/<body[^>]*>(.*?)<\/body>/s);
                if (jsonMatch && jsonMatch[1]) {
                    const bodyContent = jsonMatch[1].trim();
                    if (bodyContent.startsWith('{') && bodyContent.endsWith('}')) {
                        const jsonData = JSON.parse(bodyContent);
                        logger.info(`🎉 Found JSON in HTML body!`);
                        // Handle the actual SAP Note API response structure
                        if (jsonData.Response && jsonData.Response.SAPNote) {
                            const sapNote = jsonData.Response.SAPNote;
                            const header = sapNote.Header || {};
                            logger.info(`📄 Extracting SAP Note data from HTML body API response`);
                            const detail = {
                                id: header.Number?.value || noteId,
                                title: sapNote.Title?.value || `SAP Note ${noteId}`,
                                summary: header.Type?.value || 'SAP Knowledge Base Article',
                                content: sapNote.LongText?.value || 'No content available',
                                language: header.Language?.value || 'EN',
                                releaseDate: header.ReleasedOn?.value || 'Unknown',
                                component: header.SAPComponentKey?.value,
                                componentText: header.SAPComponentKeyText?.value,
                                priority: header.Priority?.value,
                                category: header.Category?.value,
                                version: header.Version?.value != null ? String(header.Version.value) : undefined,
                                status: header.Status?.value,
                                url: `https://launchpad.support.sap.com/#/notes/${noteId}`
                            };
                            try {
                                this.extractEnrichedMetadata(sapNote, detail);
                            }
                            catch (enrichError) {
                                logger.warn(`⚠️ Enriched metadata extraction failed (non-fatal): ${enrichError instanceof Error ? enrichError.message : String(enrichError)}`);
                            }
                            return detail;
                        }
                        // Fallback to generic JSON parsing
                        const genericContent = plainNoteContent(jsonData);
                        if (!genericContent)
                            return null;
                        return {
                            id: jsonData.SapNote || jsonData.id || noteId,
                            title: jsonData.Title || jsonData.title || jsonData.ShortText || `SAP Note ${noteId}`,
                            summary: jsonData.Summary || jsonData.summary || jsonData.Abstract || 'Note extracted via Playwright',
                            content: genericContent,
                            language: jsonData.Language || 'EN',
                            releaseDate: jsonData.ReleaseDate || jsonData.CreationDate || 'Unknown',
                            component: jsonData.Component,
                            priority: jsonData.Priority,
                            category: jsonData.Category || jsonData.Type,
                            url: `https://launchpad.support.sap.com/#/notes/${noteId}`
                        };
                    }
                }
            }
            catch (htmlJsonError) {
                logger.debug('No JSON found in HTML body either');
            }
            // The Detail endpoint answers JSON; an HTML page is not note content.
            logger.warn(`⚠️ Playwright loaded page but couldn't extract note content`);
            return null;
        }
        catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            logger.error(`❌ Playwright note extraction failed: ${errorMessage}`);
            sessionExpired = isSessionExpiredError(error);
            if (sessionExpired) {
                // Detach only this call's expired browser before awaiting close. Another
                // request may already have created a replacement that must stay usable.
                if (this.browser === callBrowser) {
                    this.browser = null;
                    this.browserContext = null;
                }
                await callBrowser?.close().catch(() => { });
            }
            throw new Error(`Playwright extraction failed: ${errorMessage}`);
        }
        finally {
            // Only close the page, keep the persistent browser alive
            if (page) {
                await page.close().catch(() => { });
            }
            // Save only this call's still-current, non-expired session. A sibling may
            // have closed our browser and started a replacement while this call ran.
            if (!sessionExpired && this.browser === callBrowser)
                await this.savePersistentStorageState();
        }
    }
    /**
     * Parse cookies from token string
     */
    parseCookiesFromToken(token) {
        const cookies = [];
        try {
            // Split by semicolon and parse each cookie
            const cookiePairs = token.split(';');
            for (const pair of cookiePairs) {
                const trimmed = pair.trim();
                if (trimmed && trimmed.includes('=')) {
                    const equalIndex = trimmed.indexOf('=');
                    const name = trimmed.substring(0, equalIndex).trim();
                    let value = trimmed.substring(equalIndex + 1).trim();
                    // Remove surrounding quotes if present
                    if (value.startsWith('"') && value.endsWith('"')) {
                        value = value.slice(1, -1);
                    }
                    // Only add valid cookies with proper names and values
                    if (name && value && name.length > 0 && value.length > 0) {
                        // Skip cookie attributes like Path, Domain, Secure, HttpOnly
                        if (!['path', 'domain', 'secure', 'httponly', 'samesite', 'max-age', 'expires'].includes(name.toLowerCase())) {
                            cookies.push({
                                name: name,
                                value: value,
                                domain: '.sap.com',
                                path: '/'
                            });
                        }
                    }
                }
            }
            logger.debug(`🍪 Parsed ${cookies.length} cookies from token`);
            // Log first few cookie names for debugging
            if (cookies.length > 0) {
                const cookieNames = cookies.slice(0, 5).map(c => c.name).join(', ');
                logger.debug(`🍪 Cookie names: ${cookieNames}${cookies.length > 5 ? '...' : ''}`);
            }
        }
        catch (error) {
            logger.warn(`⚠️ Failed to parse cookies from token: ${error}`);
        }
        return cookies;
    }
    /**
     * Get cached cookies from the token cache file
     */
    /**
     * Get cookies filtered for a specific domain
     * Handles domain matching: .sap.com matches me.sap.com, me.sap.com matches exactly
     */
    async getCookiesForDomain(targetDomain) {
        const allCookies = await this.getCachedCookies();
        return allCookies.filter(c => {
            const cookieDomain = c.domain.startsWith('.') ? c.domain : `.${c.domain}`;
            const target = `.${targetDomain}`;
            // Cookie domain .sap.com matches me.sap.com
            // Cookie domain .me.sap.com matches me.sap.com
            // Cookie domain me.sap.com matches me.sap.com
            return target.endsWith(cookieDomain) || cookieDomain === target;
        });
    }
    async getCachedCookies() {
        try {
            const { readFileSync, existsSync } = await import('fs');
            const tokenCacheFile = this.config.tokenCacheFile;
            if (!existsSync(tokenCacheFile)) {
                logger.debug('No token cache file found');
                return [];
            }
            const tokenCache = JSON.parse(readFileSync(tokenCacheFile, 'utf8'));
            if (tokenCache.cookies && Array.isArray(tokenCache.cookies)) {
                logger.debug(`📄 Found ${tokenCache.cookies.length} cached cookies`);
                return tokenCache.cookies;
            }
            logger.debug('No cookies array found in token cache');
            return [];
        }
        catch (error) {
            logger.warn(`⚠️ Failed to read cached cookies: ${error}`);
            return [];
        }
    }
}
//# sourceMappingURL=sap-notes-api.js.map