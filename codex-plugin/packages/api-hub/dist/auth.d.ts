import { SapWebAuthenticator } from '@marianfoo/sap-mcp-auth';
import type { ServerConfig } from './types.js';
/**
 * Build a SapWebAuthenticator configured for the SAP Business Accelerator Hub.
 * The client builds each request header from cookies scoped to its URL.
 */
export declare function createApiHubAuthenticator(config: ServerConfig): SapWebAuthenticator;
//# sourceMappingURL=auth.d.ts.map