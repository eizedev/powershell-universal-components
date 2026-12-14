/*
 * The divider between the calendar and the detail panel: where it stands, as the calendar's share of
 * the width in percent. Readers and screen readers get the panel's share (Divider.jsx), the pane the
 * divider sizes: Home gives the panel its least width, End its most. Ported from pivotkit-react 0.17.0 src/side-by-side.jsx (MIT), the same
 * WAI-ARIA window splitter; kept apart from the component so node tests reach it.
 */

/** The calendar's share in percent: the least and the most (the panel keeps 20 %), a key's step. */
export const SPLIT = Object.freeze({ min: 40, max: 80, step: 2 });

/** @param {number} n @returns {number} n as a whole percent between SPLIT.min and SPLIT.max */
export function clampSplit(n) {
    return Math.round(Math.min(SPLIT.max, Math.max(SPLIT.min, n)));
}

/**
 * The share a key moves the divider to, or null for a key the divider does not take.
 * @param {string} key KeyboardEvent.key
 * @param {number} split the share now
 */
export function splitForKey(key, split) {
    // the arrows move the divider where they point; Home: the least panel, End: the widest
    const next = key === "ArrowLeft" ? split - SPLIT.step : key === "ArrowRight" ? split + SPLIT.step : key === "Home" ? SPLIT.max : key === "End" ? SPLIT.min : null;
    return next === null ? null : clampSplit(next);
}
