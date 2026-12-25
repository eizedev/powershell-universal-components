/*
 * Which web addresses a component may load from or link to. PowerShell and the data behind it name them,
 * so each one is checked before the browser gets it.
 */

/** An address as the browser would open it, or null when it is none. */
function resolve(address, base) {
    try {
        return new URL(String(address), base);
    } catch {
        return null;
    }
}

/** Whether `url` lies below `allowed`: same origin, and the path the same or inside that folder. */
function isBelow(url, allowed) {
    if (url.origin !== allowed.origin) return false;
    const folder = allowed.pathname.endsWith("/") ? allowed.pathname : `${allowed.pathname}/`;
    // an encoded slash or dot could leave the folder on servers that decode it first
    return url.pathname === allowed.pathname || (url.pathname.startsWith(folder) && !/%2e|%2f|%5c/i.test(url.pathname));
}

/**
 * The address rule of one component: the server the app runs on, and what -AllowedUrl names.
 * @param {string[]} allowedUrl -AllowedUrl
 * @param {string} base the page's address
 * @returns {(address: string) => boolean}
 */
export function addressRule(allowedUrl, base) {
    const own = resolve(base, undefined);
    const allowed = (Array.isArray(allowedUrl) ? allowedUrl : [allowedUrl]).map((a) => a && resolve(a, undefined)).filter(Boolean);
    return (address) => {
        const url = resolve(address, base);
        // the origins below would refuse other protocols too; this one says so in one place
        if (!url || !/^https?:$/.test(url.protocol) || url.username || url.password) return false;
        return url.origin === own.origin || allowed.some((a) => isBelow(url, a));
    };
}

/** A picture that is in the text itself. */
export const isPicture = (address) => typeof address === "string" && /^data:image\/[a-z0-9.+-]+[;,]/i.test(address);

/**
 * A link target a component may open: an app path ("/ops/assets/SRV1", not "//host"), or an http(s) or
 * mailto address. Everything else (javascript:, data:, relative tricks) is refused with null, also an
 * address with control characters: browsers drop tabs and line breaks, so "/\t/host" would open //host.
 * @param {unknown} url
 */
export function safeUrl(url) {
    if (typeof url !== "string") return null;
    const u = url.trim();
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001f\u007f]/.test(u)) return null;
    if (/^\/(?![/\\])/.test(u)) return u;
    return /^(https?:\/\/|mailto:)/i.test(u) ? u : null;
}
