import { addressRule } from "../../../shared/js/address.js";

/** A picture, film or subtitles that are in the text itself: no address, and nothing a browser runs. */
const isInline = (source) => /^data:(?:(?:image|video)\/[a-z0-9.+-]+|text\/vtt)[;,]/i.test(source);

// each blocked address is named once in the browser's console, for the app's author
const named = new Set();
function blocked(source, base) {
    const url = URL.canParse(source, base) ? new URL(source, base) : null;
    // no query, which may hold a token, and no text of a data: address
    const place = url && /^https?:$/.test(url.protocol) ? url.origin + url.pathname : `an address of the kind ${url?.protocol ?? "none"}`;
    if (!named.has(source)) console.warn(`The media module does not load ${place}: it lies neither on the app's own server nor below an entry of -AllowedUrl, or it holds a password or an encoded slash.`);
    named.add(source);
    return null;
}

/**
 * The address of a picture or video as the page may load it, or null. Like New-UDImage, a component loads
 * from any web server; with -AllowedUrl only from the app's own server and what it names. A script address
 * (javascript:, data:text/html) is never one.
 * @param {unknown} address
 * @param {string[] | null | undefined} allowedUrl -AllowedUrl
 * @param {string} base the page's address
 */
export function mediaSource(address, allowedUrl, base) {
    if (typeof address !== "string" || !address.trim()) return null;
    const source = address.trim();
    if (isInline(source)) return source;
    // an empty list allows the app's own server only: a list built from data must not lose its limit
    if (allowedUrl) return addressRule(allowedUrl, base)(source) ? source : blocked(source, base);
    try {
        return /^https?:$/.test(new URL(source, base).protocol) ? source : null;
    } catch {
        return null;
    }
}
