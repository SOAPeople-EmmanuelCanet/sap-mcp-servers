/**
 * Whether the login browser may open a window.
 *
 * HEADFUL=true asks for one, which an interactive or MFA login needs. Only an
 * environment that cannot show a window overrides it: a container, CI, or a
 * Linux host with neither DISPLAY nor WAYLAND_DISPLAY. The transport is not a
 * signal: an MCP client always starts this server with stdin as a pipe, and
 * Windows and macOS have no DISPLAY.
 */
export declare function resolveHeadful(env?: NodeJS.ProcessEnv, platform?: NodeJS.Platform): {
    headful: boolean;
    overridden?: string;
};
//# sourceMappingURL=headful.d.ts.map