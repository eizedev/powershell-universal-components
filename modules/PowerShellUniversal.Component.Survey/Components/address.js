/*
 * Which web addresses a form may use: the server the app runs on, and what -AllowedUrl names.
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
 * The address rule of one form.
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

const PICTURE = /^data:image\/[a-z0-9.+-]+[;,]/i;

/** The answer of a signature: a picture that is in the text itself, never the address of one. */
export const pictureOnly = (value) => (typeof value === "string" && PICTURE.test(value) ? value : undefined);

/** Whether an image or video may load from an address: the rule, or a picture inside the definition itself. */
export const imageRule = (isAllowed) => (address) => typeof address === "string" && (PICTURE.test(address) || (!address.includes("{") && isAllowed(address)));

/** Whether a frame may load from an address: only YouTube's player, a page of any other server could show anything. */
export const frameRule = (isAllowed) => (address) => typeof address === "string" && /^https:\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/embed\/[\w-]+(?:\?[^#{]*)?$/.test(address) && isAllowed(address);

/** A link to YouTube, as SurveyJS knows it. */
export const isYouTube = (address) => /^(?:https?:\/\/)?(?:(?:www\.|m\.)?youtube\.com|youtu\.be)\//i.test(address);

/** YouTube's address without cookies, which SurveyJS does not know: it would draw it as a picture. */
export const isYouTubeNoCookie = (address) => /^(?:https?:\/\/)?(?:www\.)?youtube-nocookie\.com\//i.test(address);

/** CSS that may load something, also with an escape in the function's name. */
export const CSS_LOADS = /(?:url|image|image-set|src|cross-fade)\s*\(|\\/i;
