import { z } from 'zod';
/**
 * ============================================
 * SAP NOTE SCHEMAS
 * ============================================
 *
 * Tool names: "search" and "fetch"
 * Zod schemas with descriptions for MCP SDK tool registration.
 */
/**
 * Input schema for the "search" tool
 */
export declare const NoteSearchInputSchema: {
    q: z.ZodString;
    lang: z.ZodDefault<z.ZodEnum<{
        DE: "DE";
        EN: "EN";
    }>>;
};
export declare const NoteSearchInputMcpSchema: z.ZodObject<{
    q: z.ZodString;
    lang: z.ZodDefault<z.ZodEnum<{
        DE: "DE";
        EN: "EN";
    }>>;
}, z.core.$strip>;
/**
 * Output schema — single search result
 */
export declare const NoteSearchResultSchema: {
    id: z.ZodString;
    title: z.ZodString;
    summary: z.ZodString;
    component: z.ZodNullable<z.ZodString>;
    releaseDate: z.ZodString;
    language: z.ZodString;
    url: z.ZodString;
};
/**
 * Output schema — complete search response
 */
export declare const NoteSearchOutputSchema: {
    totalResults: z.ZodNumber;
    query: z.ZodString;
    results: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        summary: z.ZodString;
        component: z.ZodNullable<z.ZodString>;
        releaseDate: z.ZodString;
        language: z.ZodString;
        url: z.ZodString;
    }, z.core.$strip>>;
};
export declare const NoteSearchOutputMcpSchema: z.ZodObject<{
    totalResults: z.ZodNumber;
    query: z.ZodString;
    results: z.ZodArray<z.ZodObject<{
        id: z.ZodString;
        title: z.ZodString;
        summary: z.ZodString;
        component: z.ZodNullable<z.ZodString>;
        releaseDate: z.ZodString;
        language: z.ZodString;
        url: z.ZodString;
    }, z.core.$strip>>;
}, z.core.$strip>;
/**
 * Input schema for the "fetch" tool
 */
export declare const NoteGetInputSchema: {
    id: z.ZodString;
    lang: z.ZodDefault<z.ZodEnum<{
        DE: "DE";
        EN: "EN";
    }>>;
    includeCorrections: z.ZodDefault<z.ZodBoolean>;
};
export declare const NoteGetInputMcpSchema: z.ZodObject<{
    id: z.ZodString;
    lang: z.ZodDefault<z.ZodEnum<{
        DE: "DE";
        EN: "EN";
    }>>;
    includeCorrections: z.ZodDefault<z.ZodBoolean>;
}, z.core.$strip>;
/**
 * Output schema for the "fetch" tool
 */
