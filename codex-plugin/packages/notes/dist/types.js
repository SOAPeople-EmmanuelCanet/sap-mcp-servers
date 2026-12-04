// JSON Schema definitions for validation
export const SAP_NOTE_SEARCH_SCHEMA = {
    type: 'object',
    properties: {
        q: { type: 'string', description: 'Query string or Note ID (e.g. "2744792").' },
        lang: { type: 'string', enum: ['EN', 'DE'], default: 'EN' }
    },
    required: ['q'],
    additionalProperties: false
};
export const SAP_NOTE_GET_SCHEMA = {
    type: 'object',
    properties: {
        id: { type: 'string', description: 'SAP Note ID', pattern: '^[0-9]{6,8}$' },
        lang: { type: 'string', enum: ['EN', 'DE'], default: 'EN' }
    },
    required: ['id'],
    additionalProperties: false
};
//# sourceMappingURL=types.js.map