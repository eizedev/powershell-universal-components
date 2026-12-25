import { useEffect, useState } from "react";
import { createHandOver } from "../../../shared/js/handOver.js";
import { useLatest } from "../../../shared/js/useLatest.js";

const handOver = createHandOver();

/**
 * Hands the reader's state over PSU's remount (shared/js/handOver.js).
 * @param {string} id the component id
 * @param {() => object} readState what the next chart must keep, read when this one goes
 * @param {(state: object | null) => void} resume gets it, or null in a chart that starts fresh
 */
export function useRemount(id, readState, resume) {
    const keep = useLatest(readState);
    const restore = useLatest(resume);
    useEffect(() => {
        restore.current(handOver.take(id));
        const state = keep;
        return () => handOver.give(id, state.current());
        // once per mount
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
}

/**
 * A prop that Set-UDGanttData can send. PSU remounts with the props of the command: what was sent before counts
 * until the app sends another value.
 * @returns {[unknown, (value: unknown) => void]} the value that counts, and `keep` for the one from before the remount
 */
export function useKept(prop) {
    const [first] = useState(prop);
    const [kept, setKept] = useState(null);
    return [kept && prop === first ? kept.value : prop, (value) => setKept({ value })];
}
