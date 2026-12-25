import { useEffect } from "react";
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