export declare const NoteGetOutputSchema: {
    id: z.ZodString;
    title: z.ZodString;
    summary: z.ZodString;
    component: z.ZodNullable<z.ZodString>;
    componentText: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    priority: z.ZodNullable<z.ZodString>;
    category: z.ZodNullable<z.ZodString>;
    version: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    status: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    releaseDate: z.ZodString;
    language: z.ZodString;
    url: z.ZodString;
    content: z.ZodString;
    validity: z.ZodOptional<z.ZodArray<z.ZodObject<{
        softwareComponent: z.ZodString;
        versionFrom: z.ZodString;
        versionTo: z.ZodString;
    }, z.core.$strip>>>;
    supportPackages: z.ZodOptional<z.ZodArray<z.ZodObject<{
        softwareComponent: z.ZodString;
        name: z.ZodString;
        level: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    supportPackagePatches: z.ZodOptional<z.ZodArray<z.ZodObject<{
        softwareComponent: z.ZodString;
        name: z.ZodString;
        level: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    references: z.ZodOptional<z.ZodObject<{
        referencesTo: z.ZodOptional<z.ZodArray<z.ZodObject<{
            noteNumber: z.ZodString;
            title: z.ZodString;
            noteType: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>>;
        referencedBy: z.ZodOptional<z.ZodArray<z.ZodObject<{
            noteNumber: z.ZodString;
            title: z.ZodString;
            noteType: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>>;
    }, z.core.$strip>>;
    prerequisites: z.ZodOptional<z.ZodArray<z.ZodObject<{
        noteNumber: z.ZodString;
        title: z.ZodString;
    }, z.core.$strip>>>;
    sideEffects: z.ZodOptional<z.ZodObject<{
        causing: z.ZodOptional<z.ZodArray<z.ZodObject<{
            noteNumber: z.ZodString;
            title: z.ZodString;
        }, z.core.$strip>>>;
        solving: z.ZodOptional<z.ZodArray<z.ZodObject<{
            noteNumber: z.ZodString;
            title: z.ZodString;
        }, z.core.$strip>>>;
    }, z.core.$strip>>;
    correctionsInfo: z.ZodOptional<z.ZodObject<{
        totalCorrections: z.ZodOptional<z.ZodNumber>;
        totalManualActivities: z.ZodOptional<z.ZodNumber>;
        totalPrerequisites: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    correctionsSummary: z.ZodOptional<z.ZodArray<z.ZodObject<{
        softwareComponent: z.ZodString;
        pakId: z.ZodString;
        count: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>>;
    correctionDetails: z.ZodOptional<z.ZodArray<z.ZodObject<{
        softwareComponent: z.ZodString;
        versionFrom: z.ZodString;
        versionTo: z.ZodString;
        sapNotesNumber: z.ZodString;
        sapNotesTitle: z.ZodString;
        objects: z.ZodOptional<z.ZodArray<z.ZodObject<{
            objectName: z.ZodString;
            objectType: z.ZodString;
        }, z.core.$strip>>>;
        prerequisites: z.ZodOptional<z.ZodArray<z.ZodObject<{
            noteNumber: z.ZodString;
            title: z.ZodString;
        }, z.core.$strip>>>;
        downloadUrl: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    manualActions: z.ZodOptional<z.ZodString>;
    attachments: z.ZodOptional<z.ZodArray<z.ZodObject<{
        filename: z.ZodString;
        url: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    downloadUrl: z.ZodOptional<z.ZodString>;
};
export declare const NoteGetOutputMcpSchema: z.ZodObject<{
    id: z.ZodString;
    title: z.ZodString;
    summary: z.ZodString;
    component: z.ZodNullable<z.ZodString>;
    componentText: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    priority: z.ZodNullable<z.ZodString>;
    category: z.ZodNullable<z.ZodString>;
    version: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    status: z.ZodOptional<z.ZodNullable<z.ZodString>>;
    releaseDate: z.ZodString;
    language: z.ZodString;
    url: z.ZodString;
    content: z.ZodString;
    validity: z.ZodOptional<z.ZodArray<z.ZodObject<{
        softwareComponent: z.ZodString;
        versionFrom: z.ZodString;
        versionTo: z.ZodString;
    }, z.core.$strip>>>;
    supportPackages: z.ZodOptional<z.ZodArray<z.ZodObject<{
        softwareComponent: z.ZodString;
        name: z.ZodString;
        level: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    supportPackagePatches: z.ZodOptional<z.ZodArray<z.ZodObject<{
        softwareComponent: z.ZodString;
        name: z.ZodString;
        level: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    references: z.ZodOptional<z.ZodObject<{
        referencesTo: z.ZodOptional<z.ZodArray<z.ZodObject<{
            noteNumber: z.ZodString;
            title: z.ZodString;
            noteType: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>>;
        referencedBy: z.ZodOptional<z.ZodArray<z.ZodObject<{
            noteNumber: z.ZodString;
            title: z.ZodString;
            noteType: z.ZodOptional<z.ZodString>;
        }, z.core.$strip>>>;
    }, z.core.$strip>>;
    prerequisites: z.ZodOptional<z.ZodArray<z.ZodObject<{
        noteNumber: z.ZodString;
        title: z.ZodString;
    }, z.core.$strip>>>;
    sideEffects: z.ZodOptional<z.ZodObject<{
        causing: z.ZodOptional<z.ZodArray<z.ZodObject<{
            noteNumber: z.ZodString;
            title: z.ZodString;
        }, z.core.$strip>>>;
        solving: z.ZodOptional<z.ZodArray<z.ZodObject<{
            noteNumber: z.ZodString;
            title: z.ZodString;
        }, z.core.$strip>>>;
    }, z.core.$strip>>;
    correctionsInfo: z.ZodOptional<z.ZodObject<{
        totalCorrections: z.ZodOptional<z.ZodNumber>;
        totalManualActivities: z.ZodOptional<z.ZodNumber>;
        totalPrerequisites: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>;
    correctionsSummary: z.ZodOptional<z.ZodArray<z.ZodObject<{
        softwareComponent: z.ZodString;
        pakId: z.ZodString;
        count: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strip>>>;
    correctionDetails: z.ZodOptional<z.ZodArray<z.ZodObject<{
        softwareComponent: z.ZodString;
        versionFrom: z.ZodString;
        versionTo: z.ZodString;
        sapNotesNumber: z.ZodString;
        sapNotesTitle: z.ZodString;
        objects: z.ZodOptional<z.ZodArray<z.ZodObject<{
            objectName: z.ZodString;
            objectType: z.ZodString;
        }, z.core.$strip>>>;
        prerequisites: z.ZodOptional<z.ZodArray<z.ZodObject<{
            noteNumber: z.ZodString;
            title: z.ZodString;
        }, z.core.$strip>>>;
        downloadUrl: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    manualActions: z.ZodOptional<z.ZodString>;
    attachments: z.ZodOptional<z.ZodArray<z.ZodObject<{
        filename: z.ZodString;
        url: z.ZodOptional<z.ZodString>;
    }, z.core.$strip>>>;
    downloadUrl: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const SAP_NOTE_SEARCH_DESCRIPTION = "Search the SAP Knowledge Base for SAP Notes \u2014 official articles documenting bugs, fixes, patches, corrections, security vulnerabilities, and known issues.\n\nUSE WHEN the user mentions errors, bugs, fixes, patches, dumps, unexpected behavior, or references a specific SAP Note number.\n\nDO NOT USE for \"how to configure/set up\" questions (use sap_help_search), tutorials, or general \"what is\" questions.\n\nWORKFLOW:\n1. search(q=\"OData 415 error CAP\") \u2192 ranked results\n2. fetch(id=\"2744792\") \u2192 full content with solution\n3. Synthesize answer\n\nQUERY TIPS \u2014 be specific:\n  Good: \"error 415 CAP action\", \"CX_SY_ZERODIVIDE ABAP\", \"S/4HANA migration performance\"\n  Bad: \"SAP problem\", \"not working\", \"help\"";
export declare const SAP_NOTE_GET_DESCRIPTION = "Fetch the complete content and metadata of a specific SAP Note by its ID. Returns the full note text (Symptom, Solution, Affected Releases), plus enriched metadata: validity ranges, support packages, references, prerequisites, side effects, correction instruction summaries, and attachments.\n\nSet includeCorrections=true to also retrieve detailed correction instructions via an additional OData call \u2014 this lists every affected ABAP object (TADIR entries) and per-correction prerequisites. Adds a few seconds; use when the user asks about SNOTE corrections, patching, or which objects are changed.\n\nUSE AFTER search() returns relevant note IDs. Fetch only the top 2-3 results, not all.\n\nPARAMETER: id \u2014 alphanumeric Note ID only (e.g. \"2744792\"). Strip any \"Note\" or \"SAP Note\" prefix.";
/**
 * Input schema for the "fetch_attachment" tool
 */
export declare const NoteAttachmentInputSchema: {
    url: z.ZodString;
    outputDir: z.ZodOptional<z.ZodString>;
    filename: z.ZodOptional<z.ZodString>;
};
/**
 * Output schema for the "fetch_attachment" tool
 */
export declare const NoteAttachmentOutputSchema: {
    path: z.ZodString;
    filename: z.ZodString;
    contentType: z.ZodString;
    bytes: z.ZodNumber;
    sha256: z.ZodString;
};
export declare const NoteAttachmentInputMcpSchema: z.ZodObject<{
    url: z.ZodString;
    outputDir: z.ZodOptional<z.ZodString>;
    filename: z.ZodOptional<z.ZodString>;
}, z.core.$strip>;
export declare const NoteAttachmentOutputMcpSchema: z.ZodObject<{
    path: z.ZodString;
    filename: z.ZodString;
    contentType: z.ZodString;
    bytes: z.ZodNumber;
    sha256: z.ZodString;
}, z.core.$strip>;
export declare const SAP_NOTE_ATTACHMENT_DESCRIPTION = "Download a file attached to an SAP Note and save it to the local filesystem (stdio only).\n\nUSE AFTER fetch() returns an \"attachments\" array \u2014 pass one of those URLs verbatim. Attachments are the screenshots, PDFs, spreadsheets and archives referenced by a Note's text; the Note body often points at them with placeholders such as [image.png].\n\nReturns the saved path, content type, byte size and SHA-256. Only SAP document hosts are accepted, including redirects. Existing files are never overwritten. Downloads are limited to 100 MiB and 60 seconds.\n\nNOTE: an unauthenticated or expired session returns HTTP 200 with a small HTML login stub rather than an error. This tool detects that and fails instead of silently saving the stub \u2014 so a successful result means real file bytes.";
export type NoteSearchInput = z.infer<z.ZodObject<typeof NoteSearchInputSchema>>;
export type NoteSearchOutput = z.infer<z.ZodObject<typeof NoteSearchOutputSchema>>;
export type NoteSearchResult = z.infer<z.ZodObject<typeof NoteSearchResultSchema>>;
export type NoteGetInput = z.infer<z.ZodObject<typeof NoteGetInputSchema>>;
export type NoteGetOutput = z.infer<z.ZodObject<typeof NoteGetOutputSchema>>;
export type NoteAttachmentInput = z.infer<z.ZodObject<typeof NoteAttachmentInputSchema>>;
export type NoteAttachmentOutput = z.infer<z.ZodObject<typeof NoteAttachmentOutputSchema>>;
//# sourceMappingURL=sap-notes.d.ts.map