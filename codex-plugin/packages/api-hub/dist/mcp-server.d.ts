#!/usr/bin/env node
declare class SapApiHubMcpServer {
    private config;
    private authenticator;
    private apiHubClient;
    private mcpServer;
    private httpServer?;
    private streamableSessions;
    constructor();
    start(): Promise<void>;
    shutdown(): Promise<void>;
    private startStdio;
    private connectTransport;
    private startStreamableHttp;
    private closeRuntimeResources;
    private withAuthRetry;
    private setupTools;
    private errorResult;
}
export { SapApiHubMcpServer };
//# sourceMappingURL=mcp-server.d.ts.map