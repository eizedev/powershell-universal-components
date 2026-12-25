import { safeUrl } from "../../../shared/js/address.js";

/*
 * The pages of a PSU app. PSU's router works below the app's own address (window.baseUrl, such as /shop) and
 * follows the browser's history, so a new entry changes the page without loading the app again.
 */
const base = () => String(window.baseUrl || "").replace(/\/+$/, "");
/** The browser writes a space or an umlaut of an address as %20 or %C3%BC, an app as it is. */
function plain(path) {
    try {
        return decodeURI(path);
    } catch {
        return path;
    }
}
const tidy = (path) => `/${plain(String(path)).split(/[?#]/)[0].replace(/^\/+|\/+$/g, "")}`.toLowerCase();

/** The page the reader is on, without the app's own address: "/orders". */
export function currentPage() {
    const path = window.location.pathname;
    const own = base();
    return tidy(own && `${path}/`.toLowerCase().startsWith(`${own}/`.toLowerCase()) ? path.slice(own.length) : path);
}

/** Whether a step's -Page is the one the reader is on; a step without one is on every page. */
export const isOnPage = (page) => !page || tidy(page) === currentPage();

/** The address of a page inside the app. */
export const addressOf = (page) => `${base()}/${String(page).replace(/^\/+/, "")}`;

/** Opens a page of the app in place. */
export function openPage(page) {
    window.history.pushState({}, "", addressOf(page));
    window.dispatchEvent(new PopStateEvent("popstate", { state: {} }));
}

/** What a checklist item's -Href leads to: a page of the app or a web address, never a script. */
export function linkOf(href) {
    const url = safeUrl(href);
    if (url?.startsWith("/")) return { page: url, address: addressOf(url) };
    return /^https?:/i.test(url ?? "") ? { address: url } : null;
}
