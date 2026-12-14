import React, { useEffect, useRef, useState } from "react";
import { useLatest } from "../../../shared/js/useLatest.js";
import { clampSplit, SPLIT, splitForKey } from "./split.js";

/*
 * The divider between the calendar and the detail panel, as pivotkit-react 0.17.0 has it between
 * table and chart (src/side-by-side.jsx, MIT): a separator (WAI-ARIA window splitter) that a drag
 * moves, and with the focus on it the arrow keys in steps, Home and End to the limits. `split` is the
 * calendar's share in percent; `measure` gives the share as drawn before the first move. Its value is
 * the share of the panel it controls (`panelId`), with the limits and keys of split.js.
 */
export default function Divider({ labels, split, onSplit, measure, panelId }) {
    // before the first move the share is read from the layout, and again when the frame's size changes
    const bar = useRef(null);
    const [drawn, setDrawn] = useState(null);
    const read = useLatest(measure);
    useEffect(() => {
        const body = bar.current?.parentElement;
        if (!body || typeof ResizeObserver !== "function") return undefined;
        const observer = new ResizeObserver(() => setDrawn(read.current()));
        observer.observe(body);
        return () => observer.disconnect();
    }, [read]);
    const now = split ?? drawn ?? measure() ?? SPLIT.max;
    const onPointerDown = (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        const bar = e.currentTarget;
        const body = bar.parentElement;
        bar.setPointerCapture(e.pointerId);
        const move = (m) => {
            const rect = body.getBoundingClientRect();
            if (rect.width > 0) onSplit(clampSplit(((m.clientX - rect.left) / rect.width) * 100));
        };
        const up = () => {
            bar.removeEventListener("pointermove", move);
            bar.removeEventListener("pointerup", up);
            bar.removeEventListener("pointercancel", up);
        };
        bar.addEventListener("pointermove", move);
        bar.addEventListener("pointerup", up);
        bar.addEventListener("pointercancel", up);
    };
    const onKeyDown = (e) => {
        const next = splitForKey(e.key, split ?? measure() ?? now);
        if (next !== null) {
            e.preventDefault();
            onSplit(next);
        }
    };
    return (
        <div ref={bar} className="udec-divider" role="separator" aria-orientation="vertical" aria-label={labels.divider}
            aria-controls={panelId} aria-valuemin={100 - SPLIT.max} aria-valuemax={100 - SPLIT.min} aria-valuenow={100 - now}
            aria-valuetext={labels.dividerValue.replace("{calendar}", now).replace("{panel}", 100 - now)}
            tabIndex={0} onPointerDown={onPointerDown} onKeyDown={onKeyDown} />
    );
}
