import { addressRule, isPicture } from "../../../shared/js/address.js";

/**
 * The address of a picture or video as the page may load it, or null. Like New-UDImage, a component loads
 * from any web server; with -AllowedUrl only from the app's own server and what it names. A script address
 * (javascript:, data:text/html) is never one.
 * @param {unknown} address
 * @param {string[] | undefined} allowedUrl -AllowedUrl
 * @param {string} base the page's address
 */
export function mediaSource(address, allowedUrl, base) {
    if (typeof address !== "string" || !address.trim()) return null;
    const source = address.trim();
    if (isPicture(source)) return source;
    if (allowedUrl?.length) return addressRule(allowedUrl, base)(source) ? source : null;
    try {
        return /^https?:$/.test(new URL(source, base).protocol) ? source : null;
    } catch {
        return null;
    }
}
