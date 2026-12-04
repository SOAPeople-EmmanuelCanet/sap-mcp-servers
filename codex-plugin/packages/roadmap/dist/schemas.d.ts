import { z } from 'zod';
export declare const FilterInputSchema: z.ZodObject<{
    type: z.ZodString;
    id: z.ZodString;
}, z.core.$strip>;
export declare const RoadmapQueryInputSchema: {
    q: z.ZodOptional<z.ZodString>;
    range: z.ZodDefault<z.ZodString>;
    filters: z.ZodDefault<z.ZodArray<z.ZodObject<{
        type: z.ZodString;
        id: z.ZodString;
    }, z.core.$strip>>>;
};
export declare const SearchInputSchema: {
    q: z.ZodOptional<z.ZodString>;
    range: z.ZodDefault<z.ZodString>;
    filters: z.ZodDefault<z.ZodArray<z.ZodObject<{
        type: z.ZodString;
        id: z.ZodString;
    }, z.core.$strip>>>;
    markdown: z.ZodDefault<z.ZodBoolean>;
};
export declare const MarkdownInputSchema: {
    q: z.ZodOptional<z.ZodString>;
    range: z.ZodDefault<z.ZodString>;
    filters: z.ZodDefault<z.ZodArray<z.ZodObject<{
        type: z.ZodString;
        id: z.ZodString;
    }, z.core.$strip>>>;
    includeDetails: z.ZodDefault<z.ZodBoolean>;
};
export declare const DetailInputSchema: {
    id: z.ZodString;
};
//# sourceMappingURL=schemas.d.ts.map