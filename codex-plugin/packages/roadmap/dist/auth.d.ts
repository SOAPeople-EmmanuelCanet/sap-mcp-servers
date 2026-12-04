import { SapWebAuthenticator } from '@marianfoo/sap-mcp-auth';
import type { ServerConfig } from './types.js';
/**
 * Build a SapWebAuthenticator configured for SAP Road Map Explorer.
 * Road Map mints app-specific cookies on roadmaps.sap.com, scopes the session
 * cookie header to that origin, and validates sessions against the Road Map API.
 */
export declare function createRoadmapAuthenticator(config: ServerConfig): SapWebAuthenticator;
//# sourceMappingURL=auth.d.ts.map