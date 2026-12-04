import type { AuthConfig, AuthSession, ServiceProfile } from './types.js';
export declare class SapWebAuthenticator {
    private readonly config;
    private readonly profile;
    private authState;
    private sessionPromise;
    private browser;
    private context;
    private page;
    private skipSharedSsoOnce;
    private readonly log;
    constructor(config: AuthConfig, profile: ServiceProfile);
    /**
     * Returns a valid authenticated session, performing login if needed.
     * Single-flight: concurrent callers share one in-progress attempt.
     */
    ensureSession(): Promise<AuthSession>;
    /** Drop cached state (memory + disk) and force a fresh login on next ensureSession(). */
    invalidateAuth(): void;
    /** Force a fresh login (used by HEADFUL "login only" flows to mint shared SSO state). */
    loginOnly(): Promise<AuthSession>;
    destroy(): Promise<void>;
    private performAuth;
    private buildSession;
    private isStateValid;
    private applyState;
    private resolveAuthMethod;
    private prepareClientCertificate;
    private launchBrowser;
    private authenticate;
    private cleanup;
}
//# sourceMappingURL=authenticator.d.ts.map