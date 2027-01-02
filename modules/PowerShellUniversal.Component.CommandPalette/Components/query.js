/*
 * What the reader typed, and which sources it asks.
 */
const same = (one, other) => one.toLowerCase() === other.toLowerCase();

/**
 * "srv:web" asks the source with the prefix srv for "web". A colon after anything else is part of the text, such as in a
 * MAC address.
 * @param {string} typed
 * @param {{ name: string, prefix?: string }[]} sources
 * @param {string | null} chosen the name of the source the reader chose from the list
 * @returns {{ text: string, scope: string | null }} scope: the name of the only source to ask
 */
export function readQuery(typed, sources, chosen) {
    const text = typed.trim();
    if (chosen) return { text, scope: chosen };
    const colon = text.indexOf(":");
    const source = colon > 0 ? sources.find((one) => one.prefix && same(one.prefix, text.slice(0, colon).trim())) : null;
    return source ? { text: text.slice(colon + 1).trim(), scope: source.name } : { text, scope: null };
}

/**
 * The text each source should be asked for; a source that is not in it rests.
 * @param {{ sources: object[], query: { text: string, scope: string | null }, minimum: number, prefixOnly: boolean, forced: string }} search
 *   forced: a short text the reader searches anyway
 * @returns {Record<string, string>} by the source's name
 */
export function wantedOf({ sources, query, minimum, prefixOnly, forced }) {
    const wanted = {};
    for (const source of sources) {
        const asked = query.scope ? query.scope === source.name : !prefixOnly && !source.prefixOnly;
        if (asked && query.text && (query.text.length >= (source.minSearchLength ?? minimum) || query.text === forced)) wanted[source.name] = query.text;
    }
    return wanted;
}

/** Whether a source would answer if the reader searched the short text anyway. */
export const isShort = (search) => Boolean(search.query.text) && Object.keys(wantedOf({ ...search, forced: search.query.text })).length > Object.keys(wantedOf(search)).length;
