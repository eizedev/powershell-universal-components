/*
 * The divider between the calendar and the detail panel: where it stands, as the calendar's share of
 * the width in percent. Readers and screen readers get the panel's share (Divider.jsx), the pane the
 * divider sizes: Home gives the panel its least width, End its most. After pivotkit-react 0.17.0
 * src/side-by-side.jsx (MIT), the same WAI-ARIA window splitter; kept apart from the component so node
 * tests reach it.
 */

/** The calendar's share in percent: the least and the most (the panel keeps 20 %), a key's step. */
export const SPLIT = Object.freeze({ min: 40, max: 80, step: 2 });

/**
 * The limits of the calendar's share in a frame. They always include the width the panel has before
 * the first move (its width token), so a reader can go back to it: on a wide frame it is less than
 * 20 % of the width. eventcalendar.css holds a moved panel to the same limits when the frame resizes.
 * @param {{ width: number, divider: number }} frame the frame's and the divider's width in pixels
 * @param {number} first the panel's width before the first move in pixels
 * @returns {{ min: number, max: number }}
 */
export function splitLimits({ width, divider }, first) {
    const atFirst = ((width - divider - first) / width) * 100;
    return { min: Math.max(0, Math.min(SPLIT.min, atFirst)), max: Math.max(SPLIT.max, atFirst) };
}

/** @param {number} share @param {{ min: number, max: number }} limits @returns {number} share within the limits */
export function clampSplit(share, limits = SPLIT) {
    return Math.min(limits.max, Math.max(limits.min, share));
}

/**
 * The share a key moves the divider to, or null for a key the divider does not take.
 * @param {string} key KeyboardEvent.key
 * @param {number} share the share now
 * @param {{ min: number, max: number }} limits
 */
export function splitForKey(key, share, limits = SPLIT) {
    // the arrows move the divider where they point; Home: the least panel, End: the widest
    const next = key === "ArrowLeft" ? share - SPLIT.step : key === "ArrowRight" ? share + SPLIT.step : key === "Home" ? limits.max : key === "End" ? limits.min : null;
    return next === null ? null : clampSplit(next, limits);
}
