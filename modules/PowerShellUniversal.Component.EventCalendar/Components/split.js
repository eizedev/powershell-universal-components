/*
 * The divider between the calendar and the detail panel: where it stands, as the panel's share of the
 * width in percent. Readers and screen readers get the same share, the pane the divider sizes: Home
 * gives the panel its least width, End its most. After pivotkit-react 0.17.0 src/side-by-side.jsx
 * (MIT), the same WAI-ARIA window splitter; kept apart from the component so node tests reach it.
 */

/** In percent: the panel's least and most share, a key's step, and what the calendar keeps in any case. */
export const SPLIT = Object.freeze({ min: 20, max: 60, step: 2, calendar: 20 });

/** @param {number} panel @param {number} width both in pixels @returns {number} the panel's share in percent */
export function shareOf(panel, width) {
    return (panel / width) * 100;
}

/**
 * The limits of the panel's share in a frame. They include the width the panel has before the first
 * move (its width token), so a reader can go back to it, as far as the calendar keeps its least share.
 * eventcalendar.css holds a moved panel to the same limits when the frame resizes.
 * @param {{ width: number, divider: number }} frame the frame's and the divider's width in pixels
 * @param {number} first the panel's width before the first move in pixels
 * @returns {{ min: number, max: number }}
 */
export function splitLimits({ width, divider }, first) {
    const atFirst = shareOf(first, width);
    return { min: Math.min(SPLIT.min, atFirst), max: Math.min(100 - SPLIT.calendar - shareOf(divider, width), Math.max(SPLIT.max, atFirst)) };
}

/** @param {number} share @param {{ min: number, max: number }} limits @returns {number} share within the limits */
export function clampSplit(share, limits = SPLIT) {
    return Math.min(limits.max, Math.max(limits.min, share));
}

/**
 * Where a move to a share puts the divider: `share` within the limits and `first`, or null when that is
 * the panel's first width again, so the panel follows its width token as before the first move.
 * @param {number} share
 * @param {{ width: number, divider: number }} frame
 * @param {number} first
 * @param {number} snap how near to the first width counts as there, in pixels
 * @returns {{ share: number, first: number } | null}
 */
export function moveTo(share, frame, first, snap = 1) {
    const to = clampSplit(share, splitLimits(frame, first));
    return Math.abs((to / 100) * frame.width - first) < snap ? null : { share: to, first };
}

/**
 * The share a key moves the divider to, or null for a key the divider does not take. A step over the
 * panel's first width stops there.
 * @param {string} key KeyboardEvent.key
 * @param {number} share the share now
 * @param {{ min: number, max: number }} limits
 * @param {{ rtl?: boolean, first?: number }} [layout] rtl: the panel is on the left (a right-to-left
 *   page); first: the share of the panel's first width
 */
export function splitForKey(key, share, limits = SPLIT, { rtl = false, first } = {}) {
    // the arrows move the divider where they point; Home: the least panel, End: the widest
    const left = rtl ? -SPLIT.step : SPLIT.step;
    if (key === "Home") return limits.min;
    if (key === "End") return limits.max;
    if (key !== "ArrowLeft" && key !== "ArrowRight") return null;
    const next = key === "ArrowLeft" ? share + left : share - left;
    const over = (share - first) * (next - first) < 0;
    return clampSplit(over ? first : next, limits);
}
