function write(prefix, message, args) {
    const suffix = args.length ? ` ${args.map(a => (typeof a === 'string' ? a : safeJson(a))).join(' ')}` : '';
    const time = new Date().toISOString().substring(11, 19);
    process.stderr.write(`[${time}] ${prefix}${message}${suffix}\n`);
}
function safeJson(value) {
    try {
        return JSON.stringify(value);
    }
    catch {
        return String(value);
    }
}
/** Stderr fallback logger used when the host does not inject one. */
export const defaultLogger = {
    warn: (message, ...args) => write('', message, args),
    error: (message, ...args) => write('ERROR: ', message, args),
    info: (message, ...args) => write('INFO: ', message, args),
    debug: () => { }
};
//# sourceMappingURL=logger.js.map