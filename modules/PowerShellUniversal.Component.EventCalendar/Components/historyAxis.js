// The run history's date labels (History.jsx): how many fit the width, and which of them show.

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
