import { addressRule } from "../../../shared/js/address.js";

// eslint-disable-next-line no-control-regex
const FILM_START = /^(?:[^]{4}(?:ftyp|moov|mdat|wide|free|skip)|\x1aE\xdf\xa3|OggS)/;

/** A film in the text itself, known by its first bytes (MP4, WebM, Ogg): browsers do not go by the type it names. */
function isInlineFilm(source) {
    if (!/^data:video\/[^,]*;base64,/i.test(source)) return false;
    const start = source.slice(source.indexOf(",") + 1).slice(0, 200).replace(/\s/g, "").slice(0, 16);
    return /^[a-z0-9+/]{16}$/i.test(start) && FILM_START.test(atob(start));
}

/** A picture, film or subtitles that are in the text itself: no address, and nothing a browser runs. */
const isInline = (source) => /^data:(?:image\/[a-z0-9.+-]+|text\/vtt)[;,]/i.test(source) || isInlineFilm(source);

// each blocked address is named once in the browser's console, for the app's author
const named = new Set();
function blocked(source, base) {
    const url = URL.canParse(source, base) ? new URL(source, base) : null;
    // no query, which may hold a token, and no text of a data: address
    const place = url && /^https?:$/.test(url.protocol) ? url.origin + url.pathname : `an address of the kind ${url?.protocol ?? "none"}`;
    if (!named.has(source)) console.warn(`The media module does not load ${place}: it lies neither on the app's own server nor below an entry of -AllowedUrl, or it holds a password, an encoded slash or a line break.`);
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

/** The address of a film, as mediaSource; one in the text itself has to be a film and not a picture. */
export function filmSource(address, allowedUrl, base) {
    const source = mediaSource(address, allowedUrl, base);
    return source && /^data:/i.test(source) && !isInlineFilm(source) ? null : source;
}
