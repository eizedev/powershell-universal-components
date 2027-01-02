/*
 * The entries of the palette. An app hands over a tree (New-UDCommandItem -Items), kbar takes a flat list in which an
 * entry names its parent. What a search found and what the reader used last go the same way.
 */
const text = (value) => (value === undefined || value === null ? "" : String(value));
export const list = (value) => (Array.isArray(value) ? value : [value]).filter((item) => item !== undefined && item !== null);

/** The name of an item: its own, or the text. */
const nameOf = (item) => text(item.name) || text(item.text);

/** The two answers to -ConfirmText. Cancel comes first, so pressing Enter twice does nothing. */
const answers = (texts) => [{ name: "cancel", text: texts.cancel, step: "cancel" }, { name: "confirm", text: texts.confirm, step: "confirm" }];

const detailsOf = (item) => list(item.details).filter((one) => typeof one === "object").map((one) => ({ name: text(one.name), value: text(one.value) }));

/**
 * @param {object[]} items the items as New-UDCommandItem returns them
 * @param {string} source where they come from: "item" for the app's own, "recent", or "found/<name of the source>"
 * @param {{ cancel: string, confirm: string }} texts the answers to a question
 * @returns {object[]} each entry after its parent
 */
export function flatten(items, source, texts, parent = null) {
    const used = new Map();
    return list(items).filter((item) => typeof item === "object" && nameOf(item)).flatMap((item) => {
        const base = `${parent ? parent.id : source}/${nameOf(item)}`;
        const count = (used.get(base) ?? 0) + 1;
        used.set(base, count);
        const children = item.confirmText ? answers(texts) : list(item.items);
        const entry = {
            id: count > 1 ? `${base}#${count}` : base,
            source,
            parent,
            item,
            step: text(item.step),
            name: nameOf(item),
            text: text(item.text) || nameOf(item),
            description: text(item.description),
            details: detailsOf(item),
            question: text(item.confirmText),
            section: parent ? "" : text(item.section),
            keywords: list(item.keywords).map(text),
            shortcut: source === "item" ? text(item.shortcut).split(/\s+/).filter(Boolean) : [],
            // the name of a prop for the app's own entries, a number the server knows for a hit
            script: source === "item" ? text(item.onClick) : "",
            run: source.startsWith("found/") ? text(item.run) : "",
            href: text(item.href),
            copy: text(item.copyText),
            hasItems: children.length > 0
        };
        return [entry, ...flatten(children, source, texts, entry)];
    });
}

/** The entry as kbar takes it, without its keys: useShortcuts.js listens for them. It keeps `entry`, for the row that draws it. */
export const toAction = (entry, perform) => ({
    id: entry.id,
    name: entry.text,
    subtitle: entry.description,
    // kbar splits them at commas
    keywords: entry.keywords.map((word) => word.replaceAll(",", " ")).join(","),
    section: entry.section || undefined,
    parent: entry.parent?.id,
    perform: entry.hasItems ? undefined : () => perform(entry),
    entry
});

const plain = (value) => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Whether an item found for an earlier text still fits what the reader typed since. */
export function stillFits(item, query) {
    const all = plain([item.text, item.name, item.description, ...list(item.keywords), ...detailsOf(item).map((one) => one.value)].map(text).join(" "));
    return plain(query).split(/\s+/).every((word) => all.includes(word));
}
