import type { Cookie } from 'playwright';
import type { ApiHubCategory, ApiHubSearchResponse, FetchInput, PackageInput, RawResponse, ResourcesInput, SearchInput, ServerConfig, SpecInput } from './types.js';
export declare class SapApiHubClient {
    private config;
    constructor(config: ServerConfig);
    validateSession(cookies: readonly Cookie[] | undefined): Promise<boolean>;
    categories(cookies: readonly Cookie[]): Promise<{
        categories: ApiHubCategory[];
        raw: unknown;
    }>;
    search(input: SearchInput, cookies: readonly Cookie[]): Promise<ApiHubSearchResponse>;
    fetch(input: FetchInput, cookies: readonly Cookie[]): Promise<unknown>;
    resources(input: ResourcesInput, cookies: readonly Cookie[]): Promise<unknown>;
    spec(input: SpecInput, cookies: readonly Cookie[]): Promise<RawResponse>;
    fetchPackage(input: PackageInput, cookies: readonly Cookie[]): Promise<unknown>;
    private fetchApi;
    private fetchEvent;
    private fetchCdsView;
    private fetchGenericArtifact;
    private fetchCdsValue;
    private fetchGenericArtifactValue;
    private fetchEventVersions;
    private resolveEventVersion;
    private getApiSpecJson;
    private getEventSpecJson;
    private getApiSpecRaw;
    private getEventSpecRaw;
    private getJson;
    private getRaw;
}
//# sourceMappingURL=api-hub-client.d.ts.map