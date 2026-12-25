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

/**
 * The classes for where a bar's title stands: in the bar, after it, or before it where the chart ends too
 * soon for the title.
 * @param {object} bar SVAR's task, with its place $x and width $w
 * @param {number} text the width of the title
 * @param {{room: number, gap: number, width: number}} size the padding and lines of a bar, the gap beside one a dependency leaves, the chart's width
 */
export function titlePlace(bar, text, { room, gap, width }) {
    if (bar.type !== "milestone" && text + room <= bar.$w) return "";
    const beside = text + gap;
    return bar.$x + bar.$w + beside > width && beside < bar.$x ? "udgt-outside udgt-before" : "udgt-outside";
}

/** Whether a dependency leaves or reaches a bar at its start and at its end. */
export function linkedSides(id, links) {
    const sides = { start: false, end: false };
    links.forEach(({ source, target, type }) => {
        if (source === id) sides[type[0] === "s" ? "start" : "end"] = true;
        if (target === id) sides[type[2] === "s" ? "start" : "end"] = true;
    });
    return sides;
}

// the width of a character of a name, roughly
const CHARACTER = 8;

/** Gives each line the first level where its name covers no other. */
export function withLevels(lines) {
    const ends = [];
    return [...lines].sort((a, b) => a.x - b.x).map((line) => {
        const free = ends.findIndex((end) => line.x >= end);
        const level = free < 0 ? ends.length : free;
        ends[level] = line.x + (line.text.length + 1) * CHARACTER;
        return { ...line, level };
    });
}

const widthOf = (host) => host?.querySelector(".wx-chart")?.clientWidth ?? 0;

/** Where a chart opens: at the date, or at the start of a plan that fits into the width. */
export function openAt(api, date, range, host) {
    const state = api.getState();
    const [from, to] = range ? [positionOf(range.from, state), positionOf(range.to, state)] : [null, null];
    if (from !== null && to !== null && to - from <= widthOf(host)) api.exec("scroll-chart", { left: Math.max(0, Math.round((from + to - widthOf(host)) / 2)) });
    else scrollToDate(api, date, host);
}

/** Scrolls sideways to a task whose bar is out of sight. */
export function revealBar(api, task, host) {
    if (!task?.start) return;
    const state = api.getState();
    const from = positionOf(task.start, state);
    const to = positionOf(task.end ?? task.start, state);
    if (from !== null && (to < state.scrollLeft || from > state.scrollLeft + widthOf(host))) scrollToDate(api, task.start, host);
}

/** Scrolls the chart in the element `host` so that the date stands at a third of its width. */
export function scrollToDate(api, date, host) {
    // SVAR's own state gets the width later than the chart is there
    const width = widthOf(host);
    const state = api.getState();
    const x = positionOf(date, state);
    if (x !== null) api.exec("scroll-chart", { left: Math.max(0, Math.round(x - width / 3)) });
    return x !== null;
}
