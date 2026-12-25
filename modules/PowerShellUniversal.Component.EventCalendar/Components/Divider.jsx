import React, { useEffect, useRef, useState } from "react";
import { clampSplit, moveTo, shareOf, SPLIT, SPLIT_KEYS, splitForKey, splitLimits } from "./split.js";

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
 * The width in pixels the panel's token gives it now. The token can depend on the frame (a percentage,
 * 1fr) or on the content (auto), so a moved panel is drawn without the move for the measurement. That
 * can shift what is scrolled, in the row and around it, so the positions are put back. All of it happens
 * before the browser paints.
 */
function tokenWidthOf(bar) {
    const body = bar.parentElement;
    const panel = bar.nextElementSibling;
    if (!body.hasAttribute("data-split")) return panel.getBoundingClientRect().width;
    const scrolled = [...body.querySelectorAll("*")];
    for (let el = body; el; el = el.parentElement) scrolled.push(el);
    const positions = scrolled.filter((el) => el.scrollTop || el.scrollLeft).map((el) => [el, el.scrollTop, el.scrollLeft]);
    try {
        body.removeAttribute("data-split");
        return panel.getBoundingClientRect().width;
    } finally {
        body.setAttribute("data-split", "");
        for (const [el, top, left] of positions) el.scrollTo({ top, left, behavior: "instant" });
    }
}

// a drag this near to the token's width, in pixels, puts the panel there
const SNAP = 4;

/*
 * The divider between the calendar and the detail panel, as pivotkit-react 0.17.0 has it between
 * table and chart (src/side-by-side.jsx, MIT): a separator (WAI-ARIA window splitter) that a drag
 * moves, and with the focus on it the arrow keys in steps, Home and End to the limits. `split` is null
 * while the panel has the width of its token, else the panel's `share` in percent and
 * `tokenWidth`, the pixels the token would give it (split.js). Its value is the share of the panel it controls
 * (`panelId`).
 */
export default function Divider({ labels, split, onSplit, panelId }) {
    const bar = useRef(null);
    // the layout as drawn, read again when the frame or the panel changes its size
    const [drawn, setDrawn] = useState(null);
    useEffect(() => {
        const el = bar.current;
        if (!el || typeof ResizeObserver !== "function") return undefined;
        const frame = el.parentElement;
        const observer = new ResizeObserver((entries) => {
            setDrawn(layoutOf(el));
            // in another frame the token can give another width, and with it other limits
            if (!layoutOf(el) || !entries.some((entry) => entry.target === frame)) return;
            const tokenWidth = tokenWidthOf(el);
            onSplit((split) => (split && split.tokenWidth !== tokenWidth ? { ...split, tokenWidth } : split));
        });
        observer.observe(frame);
        observer.observe(el.nextElementSibling);
        return () => observer.disconnect();
    }, [onSplit]);
    // back at the token's width the announced value comes from the drawn layout, which the observer reads
    // a frame later: set it with the move
    const move = (to, layout, tokenWidth) => {
        if (!to) setDrawn({ ...layout, panel: tokenWidth, share: shareOf(tokenWidth, layout.width) });
        onSplit(to);
    };
    const onPointerDown = (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        const bar = e.currentTarget;
        const start = layoutOf(bar);
        if (!start) return;
        bar.setPointerCapture(e.pointerId);
        const tokenWidth = tokenWidthOf(bar);
        // from the point the reader took the divider at, so it does not jump to the pointer
        const drag = (m) => {
            const layout = layoutOf(bar);
            if (!layout) return;
            const wider = start.rtl ? m.clientX - e.clientX : e.clientX - m.clientX;
            move(moveTo(start.share + shareOf(wider, layout.width), layout, tokenWidth, SNAP), layout, tokenWidth);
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
        const layout = SPLIT_KEYS.includes(e.key) ? layoutOf(e.currentTarget) : null;
        if (!layout) return;
        e.preventDefault();
        const tokenWidth = tokenWidthOf(e.currentTarget);
        const share = splitForKey(e.key, layout.share, splitLimits(layout, tokenWidth), { rtl: layout.rtl, tokenShare: shareOf(tokenWidth, layout.width) });
        move(moveTo(share, layout, tokenWidth), layout, tokenWidth);
    };
    const limits = drawn ? splitLimits(drawn, split?.tokenWidth ?? drawn.panel) : SPLIT;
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
