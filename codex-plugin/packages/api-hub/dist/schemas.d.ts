import { z } from 'zod';
export declare const KindSchema: z.ZodEnum<{
    api: "api";
    artifact: "artifact";
    cdsview: "cdsview";
    event: "event";
    package: "package";
}>;
export declare const ResourceKindSchema: z.ZodEnum<{
    api: "api";
    artifact: "artifact";
    cdsview: "cdsview";
    event: "event";
}>;
export declare const SpecKindSchema: z.ZodEnum<{
    api: "api";
    artifact: "artifact";
    cdsview: "cdsview";
    event: "event";
}>;
export declare const SpecFormatSchema: z.ZodEnum<{
    edmx: "edmx";
    json: "json";
    raw: "raw";
    yaml: "yaml";
}>;
export declare const SearchInputSchema: {
    q: z.ZodString;
    categoryKey: z.ZodOptional<z.ZodString>;
    artifactType: z.ZodOptional<z.ZodString>;
    top: z.ZodDefault<z.ZodNumber>;
    skip: z.ZodDefault<z.ZodNumber>;
};
export declare const FetchInputSchema: {
    id: z.ZodString;
    kind: z.ZodEnum<{
        api: "api";
        artifact: "artifact";
        cdsview: "cdsview";
        event: "event";
        package: "package";
    }>;
    artifactType: z.ZodOptional<z.ZodString>;
    version: z.ZodOptional<z.ZodString>;
};
export declare const ResourcesInputSchema: {
    id: z.ZodString;
    kind: z.ZodEnum<{
        api: "api";
        artifact: "artifact";
        cdsview: "cdsview";
        event: "event";
    }>;
    artifactType: z.ZodOptional<z.ZodString>;
    version: z.ZodOptional<z.ZodString>;
};
export declare const SpecInputSchema: {
    id: z.ZodString;
    kind: z.ZodEnum<{
        api: "api";
        artifact: "artifact";
        cdsview: "cdsview";
        event: "event";
    }>;
    format: z.ZodEnum<{
        edmx: "edmx";
        json: "json";
        raw: "raw";
        yaml: "yaml";
    }>;
    artifactType: z.ZodOptional<z.ZodString>;
    version: z.ZodOptional<z.ZodString>;
};
export declare const PackageInputSchema: {
    id: z.ZodString;
    includeArtifacts: z.ZodDefault<z.ZodBoolean>;
    top: z.ZodDefault<z.ZodNumber>;
};
//# sourceMappingURL=schemas.d.ts.map