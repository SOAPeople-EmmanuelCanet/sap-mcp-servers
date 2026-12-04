import type { FlattenedRoadmapItem, RoadmapFilterGroup, RoadmapInnovationDetail, RoadmapPeriod, RoadmapQuery, RoadmapSearchResponse, ServerConfig } from './types.js';
export declare class SapRoadmapApiClient {
    private config;
    constructor(config: ServerConfig);
    search(query: RoadmapQuery, cookie: string): Promise<RoadmapSearchResponse>;
    filters(query: RoadmapQuery, cookie: string): Promise<RoadmapFilterGroup[]>;
    periods(query: RoadmapQuery, cookie: string): Promise<RoadmapPeriod[]>;
    details(id: string, cookie: string): Promise<RoadmapInnovationDetail>;
    flattenSearchResponse(response: RoadmapSearchResponse): FlattenedRoadmapItem[];
    toMarkdown(response: RoadmapSearchResponse, query: RoadmapQuery, detailsById?: Map<string, RoadmapInnovationDetail>): string;
    private getJson;
    private buildUrl;
}
//# sourceMappingURL=roadmap-api.d.ts.map