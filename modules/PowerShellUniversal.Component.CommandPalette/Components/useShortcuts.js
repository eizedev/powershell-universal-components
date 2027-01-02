import { useEffect } from "react";
import tinykeys from "kbar/lib/tinykeys.js";
import utils from "kbar/lib/utils.js";
import { useLatest } from "../../../shared/js/useLatest.js";

// both are CommonJS files, whose exports an ES module gets as its default
const listen = tinykeys.default;
const { shouldRejectKeystrokes } = utils;

/**
 * Listens for the keys of the app's entries, such as g and then s, while the palette is closed. kbar can do it too, but
 * with a fixed time between the keys, so the entries reach it without them. The reading of the keys is kbar's own.
 * @param {object[]} entries
 * @param {boolean} open
 * @param {number} delay how long the reader may take between two keys, in milliseconds
 * @param {(entry: object) => void} run
 */
export function useShortcuts(entries, open, delay, run) {
    const latest = useLatest(run);
    useEffect(() => {
        if (open) return undefined;
        // one key press belongs to one entry. The longest first: after g s, an entry with s alone stays quiet
        const handled = new WeakSet();
        const known = entries.filter((entry) => entry.shortcut.length).sort((a, b) => b.shortcut.join(" ").length - a.shortcut.join(" ").length);
        return listen(window, Object.fromEntries(known.map((entry) => [entry.shortcut.join(" "), (event) => {
            if (handled.has(event) || shouldRejectKeystrokes()) return;
            handled.add(event);
            event.preventDefault();
            latest.current(entry);
        }])), { timeout: delay });
    }, [entries, open, delay, latest]);
}
