/*
 * What readers have seen, per app, kind and id. The only place so far is the browser; another one
 * needs the same two functions, and may answer later.
 */
const keyOf = (kind, id, own) => ["psu-tour", window.baseUrl || "", kind, id, own].filter((part) => part !== undefined && part !== null && part !== "").join("|");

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

function nowhere() {
    let kept = null;
    return { read: async () => kept, write: async (value) => void (kept = value) };
}

/** The store of one component: -Storage, and -StorageKey, which keeps people who share a browser apart. */
export const storeOf = (kind, { id, storage, storageKey }) => (storage === "None" ? nowhere() : browser(keyOf(kind, id, storageKey)));

/** A record counts only for the version it was written for. */
export const isCurrent = (record, version) => Boolean(record) && (record.version ?? "") === (version ?? "");

/** Where a tour starts when it starts by itself, or -1: seen in this version, or left without -RepeatUntilFinished. */
export function firstStep(record, { version, repeatUntilFinished }, count) {
    if (!isCurrent(record, version)) return 0;
    if (record.state === "finished" || !repeatUntilFinished) return -1;
    return Number.isInteger(record.step) ? Math.min(Math.max(record.step, 0), count - 1) : 0;
}

/** Whether the reader has dismissed this version of a hint. */
export function isDismissed(record, group, hint) {
    return isCurrent(record, group.version) && Object.hasOwn(record.dismissed ?? {}, hint.name) && record.dismissed[hint.name] === (hint.version ?? "");
}

/** What is done: what the reader did before, and what the app says is done. */
export function doneItems(record, { version, items = [] }) {
    const kept = isCurrent(record, version) ? (record.completed ?? []) : [];
    const known = new Set(items.map((item) => item.name));
    return [...new Set([...kept.filter((name) => known.has(name)), ...items.filter((item) => item.completed).map((item) => item.name)])];
}

// a tour on its way to another page, or whose page PSU is building again; older ones are left from a page that never came
const FRESH = 60000;
const FRESH_REBUILD = 10000;

export const saveJourney = (id, index) => writeJson("sessionStorage", keyOf("journey", id), { index, at: Date.now() });
/** PSU took the page away under a running tour, which goes on only when the same page comes back. */
export const saveRebuild = (id, index, page) => writeJson("sessionStorage", keyOf("journey", id), { index, page, at: Date.now() });
export const endJourney = (id) => writeJson("sessionStorage", keyOf("journey", id), null);

/** The step a tour is on its way to, or null. */
export function readJourney(id, page) {
    const journey = readJson("sessionStorage", keyOf("journey", id));
    if (!journey || !Number.isInteger(journey.index)) return null;
    const isRebuild = journey.page !== undefined;
    if (isRebuild && journey.page !== page) return null;
    return Date.now() - journey.at < (isRebuild ? FRESH_REBUILD : FRESH) ? journey.index : null;
}
