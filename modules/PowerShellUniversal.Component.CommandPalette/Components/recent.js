/*
 * What the reader used last, in the reader's browser. Of an app's own entry only the id is kept, so one the app leaves
 * out today does not come back. A hit with an address is kept as it was, with its source, for signed-in readers only. A
 * hit with a script is not kept: its script belongs to one search. Nor is one that needs a role or asks first: here nobody
 * would check or ask again.
 */
/** The name in the browser's storage. app: the address of the app, since several share one storage. */
export const storageName = (app, id, user) => `udcommandpalette:${app}:${id}${user ? `:${user}` : ""}`;

const isKept = (one) => Boolean(one) && (typeof one.id === "string" || (typeof one.source === "string" && Boolean(one.found) && typeof one.found === "object"));

/** @returns {{ id?: string, source?: string, found?: object }[]} newest first */
export function readRecent(storage, name) {
    try {
        const kept = JSON.parse(storage.getItem(name));
        return Array.isArray(kept) ? kept.filter(isKept) : [];
    } catch {
        return []; // no storage, or something else wrote there
    }
}

const keyOf = (one) => one.id ?? `${one.source}/${one.found.href}`;

/** The list with one more at its front, each once. */
export const withRecent = (kept, one, max) => [one, ...kept.filter((other) => keyOf(other) !== keyOf(one))].slice(0, max);

export function writeRecent(storage, name, kept) {
    try {
        storage.setItem(name, JSON.stringify(kept));
    } catch {
        // a full or a forbidden storage: the palette works without it
    }
}

export function forgetRecent(storage, name) {
    try {
        storage.removeItem(name);
    } catch {
        // no storage, so nothing is in it
    }
}

/**
 * What to keep of an entry, or null.
 * @param {object} entry
 * @param {boolean} signedIn
 * @param {string[]} closed the sources that need a role
 */
export function toKeep(entry, signedIn, closed = []) {
    if (entry.source === "item") return { id: entry.id };
    if (entry.source === "recent") return { source: entry.item.source, found: entry.item };
    if (!signedIn || !entry.href || entry.question || entry.item.restricted || !entry.source.startsWith("found/")) return null;
    const source = entry.source.slice("found/".length);
    if (closed.includes(source)) return null;
    // an address below a hit says little without the hit
    const text = entry.parent ? `${entry.parent.text}: ${entry.text}` : entry.text;
    return { source, found: { text, href: entry.href, icon: entry.item.icon ?? entry.parent?.item.icon, source } };
}
