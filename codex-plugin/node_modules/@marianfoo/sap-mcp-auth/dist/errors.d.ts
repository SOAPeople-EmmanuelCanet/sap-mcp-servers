export declare class AuthenticationError extends Error {
    originalError?: Error;
    constructor(message: string, originalError?: Error);
}
export declare class CertificateLoadError extends Error {
    constructor(certPath: string, originalError: Error);
}
export declare class AuthenticationTimeoutError extends Error {
    constructor(timeoutMs: number);
}
export declare class BrowserNotFoundError extends Error {
    constructor(browserType: string);
}
//# sourceMappingURL=errors.d.ts.map