#!/usr/bin/env node
declare class SapRoadmapMcpServer {
    private config;
    private authenticator;
    private roadmapClient;
    private mcpServer;
    private httpServer?;
    private streamableSessions;
    constructor();
    start(): Promise<void>;
    authenticateOnly(): Promise<void>;
    shutdown(): Promise<void>;
    private startStdio;
    private connectTransport;
    private startStreamableHttp;
    private closeRuntimeResources;
    private withAuthRetry;
    private setupTools;
    private normalizeQuery;
    private fetchDetailsForMarkdown;
    private errorResult;
}
export { SapRoadmapMcpServer };
//# sourceMappingURL=mcp-server.d.ts.map