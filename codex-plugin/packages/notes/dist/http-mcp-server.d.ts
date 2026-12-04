/**
 * SAP Note MCP HTTP Server using the MCP SDK
 * Uses StreamableHTTPServerTransport in stateless mode.
 * A fresh McpServer is created per request to avoid connect() collisions.
 */
declare class HttpSapNoteMcpServer {
    private config;
    private authenticator;
    private sapNotesClient;
    private app;
    private server;
    constructor();
    /**
     * Load configuration from environment variables
     */
    private loadConfig;
    /**
     * Setup Express middleware
     */
    private setupMiddleware;
    /**
     * Simple bearer token authentication middleware
     */
    private authMiddleware;
    /**
     * Execute an API call with automatic auth retry on session expiry.
     */
    private withAuthRetry;
    /**
     * Create a fresh McpServer instance with all tools registered.
     * Called per-request in stateless mode so connect() is always on a new server.
     */
    private createMcpServer;
    /**
     * Setup Express routes
     */
    private setupRoutes;
    /**
     * Start the HTTP server
     */
    start(): Promise<void>;
    /**
     * Stop the HTTP server
     */
    stop(): Promise<void>;
    /**
     * Graceful shutdown
     */
    shutdown(): Promise<void>;
}
export { HttpSapNoteMcpServer };
//# sourceMappingURL=http-mcp-server.d.ts.map