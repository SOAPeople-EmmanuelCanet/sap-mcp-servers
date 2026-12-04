export class AuthenticationError extends Error {
    originalError;
    constructor(message, originalError) {
        super(message);
        this.name = 'AuthenticationError';
        this.originalError = originalError;
    }
}
export class CertificateLoadError extends Error {
    constructor(certPath, originalError) {
        super(`Failed to load certificate from ${certPath}: ${originalError.message}`);
        this.name = 'CertificateLoadError';
    }
}
export class AuthenticationTimeoutError extends Error {
    constructor(timeoutMs) {
        super(`Authentication timed out after ${timeoutMs}ms`);
        this.name = 'AuthenticationTimeoutError';
    }
}
export class BrowserNotFoundError extends Error {
    constructor(browserType) {
        super(`Browser ${browserType} not found or not installed`);
        this.name = 'BrowserNotFoundError';
    }
}
//# sourceMappingURL=errors.js.map