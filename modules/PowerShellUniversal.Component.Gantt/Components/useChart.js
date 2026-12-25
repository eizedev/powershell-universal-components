import { useEffect, useMemo, useRef } from "react";
import { fitColumns } from "./columns";
import { parseDate, parseEnd } from "./dates.js";
import { highlightTime, holidayMap, holidayNames, rangeOf } from "./scales.js";
import { newTasks, passes, visibleIds } from "./tasks.js";
import { openAt, revealBar, scrollToDate } from "./timeline.js";

/*
 * What SVAR's chart gets from the props, and what follows its state: new rows, the search and the type
 * filter, and the place it opens at.
 */

const PANELS = ["chart", "grid"];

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
        columns: fitColumns(columns, scale.gridWidth), displayMode: PANELS, highlightTime: highlight, taskTemplate: taskBar
    }, [scale.config, scale.gridWidth, scale.size, scale.hours, tasks, shown.links, columns, roadmap, props.start, props.end, highlight, taskBar]);
}

/** The lines of -Markers and of today, and the names of -Holidays. */
export function useLines(props, now, labels) {
    return useMemo(() => [
        ...(Array.isArray(props.markers) ? props.markers : []).map((m, i) => ({ key: `m${i}`, date: parseDate(m?.date), text: m?.text || "" })),
        ...(props.today === false ? [] : [{ key: "today", date: now, text: labels.today, today: true }]),
        ...holidayNames(holidayMap(props.holidays, parseDate)).map((h) => ({ ...h, key: `h${h.date.getTime()}`, free: true }))
    ].filter((l) => l.date), [props.markers, props.holidays, props.today, now, labels]);
}

/** @returns {Set<string> | null} the ids the search and the type filter leave; null without one */
export function useSync({ props, api, plan, shown, current, whole, types, reader, latest, resumed, now, host }) {
    // SVAR starts afresh with new rows: the reader's branches, order and selection follow
    const applied = useRef(null);
    useEffect(() => {
        // the tooltips put another chart of SVAR's in place of the first one, whose API arrives with the next render
        if (!api || plan.api() !== api) return;
        // what a remount brought counts once: the reader goes on from there
        const kept = applied.current === resumed ? null : resumed;
        applied.current = resumed;
        plan.resume({ selected: latest.current.selectedId ?? kept?.selected, sorting: kept?.sorting });
    }, [api, shown, plan, latest, resumed]);
    const { needle, hidden, view } = reader;
    // the roadmap shows a phase for a match below it
    const matches = useMemo(() => {
        const found = visibleIds(whole.tasks, needle, hidden, types);
        return found && new Set(current.tasks.map((t) => t.id).filter((id) => found.has(id)));
    }, [whole, current, needle, hidden, types]);
    const filtered = useRef(null);
    useEffect(() => {
        if (!api || (!matches && !filtered.current)) return;
        const before = filtered.current;
        filtered.current = matches && { api, shown, needle, hidden };
        // after an edit or a loaded branch the reader stays where they are
        const anew = !before || before.api !== api || before.shown !== shown || before.needle !== needle || before.hidden !== hidden;
        plan.filter(matches, anew);
        // the first task found, not the branch above it
        if (needle && anew) revealBar(api, current.tasks.find((t) => matches.has(t.id) && passes(t, needle, hidden, types)) ?? current.tasks.find((t) => matches.has(t.id)), host.current);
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
