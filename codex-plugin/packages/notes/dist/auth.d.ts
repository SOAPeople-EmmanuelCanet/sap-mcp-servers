import { SapWebAuthenticator } from '@marianfoo/sap-mcp-auth';
import type { ServerConfig } from './types.js';
/**
 * Build a SapWebAuthenticator configured for SAP Notes (me.sap.com).
 * Notes logs in directly on the SAP login page, keeps all cookies, and enables
 * the shared-SSO fast path so validated SSO cookies are reused without
 * launching a browser. The persistent-browser note retrieval lives in
 * SapNotesApiClient and only consumes the resulting cookie header.
 */
export declare function createNotesAuthenticator(config: ServerConfig): SapWebAuthenticator;
//# sourceMappingURL=auth.d.ts.map