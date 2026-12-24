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

// a tour on its way to another page; older ones are left from a page that never came
const FRESH = 60000;

export const saveJourney = (id, index) => writeJson("sessionStorage", keyOf("journey", id), { index, at: Date.now() });
export const endJourney = (id) => writeJson("sessionStorage", keyOf("journey", id), null);

/** The step a tour is on its way to, or null. */
export function readJourney(id) {
    const journey = readJson("sessionStorage", keyOf("journey", id));
    return journey && Number.isInteger(journey.index) && Date.now() - journey.at < FRESH ? journey.index : null;
}
