import { useEffect, useMemo, useRef } from "react";
import { parseDate, parseEnd } from "./dates.js";
import { highlightTime, holidayMap, rangeOf } from "./scales.js";
import { newTasks, passes, visibleIds } from "./tasks.js";
import { openAt, revealBar, scrollToDate } from "./timeline.js";

/*
 * What SVAR's chart gets from the props, and what follows its state: new rows, the search and the type
 * filter, and the place it opens at.
 */

const PANELS = ["chart", "grid"];

/** The first column takes what the others leave; where they do not fit, the table scrolls. */
function fill(columns, width) {
    return columns.reduce((sum, c) => sum + c.width, 0) <= width ? [{ ...columns[0], flexgrow: 1 }, ...columns.slice(1)] : columns;
}

/** The props of SVAR's Gantt; null until the chart has a width. */
export function useChartConfig({ props, scale, shown, columns, roadmap, taskBar }) {
    const highlight = useMemo(() => highlightTime({ weekend: props.highlightWeekend === true, holidays: holidayMap(props.holidays, parseDate) }), [props.highlightWeekend, props.holidays]);
    const tasks = useMemo(() => newTasks(shown.tasks, shown.links), [shown]);
    return useMemo(() => scale.config && {
        ...scale.config, tasks, links: shown.links, gridWidth: scale.gridWidth,
        cellHeight: roadmap ? scale.size.roadmapRowHeight : scale.size.rowHeight, scaleHeight: scale.size.scaleHeight,
        start: parseDate(props.start) ?? undefined, end: parseEnd(props.end) ?? undefined,
        durationUnit: scale.hours ? "hour" : "day", lengthUnit: scale.hours ? "hour" : "day", inclusiveEnd: !scale.hours,
        // in a narrow container SVAR shows one of them: the chart first, whose bars carry the titles
        columns: fill(columns, scale.gridWidth), displayMode: PANELS, highlightTime: highlight, taskTemplate: taskBar
    }, [scale.config, scale.gridWidth, scale.size, scale.hours, tasks, shown.links, columns, roadmap, props.start, props.end, highlight, taskBar]);
}

/** The lines of -Markers and of today. */
export function useLines(props, now, labels) {
    return useMemo(() => [
        ...(Array.isArray(props.markers) ? props.markers : []).map((m, i) => ({ key: `m${i}`, date: parseDate(m?.date), text: m?.text || "" })),
        ...(props.today === false ? [] : [{ key: "today", date: now, text: labels.today, today: true }])
    ].filter((l) => l.date), [props.markers, props.today, now, labels]);
}

/** @returns {Set<string> | null} the ids the search and the type filter leave; null without one */
export function useSync({ props, api, plan, shown, reader, latest, resumed, now, host }) {
    // SVAR starts afresh with new rows: the reader's branches, order and selection follow
    useEffect(() => {
        if (!api) return;
        plan.resume({ selected: latest.current.selectedId ?? resumed?.selected, sorting: resumed?.sorting });
    }, [api, shown, plan, latest, resumed]);
    const { needle, hidden, view } = reader;
    const matches = useMemo(() => visibleIds(shown.tasks, needle, hidden), [shown, needle, hidden]);
    const filtered = useRef(false);
    useEffect(() => {
        if (!api || (!matches && !filtered.current)) return;
        filtered.current = Boolean(matches);
        plan.filter(matches);
        // the first task found, not the branch above it
        if (needle) revealBar(api, shown.tasks.find((t) => passes(t, needle, hidden)), host.current);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [api, matches, plan]);
    useEffect(() => {
        if (!api) return undefined;
        const frame = requestAnimationFrame(() => {
            if (resumed?.scroll && resumed.view === view) api.exec("scroll-chart", resumed.scroll);
            else if (parseDate(props.date)) scrollToDate(api, parseDate(props.date), host.current);
            else openAt(api, now, rangeOf(shown.tasks), host.current);
        });
        return () => cancelAnimationFrame(frame);
        // where a chart opens; the reader scrolls on from there
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [api, resumed]);
    return matches;
}
