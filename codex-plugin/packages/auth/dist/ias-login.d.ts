import type { Page } from 'playwright';
import type { AuthConfig, Logger, ServiceProfile } from './types.js';
export declare function isOnAuthPage(url: string, title: string): boolean;
export declare function isAuthUrl(url: string): boolean;
export declare function performPasswordLogin(page: Page, config: AuthConfig, profile: ServiceProfile, logger: Logger): Promise<void>;
export declare function performCertificateNavigation(page: Page, config: AuthConfig, profile: ServiceProfile, logger: Logger): Promise<void>;
export declare function performInteractiveLogin(page: Page, config: AuthConfig, profile: ServiceProfile, logger: Logger): Promise<void>;
//# sourceMappingURL=ias-login.d.ts.map