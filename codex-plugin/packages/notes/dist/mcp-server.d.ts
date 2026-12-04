#!/usr/bin/env node
/**
 * SAP Note MCP Server using the MCP SDK
 * This implementation uses enhanced tool descriptions for improved LLM accuracy
 */
declare class SapNoteMcpServer {
    private config;
    private authenticator;
    private sapNotesClient;
    private mcpServer;
    constructor();
    /**
     * Load configuration from environment variables
     */
    private loadConfig;
    /**
     * Execute an API call with automatic auth retry on session expiry.
     * If the call fails with a session/auth error, invalidates the token and retries once.
     */
    private withAuthRetry;
    /**
     * Setup MCP tools using the official SDK
     */
    private setupTools;
    /**
     * Start the MCP server with stdio transport
     */
    start(): Promise<void>;
    /**
     * Graceful shutdown
     */
    shutdown(): Promise<void>;
}
export { SapNoteMcpServer };
//# sourceMappingURL=mcp-server.d.ts.map