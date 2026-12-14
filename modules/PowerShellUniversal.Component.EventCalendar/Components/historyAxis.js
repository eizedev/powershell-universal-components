// The run history (History.jsx): how many date labels fit the width, which of them show, and which bar a
// key moves the focus to.

/**
 * Every how-many-th label fits: the widest label and the gap against the width of one bar. Labels sit
 * centred under their bar, the newest at the chart's end edge (eventcalendar.css): next to it a label
 * needs one and a half label widths of room, so the step allows for that.
 */
export function labelStep(count, axisWidth, widestLabel, gap) {
    if (count < 2 || axisWidth <= 0) return 1;
    const slot = axisWidth / count;
    return Math.max(1, Math.ceil((1.5 * widestLabel + gap) / slot));
}

/** Whether label i shows with the given step: counted from the last run, so the newest always shows. */
export const labelShown = (i, count, step) => (count - 1 - i) % step === 0;

/**
 * The bar a key moves the focus to in a history of `count` runs (one Tab stop, WAI-ARIA roving
 * tabindex): the arrows to the neighbour, Home and End to the first and last run; null for another key.
 * @param {string} key KeyboardEvent.key
 * @param {number} i the focused bar
 * @param {number} count
 */
export function runForKey(key, i, count) {
    const next = { ArrowLeft: i - 1, ArrowRight: i + 1, Home: 0, End: count - 1 }[key];
    return next === undefined ? null : Math.min(count - 1, Math.max(0, next));
}
