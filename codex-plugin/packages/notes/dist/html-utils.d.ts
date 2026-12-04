/**
 * Utilities for extracting clean text and structured sections from SAP Note HTML content.
 * SAP Notes use <h3 class="section" id="SectionName"> headers to delimit sections.
 */
export interface NoteSection {
    heading: string;
    content: string;
}
export interface ParsedNoteContent {
    /** Extracted sections (Symptom, Solution, etc.) */
    sections: NoteSection[];
    /** Plain-text rendering of the full note (for LLMs) */
    plainText: string;
}
/**
 * Strip HTML tags and decode entities, producing clean plain text.
 */
export declare function stripHtml(html: string): string;
/**
 * Parse SAP Note HTML content into structured sections.
 * SAP Notes use: <h3 ... id="SectionName">SectionName</h3> followed by content.
 */
export declare function parseNoteSections(html: string): NoteSection[];
/**
 * Parse HTML and return both structured sections and a clean plain-text rendering.
 */
export declare function parseNoteContent(html: string): ParsedNoteContent;
//# sourceMappingURL=html-utils.d.ts.map