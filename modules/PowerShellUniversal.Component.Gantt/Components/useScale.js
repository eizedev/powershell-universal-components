import { useLayoutEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import { parseDate } from "./dates.js";
import { isWholeDays } from "./tasks.js";
import { fitScale, namedScale, rangeOf, usableScales, zoomLevels } from "./scales.js";

// SVAR's own limit, in pixels
const COMPACT = 650;
const NONE = [];

/*
 * The time scale: -Scale, or the finest one that shows the whole plan. The chart is drawn once its frame
 * has a width, so one in a closed tab or a modal gets its scale when it is shown. The sizes SVAR takes as
 * numbers come from the theme tokens.
 */
export function useScale({ props, host, view, tasks, taskRows, locale, labels, tableWidth }) {
    const [size, setSize] = useState(null);
    const [chosen, setChosen] = useState({ view: null, zoom: null });
    const hours = useMemo(() => !isWholeDays(taskRows), [taskRows]);
    // dates that come into the plan later: of a phase loaded on demand, or from the form; the app's next rows end them
    const [reach, setReach] = useState({ rows: null, dates: [] });
    const later = reach.rows === taskRows ? reach.dates : NONE;
    const known = useMemo(() => [...tasks, ...[props.start, props.end].map((date) => ({ start: parseDate(date) })), ...later], [tasks, props.start, props.end, later]);
    const count = useMemo(() => usableScales(rangeOf(known)), [known]);
    const levels = useMemo(() => zoomLevels(locale, labels, hours, count), [locale, labels, hours, count]);
    useLayoutEffect(() => {
        const el = host.current;
        const measure = () => {
            const width = el.clientWidth;
            if (!width) return;
            const css = getComputedStyle(el);
            const px = (name) => parseFloat(css.getPropertyValue(name)) || undefined;
            setSize((now) => now ?? { width, rowHeight: px("--udgt-row-height"), roadmapRowHeight: px("--udgt-roadmap-row-height"), scaleHeight: px("--udgt-scale-height") });
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, [host]);
    const gridWidth = size ? Math.round(Math.min(tableWidth, size.width * 0.45)) : 0;
    // where the table and the chart do not fit side by side, SVAR shows one of them
    const chartWidth = size && size.width - (size.width > COMPACT ? gridWidth : 0);
    const first = useMemo(() => {
        if (!size) return null;
        const named = view === "plan" && props.scale ? namedScale(props.scale, rangeOf(tasks), chartWidth, levels) : null;
        // the roadmap reads in quarters: never finer than months under them
        const usable = view === "roadmap" ? levels.filter((l) => ["year", "quarter", "month"].includes(l.name)) : levels;
        return named ?? fitScale(rangeOf(tasks), chartWidth, usable);
        // the scale the view starts with; the reader's own holds when tasks change
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [size, view, props.scale, levels]);
    // a chosen scale belongs to its levels: where times of day arrived, hours are one more
    const zoom = chosen.view === view && chosen.zoom.level < levels.length ? chosen.zoom : first;
    const config = useMemo(() => (zoom ? { zoom: { level: zoom.level, levels }, cellWidth: zoom.cellWidth } : null), [zoom, levels]);
    return {
        config, size, gridWidth, levels, hours,
        /** SVAR makes every cell at once: where these tasks need coarser scales, it gets them first, with the plan from `commit`. */
        makeRoom: (more, commit) => {
            if (usableScales(rangeOf([...known, ...more])) >= count) return;
            const { from, to } = rangeOf(more);
            flushSync(() => {
                setReach({ rows: taskRows, dates: [...later, { start: from, end: to }] });
                commit();
            });
        },
        choose: (next, forView = view) => setChosen({ view: forView, zoom: next }),
        fit: (range, width) => setChosen({ view, zoom: fitScale(range, width, levels) })
    };
}
