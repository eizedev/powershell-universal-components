/*
 * Where a date stands in SVAR's chart, in pixels from its start, as SVAR places the start of a bar. The
 * free edition draws no markers, so the module places its own lines. _scales is SVAR's internal state:
 * tests/js/gantt-upstream.test.js fails when an update changes it.
 */
export function positionOf(date, state) {
    const { _scales: scales, cellWidth } = state;
    if (!scales || date < scales.start || date > scales.end) return null;
    return Math.round(scales.diff(date, scales.start, scales.lengthUnit) * cellWidth);
}

/** Scrolls the chart in the element `host` so that the date stands at a third of its width. */
export function scrollToDate(api, date, host) {
    // SVAR's own state gets the width later than the chart is there
    const width = host?.querySelector(".wx-chart")?.clientWidth ?? 0;
    const state = api.getState();
    const x = positionOf(date, state);
    if (x !== null) api.exec("scroll-chart", { left: Math.max(0, Math.round(x - width / 3)) });
    return x !== null;
}
