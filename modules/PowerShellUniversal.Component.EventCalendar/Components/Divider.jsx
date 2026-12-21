import React, { useEffect, useRef, useState } from "react";
import { clampSplit, SPLIT, splitForKey, splitLimits } from "./split.js";

/** The layout as drawn, in pixels, with the calendar's share in percent; null while the divider is not shown. */
function layoutOf(bar) {
    const body = bar?.parentElement?.getBoundingClientRect();
    const divider = bar?.getBoundingClientRect();
    if (!body?.width || !divider.width) return null;
    return { width: body.width, divider: divider.width, panel: body.right - divider.right, share: ((divider.left - body.left) / body.width) * 100 };
}

/** Where the divider stands and how far it goes in a layout. */
function position(split, layout) {
    if (!layout) return { now: split?.share ?? SPLIT.max, limits: SPLIT };
    const limits = splitLimits(layout, split?.first ?? layout.panel);
    return { now: split ? clampSplit(split.share, limits) : layout.share, limits };
}

/*
 * The divider between the calendar and the detail panel, as pivotkit-react 0.17.0 has it between
 * table and chart (src/side-by-side.jsx, MIT): a separator (WAI-ARIA window splitter) that a drag
 * moves, and with the focus on it the arrow keys in steps, Home and End to the limits. `split` is null
 * before the first move, then the calendar's `share` in percent and `first`, the panel's width in
 * pixels before that move, which the limits include (split.js). Its value is the share of the panel it
 * controls (`panelId`).
 */
export default function Divider({ labels, split, onSplit, panelId }) {
    const bar = useRef(null);
    // the layout as drawn, read again when the frame's size changes
    const [drawn, setDrawn] = useState(null);
    useEffect(() => {
        const body = bar.current?.parentElement;
        if (!body || typeof ResizeObserver !== "function") return undefined;
        const observer = new ResizeObserver(() => setDrawn(layoutOf(bar.current)));
        observer.observe(body);
        return () => observer.disconnect();
    }, []);
    const { now, limits } = position(split, drawn);
    const onPointerDown = (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        const bar = e.currentTarget;
        const start = layoutOf(bar);
        if (!start) return;
        bar.setPointerCapture(e.pointerId);
        const first = split?.first ?? start.panel;
        // from the point the reader took the divider at, so it does not jump to the pointer
        const move = (m) => {
            const layout = layoutOf(bar);
            if (layout) onSplit({ share: clampSplit(start.share + ((m.clientX - e.clientX) / layout.width) * 100, splitLimits(layout, first)), first });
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
        const layout = layoutOf(e.currentTarget);
        if (!layout) return;
        const at = position(split, layout);
        const share = splitForKey(e.key, at.now, at.limits);
        if (share !== null) {
            e.preventDefault();
            onSplit({ share, first: split?.first ?? layout.panel });
        }
    };
    const calendar = Math.round(now);
    return (
        <div ref={bar} className="udec-divider" role="separator" aria-orientation="vertical" aria-label={labels.divider}
            aria-controls={panelId} aria-valuemin={100 - Math.round(limits.max)} aria-valuemax={100 - Math.round(limits.min)} aria-valuenow={100 - calendar}
            aria-valuetext={labels.dividerValue.replace("{calendar}", calendar).replace("{panel}", 100 - calendar)}
            tabIndex={0} onPointerDown={onPointerDown} onKeyDown={onKeyDown} />
    );
}
