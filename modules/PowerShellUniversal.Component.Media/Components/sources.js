import { addressRule } from "../../../shared/js/address.js";

/** A picture or subtitles that are in the text itself: no address, and nothing a browser runs. */
const isInline = (source) => /^data:(?:image\/[a-z0-9.+-]+|text\/vtt)[;,]/i.test(source);
const isInlineFilm = (source) => /^data:video\/[a-z0-9.+-]+[;,]/i.test(source);

// each blocked address is named once in the browser's console, for the app's author
const named = new Set();
function blocked(source, base) {
    const url = URL.canParse(source, base) ? new URL(source, base) : null;
    // no query, which may hold a token, and no text of a data: address
    const place = url && /^https?:$/.test(url.protocol) ? url.origin + url.pathname : `an address of the kind ${url?.protocol ?? "none"}`;
    if (!named.has(source)) console.warn(`The media module does not load ${place}: it lies neither on the app's own server nor below an entry of -AllowedUrl, or it holds a password, an encoded slash or a line break, or a film is in the text itself.`);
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
    // a film can name other servers, whatever type its text gives, so -AllowedUrl leaves none that is in the text itself
    if (isInline(source) || (isInlineFilm(source) && !allowedUrl)) return source;
    // browsers drop tabs and line breaks from an address, so it would not be the one checked here
    // eslint-disable-next-line no-control-regex
    if (/[\u0000-\u001f\u007f]/.test(source)) return allowedUrl ? blocked(source, base) : null;
    // an empty list allows the app's own server only: a list built from data must not lose its limit
    if (allowedUrl) return addressRule(allowedUrl, base)(source) ? source : blocked(source, base);
    try {
        return /^https?:$/.test(new URL(source, base).protocol) ? source : null;
    } catch {
        return null;
    }
}

/** The address of a film, as mediaSource: a picture or subtitles in the text itself are none. */
export function filmSource(address, allowedUrl, base) {
    const source = mediaSource(address, allowedUrl, base);
    return source && isInline(source) ? null : source;
}
