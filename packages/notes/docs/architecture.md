# Direct SAP Notes access

Search uses the authenticated SAP for Me OData SAPNotes endpoint. Search failures propagate without changing providers. Direct note retrieval and SAP legacy retrieval fallbacks remain available.

The Coveo integration, token acquisition and search-page navigation have been removed. Browser sessions permit HTTPS sap.com and cloud.sap hosts only and reject Coveo bootstrap paths. Service workers and WebSockets are blocked. Browser redirect destinations are checked before forwarding; native note HTTP requests reject redirects and backend requests use maxRedirects: 0. Attachment downloads validate every redirect.

This browser restriction also applies to the shared authentication module used by API Hub and Roadmap. External identity providers and non-SAP resources are blocked, so login flows depending on them may fail. SAP's server-side processing cannot be controlled or verified by this client.

Search endpoint: https://me.sap.com/backend/raw/core/W7LegacyProxyVerticle/odata/sfm/snogwsmynotes/SAPNotes

Detail endpoint: https://me.sap.com/backend/raw/sapnotes/Detail

Validation: npm run build, npm run typecheck, npm run test:unit -w sap-note-search-mcp. Live authentication requires a separate manual check; never use real credentials in regression tests.
