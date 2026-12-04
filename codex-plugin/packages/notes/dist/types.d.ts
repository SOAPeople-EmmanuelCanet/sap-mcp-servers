export interface ToolResult {
    content: Array<{
        type: 'text' | 'image' | 'resource';
        text?: string;
        data?: string;
        mimeType?: string;
        uri?: string;
    }>;
    isError?: boolean;
}
export interface SapNoteSearchParams {
    q: string;
    lang?: 'EN' | 'DE';
}
export interface SapNoteGetParams {
    id: string;
    lang?: 'EN' | 'DE';
}
export interface SapNote {
    id: string;
    title: string;
    releaseDate: string;
    component?: string;
    priority?: string;
    category?: string;
    language: string;
    summary: string;
    url: string;
}
export interface SapNoteDetail extends SapNote {
    content: string;
}
export type AuthMethod = 'certificate' | 'password' | 'auto';
export interface ServerConfig {
    pfxPath: string;
    pfxPassphrase: string;
    sapUsername?: string;
    sapPassword?: string;
    authMethod: AuthMethod;
    mfaTimeout: number;
    maxJwtAgeH: number;
    headful: boolean;
    logLevel: string;
    tokenCacheFile: string;
    ssoStorageStateFile?: string;
    sapLoginUrl: string;
}
export interface ApiError {
    error: string;
    message: string;
    code?: string;
    statusCode: number;
}
export interface MCPCapabilities {
    tools: {
        search: {
            description: string;
            inputSchema: object;
            examples: Array<SapNoteSearchParams>;
        };
        fetch: {
            description: string;
            inputSchema: object;
            examples: Array<SapNoteGetParams>;
        };
    };
    resources: {
        'note-html': {
            description: string;
            mimeTypes: string[];
        };
    };
}
export declare const SAP_NOTE_SEARCH_SCHEMA: {
    readonly type: 'object';
    readonly properties: {
        readonly q: {
            readonly type: 'string';
            readonly description: 'Query string or Note ID (e.g. "2744792").';
        };
        readonly lang: {
            readonly type: 'string';
            readonly enum: readonly ['EN', 'DE'];
            readonly default: 'EN';
        };
    };
    readonly required: readonly ['q'];
    readonly additionalProperties: false;
};
export declare const SAP_NOTE_GET_SCHEMA: {
    readonly type: 'object';
    readonly properties: {
        readonly id: {
            readonly type: 'string';
            readonly description: 'SAP Note ID';
            readonly pattern: '^[0-9]{6,8}$';
        };
        readonly lang: {
            readonly type: 'string';
            readonly enum: readonly ['EN', 'DE'];
            readonly default: 'EN';
        };
    };
    readonly required: readonly ['id'];
    readonly additionalProperties: false;
};
//# sourceMappingURL=types.d.ts.map