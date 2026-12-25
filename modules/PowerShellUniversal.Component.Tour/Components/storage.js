/*
 * What readers have seen, per app, kind and id. The only place so far is the browser; another one
 * needs the same two functions, and may answer later.
 */
const keyOf = (kind, { id, storageKey }) => ["psu-tour", window.baseUrl || "", kind, id, storageKey]
    .filter((part) => part !== undefined && part !== null && part !== "")
    // "a|b" is another id than "a" with the key "b"
    .map((part) => String(part).replace(/[%|]/g, encodeURIComponent)).join("|");

function readJson(area, key) {
    try {
        return JSON.parse(window[area].getItem(key));
    } catch {
        // the browser refuses storage, or the text is no longer ours: like nothing stored
        return null;
    }
}

function writeJson(area, key, value) {
    try {
        if (value === null) window[area].removeItem(key);
        else window[area].setItem(key, JSON.stringify(value));
    } catch {
        // without storage the tour still works, it only comes again
    }
}

const browser = (key) => ({ read: async () => readJson("localStorage", key), write: async (value) => writeJson("localStorage", key, value) });

/** Until the page is loaded again. PSU mounts components again and runs the bundle more than once, so it hangs at the window. */
function memory(key) {
    const kept = (window.__psuTourMemory ??= new Map());
    return { read: async () => kept.get(key) ?? null, write: async (value) => void kept.set(key, value) };
}

/** The store of one component: -Storage, and -StorageKey, which keeps people who share a browser apart. */
export const storeOf = (kind, props) => (props.storage === "None" ? memory : browser)(keyOf(kind, props));

/** A record counts only for the version it was written for. */
export const isCurrent = (record, version) => Boolean(record) && (record.version ?? "") === (version ?? "");

/** Where a tour starts when it starts by itself, or -1: seen in this version, or left without -RepeatUntilFinished. */
export function firstStep(record, { version, repeatUntilFinished, steps = [] }) {
    if (!isCurrent(record, version)) return 0;
    if (record.state === "finished" || !repeatUntilFinished) return -1;
    // by its name, for the app may have put a step before it
    const named = record.name ? steps.findIndex((step) => step.name === record.name) : -1;
    if (named >= 0) return named;
    return Number.isInteger(record.step) ? Math.min(Math.max(record.step, 0), steps.length - 1) : 0;
}

/** Whether the reader has dismissed this version of a hint. */
export function isDismissed(record, group, hint) {
    return isCurrent(record, group.version) && Object.hasOwn(record.dismissed ?? {}, hint.name) && record.dismissed[hint.name] === (hint.version ?? "");
}

/** What is done: what the reader did before, and what the app says is done. */
export function doneItems(record, { version, items = [] }) {
    const kept = isCurrent(record, version) && Array.isArray(record.completed) ? record.completed : [];
    const known = new Set(items.map((item) => item.name));
    return [...new Set([...kept.filter((name) => known.has(name)), ...items.filter((item) => item.completed).map((item) => item.name)])];
}

// The tour is its props, of which -Id and -StorageKey count: a tour on its way to another page, or whose page PSU is building again; older ones are left from a page that never came
const FRESH = 60000;
const FRESH_REBUILD = 10000;

/** `isNew`: the app has not heard yet that the tour starts. */
export const saveJourney = (tour, index, isNew = false) => writeJson("sessionStorage", keyOf("journey", tour), { index, isNew, at: Date.now() });
/** PSU took the page away under a running tour, which goes on only when the same page comes back. */
export const saveRebuild = (tour, index, page) => writeJson("sessionStorage", keyOf("journey", tour), { index, page, at: Date.now() });
export const endJourney = (tour) => writeJson("sessionStorage", keyOf("journey", tour), null);

/** Where a tour is on its way to, { index, isNew }, or null. */
export function readJourney(tour, page) {
    const journey = readJson("sessionStorage", keyOf("journey", tour));
    if (!journey || !Number.isInteger(journey.index)) return null;
    const isRebuild = journey.page !== undefined;
    if (isRebuild && journey.page !== page) return null;
    return Date.now() - journey.at < (isRebuild ? FRESH_REBUILD : FRESH) ? { index: journey.index, isNew: Boolean(journey.isNew) } : null;
}
