import { useEffect, useLayoutEffect, useRef } from "react";

/*
 * A toolbar row shows its buttons with their texts while they fit in one line; once they do not, or
 * the row is narrower than ICONS_BELOW, the row gets data-compact and its buttons show only their
 * icon, the text as their name and tip (the module's stylesheet). Groups wrap only after that step, but for
 * the group with the class bar-last: it takes a line of its own first, so that no text is lost, and the row
 * gets data-wrapped. Measured after every render (a longer title, other labels) and when the row's width changes.
 */

// a layout step in em of the row's font size: below it a row always shows icons
const ICONS_BELOW = 36;

/**
 * Whether the row's items, and the items of its end group, stand in one line, apart from the group `but`: every item starts above
 * the bottom of every other (they are centred and differ in height, so their tops differ).
 */
function oneLine(row, prefix, but) {
    const items = [...row.querySelectorAll(`:scope > *, :scope > .${prefix}-bar-end > *`)].filter((e) => !but?.contains(e));
    const boxes = items.map((e) => e.getBoundingClientRect());
    const bottom = boxes.reduce((m, b) => Math.min(m, b.bottom), Infinity);
    return boxes.every((b) => b.top < bottom);
}

/** Measures the row with its texts and sets data-compact and data-wrapped where they do not fit; before the next paint. */
export function fitRow(row, prefix) {
    if (!row) return;
    row.removeAttribute("data-compact");
    row.removeAttribute("data-wrapped");
    const last = row.querySelector(`:scope > .${prefix}-bar-last`);
    const narrow = row.clientWidth < ICONS_BELOW * parseFloat(getComputedStyle(row).fontSize);
    if (narrow || !oneLine(row, prefix, last)) row.setAttribute("data-compact", "");
    if (last && !oneLine(row, prefix)) row.setAttribute("data-wrapped", "");
}

/** A ref for a toolbar row that keeps its data-compact up to date; prefix: the module's class prefix. */
export function useRowFit(prefix) {
    const ref = useRef(null);
    useLayoutEffect(() => fitRow(ref.current, prefix));
    useEffect(() => {
        const row = ref.current;
        if (!row || typeof ResizeObserver === "undefined") return undefined;
        let width = -1;
        let frame = 0;
        // in the next frame, not in the observer's callback: the row's height changes with the step
        const observer = new ResizeObserver(([entry]) => {
            if (entry.contentRect.width === width) return;
            width = entry.contentRect.width;
            cancelAnimationFrame(frame);
            frame = requestAnimationFrame(() => fitRow(row, prefix));
        });
        observer.observe(row);
        return () => {
            observer.disconnect();
            cancelAnimationFrame(frame);
        };
    }, [prefix]);
    return ref;
}
