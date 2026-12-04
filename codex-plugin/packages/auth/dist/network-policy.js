const SAP_FOR_ME_IDENTITY_HOST = 'sapit-forme-prod.authentication.eu11.hana.ondemand.com';
/** Fail closed: browser sessions may communicate only with SAP hosts. */
export function isAllowedSapBrowserUrl(value) {
    try {
        const url = new URL(value);
        const host = url.hostname;
        return url.protocol === 'https:' && !url.username && !url.password &&
            ((host === SAP_FOR_ME_IDENTITY_HOST && !url.port) ||
                host === 'sap.com' || host.endsWith('.sap.com') || host === 'cloud.sap' || host.endsWith('.cloud.sap')) &&
            !decodeURIComponent(url.pathname).toLowerCase().includes('coveo');
    }
    catch {
        return false;
    }
}
export async function protectSapBrowser(context) {
    await context.route('**/*', async (route) => {
        if (!isAllowedSapBrowserUrl(route.request().url()))
            return route.abort('blockedbyclient');
        // Never let Chromium follow an unchecked redirect with the original headers.
        const response = await route.fetch({ maxRedirects: 0 });
        try {
            const location = response.headers()['location'];
            if (location && !isAllowedSapBrowserUrl(new URL(location, route.request().url()).href)) {
                return await route.abort('blockedbyclient');
            }
            await route.fulfill({ response });
        }
        finally {
            await response.dispose();
        }
    });
    // WebSockets have their own routing API and must not bypass the HTTP policy.
    await context.routeWebSocket('**/*', socket => socket.close());
}
//# sourceMappingURL=network-policy.js.map