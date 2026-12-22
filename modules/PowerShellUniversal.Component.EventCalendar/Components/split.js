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
 * The limits of the panel's share in a frame. They include the width its token gives, so a reader can go
 * back to it, as far as the calendar keeps its least share. eventcalendar.css holds a moved panel to the
 * same limits.
 * @param {{ width: number, divider: number }} frame the frame's and the divider's width in pixels
 * @param {number} tokenWidth the width the panel's token gives it, in pixels
 * @returns {{ min: number, max: number }}
 */
export function splitLimits({ width, divider }, tokenWidth) {
    const tokenShare = shareOf(tokenWidth, width);
    return { min: Math.min(SPLIT.min, tokenShare), max: Math.min(100 - SPLIT.calendar - shareOf(divider, width), Math.max(SPLIT.max, tokenShare)) };
}

/** @param {number} share @param {{ min: number, max: number }} limits @returns {number} share within the limits */
export function clampSplit(share, limits = SPLIT) {
    return Math.min(limits.max, Math.max(limits.min, share));
}

/**
 * Where a move to a share puts the divider: `share` within the limits and `tokenWidth`, or null at the
 * width of the token, which the panel then follows as before the first move.
 * @param {number} share
 * @param {{ width: number, divider: number }} frame
 * @param {number} tokenWidth
 * @param {number} snap how near to the token's width counts as there, in pixels
 * @returns {{ share: number, tokenWidth: number } | null}
 */
export function moveTo(share, frame, tokenWidth, snap = 1) {
    const to = clampSplit(share, splitLimits(frame, tokenWidth));
    return Math.abs((to / 100) * frame.width - tokenWidth) < snap ? null : { share: to, tokenWidth };
}

/** The keys the divider takes. */
export const SPLIT_KEYS = Object.freeze(["ArrowLeft", "ArrowRight", "Home", "End"]);

/**
 * The share one of SPLIT_KEYS moves the divider to. An arrow step over the token's width stops there.
 * @param {string} key KeyboardEvent.key
 * @param {number} share the share now
 * @param {{ min: number, max: number }} limits
 * @param {{ rtl?: boolean, tokenShare?: number }} [layout] rtl: the panel is on the left (a
 *   right-to-left page); tokenShare: the share the panel's token gives it
 */
export function splitForKey(key, share, limits = SPLIT, { rtl = false, tokenShare } = {}) {
    if (key === "Home") return limits.min;
    if (key === "End") return limits.max;
    // the arrows move the divider where they point: to the left the panel gets wider, on a
    // right-to-left page narrower
    const next = (key === "ArrowLeft") === rtl ? share - SPLIT.step : share + SPLIT.step;
    const over = (share - tokenShare) * (next - tokenShare) < 0;
    return clampSplit(over ? tokenShare : next, limits);
}
