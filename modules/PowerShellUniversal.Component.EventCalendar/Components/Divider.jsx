import React, { useEffect, useRef, useState } from "react";
import { clampSplit, moveTo, shareOf, SPLIT, splitForKey, splitLimits } from "./split.js";

/** The layout as drawn, in pixels, with the panel's share in percent; null while the divider is not shown. */
function layoutOf(bar) {
    const body = bar?.parentElement;
    const width = body?.getBoundingClientRect().width;
    const divider = bar?.getBoundingClientRect().width;
    if (!width || !divider) return null;
    const panel = bar.nextElementSibling.getBoundingClientRect().width;
    return { width, divider, panel, share: shareOf(panel, width), rtl: getComputedStyle(body).direction === "rtl" };
}

/**
 * The width in pixels the panel's token gives it now. A token can depend on the frame (a percentage,
 * 1fr) or the content (auto), so a moved panel's is read from an unseen copy of the row without the move.
 */
function firstWidth(bar, split) {
    const body = bar.parentElement;
    const panel = bar.nextElementSibling;
    if (!split) return panel.getBoundingClientRect().width;
    const copy = body.cloneNode(false);
    copy.removeAttribute("data-split");
    copy.inert = true;
    Object.assign(copy.style, { position: "absolute", visibility: "hidden", width: `${body.getBoundingClientRect().width}px` });
    const panelCopy = panel.cloneNode(true);
    copy.append(bar.previousElementSibling.cloneNode(false), bar.cloneNode(false), panelCopy);
    body.after(copy);
    const { width } = panelCopy.getBoundingClientRect();
    copy.remove();
    return width;
}

// how near to its first width a drag puts the panel there, in pixels
const SNAP = 4;

/*
 * The divider between the calendar and the detail panel, as pivotkit-react 0.17.0 has it between
 * table and chart (src/side-by-side.jsx, MIT): a separator (WAI-ARIA window splitter) that a drag
 * moves, and with the focus on it the arrow keys in steps, Home and End to the limits. `split` is null
 * while the panel has the width of its token, else the panel's `share` in percent and `first`, its
 * width in pixels without the move, as of the last one (split.js). Its value is the share of the panel it controls
 * (`panelId`).
 */
export default function Divider({ labels, split, onSplit, panelId }) {
    const bar = useRef(null);
    // the layout as drawn, read again when the frame or the panel changes its size
    const [drawn, setDrawn] = useState(null);
    useEffect(() => {
        const el = bar.current;
        if (!el || typeof ResizeObserver !== "function") return undefined;
        const observer = new ResizeObserver(() => setDrawn(layoutOf(el)));
        observer.observe(el.parentElement);
        observer.observe(el.nextElementSibling);
        return () => observer.disconnect();
    }, []);
    // back at the first width the drawn layout gives the announced value: known now, read a frame later
    const move = (to, layout, first) => {
        if (!to) setDrawn({ ...layout, panel: first, share: shareOf(first, layout.width) });
        onSplit(to);
    };
    const onPointerDown = (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        const bar = e.currentTarget;
        const start = layoutOf(bar);
        if (!start) return;
        bar.setPointerCapture(e.pointerId);
        const first = firstWidth(bar, split);
        // from the point the reader took the divider at, so it does not jump to the pointer
        const drag = (m) => {
            const layout = layoutOf(bar);
            if (!layout) return;
            const wider = start.rtl ? m.clientX - e.clientX : e.clientX - m.clientX;
            move(moveTo(start.share + shareOf(wider, layout.width), layout, first, SNAP), layout, first);
        };
        const up = () => {
            bar.removeEventListener("pointermove", drag);
            bar.removeEventListener("pointerup", up);
            bar.removeEventListener("pointercancel", up);
        };
        bar.addEventListener("pointermove", drag);
        bar.addEventListener("pointerup", up);
        bar.addEventListener("pointercancel", up);
    };
    const onKeyDown = (e) => {
        const layout = layoutOf(e.currentTarget);
        if (!layout) return;
        const first = firstWidth(e.currentTarget, split);
        const share = splitForKey(e.key, layout.share, splitLimits(layout, first), { rtl: layout.rtl, first: shareOf(first, layout.width) });
        if (share !== null) {
            e.preventDefault();
            move(moveTo(share, layout, first), layout, first);
        }
    };
    const limits = drawn ? splitLimits(drawn, split?.first ?? drawn.panel) : SPLIT;
    // a move is announced with it, not a frame later when the new layout has been read
    const now = split ? clampSplit(split.share, limits) : Math.min(100, drawn?.share ?? SPLIT.min);
    const panel = Math.round(now);
    // a width token wider than the calendar allows is outside the limits until the first move
    return (
        <div ref={bar} className="udec-divider" role="separator" aria-orientation="vertical" aria-label={labels.divider}
            aria-controls={panelId} aria-valuemin={Math.round(limits.min)} aria-valuemax={Math.round(Math.max(limits.max, now))} aria-valuenow={panel}
            aria-valuetext={labels.dividerValue.replace("{calendar}", 100 - panel).replace("{panel}", panel)}
            tabIndex={0} onPointerDown={onPointerDown} onKeyDown={onKeyDown} />
    );
}
