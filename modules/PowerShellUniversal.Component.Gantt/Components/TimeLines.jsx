import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { longDate } from "./dates.js";
import { positionOf, withLevels } from "./timeline.js";

/*
 * The line of today and those of -Markers, drawn into SVAR's chart area behind the bars, so they scroll
 * with it. Their names stand in a strip under the chart, where they cover no task, with those of the
 * holidays while their days are shaded. The chart's scrollbar stands below them: SVAR's own would cut the
 * lines off from their names.
 */
/** Where SVAR's chart stands in its frame, how wide it is in all, and how far it is scrolled. */
function useChartPlace(api, host, area) {
    const [place, setPlace] = useState(null);
    useEffect(() => {
        const chart = area?.closest(".wx-chart");
        if (!chart) return undefined;
        const read = () => {
            const [outer, inner] = [host.current?.getBoundingClientRect(), chart.getBoundingClientRect()];
            if (outer) setPlace({ left: inner.left - outer.left, width: inner.width, whole: area.offsetWidth, scrolled: api.getState().scrollLeft || 0 });
        };
        const stop = api.getReactiveState().scrollLeft.subscribe(read);
        const observer = new ResizeObserver(read);
        observer.observe(chart);
        observer.observe(area);
        return () => {
            stop();
            observer.disconnect();
        };
    }, [api, host, area]);
    return place;
}

/** The scrollbar of the chart, where more than a part of the empty cell at its end is out of sight. */
function ChartScroll({ api, place, cellWidth }) {
    const bar = useRef(null);
    const shown = place.width > 0 && place.whole - place.width >= cellWidth;
    useLayoutEffect(() => {
        if (shown) bar.current.scrollLeft = place.scrolled;
    }, [shown, place.scrolled, place.whole]);
    if (!shown) return null;
    // the browser keeps whole pixels: only a scroll by the reader moves the chart
    const onScroll = () => Math.abs(bar.current.scrollLeft - (api.getState().scrollLeft || 0)) >= 1 && api.exec("scroll-chart", { left: bar.current.scrollLeft });
    return (
        <div ref={bar} className="udgt-chart-scroll" aria-hidden="true" tabIndex={-1} style={{ marginInlineStart: `${place.left}px`, width: `${place.width}px` }} onScroll={onScroll}>
            <div style={{ width: `${place.whole}px` }} />
        </div>
    );
}

export default function TimeLines({ api, host, lines, locale }) {
    const [state, setState] = useState(null);
    useEffect(() => {
        const read = () => {
            const { _scales, cellWidth, cellHeight } = api.getState();
            // the lines between the cells are drawn by gantt.css
            host.current?.style.setProperty("--udgt-cell-width", `${cellWidth}px`);
            host.current?.style.setProperty("--udgt-cell-height", `${cellHeight}px`);
            setState({ area: host.current?.querySelector(".wx-area") ?? null, days: ["day", "hour"].includes(_scales?.minUnit), scales: { _scales, cellWidth } });
        };
        const { _scales, cellWidth } = api.getReactiveState();
        const stop = [_scales, cellWidth].map((s) => s.subscribe(read));
        return () => stop.forEach((off) => off());
    }, [api, host]);
    const place = useChartPlace(api, host, state?.area);
    if (!state?.area) return null;
    const shown = withLevels(lines.filter((line) => state.days || !line.free).map((line) => ({ ...line, x: positionOf(line.date, state.scales) })).filter((line) => line.x !== null));
    const named = shown.filter((line) => line.text);
    const dates = longDate(locale);
    const kind = (line) => (line.today && "udgt-today") || (line.free && "udgt-free") || "";
    return (
        <>
            {createPortal(shown.filter((line) => !line.free).map((line) => <div key={line.key} className={`udgt-line ${kind(line)}`} style={{ left: `${line.x}px` }} />), state.area)}
            {named.length > 0 && place && (
                <div className="udgt-line-names" style={{ marginInlineStart: `${place.left}px`, width: `${place.width}px`, "--udgt-line-levels": Math.max(...named.map((line) => line.level)) + 1 }}>
                    {named.map((line) => <span key={line.key} className={`udgt-line-name ${kind(line)}`} style={{ left: `${line.x - place.scrolled}px`, "--udgt-line-level": line.level }}>{line.text}<span className="udgt-sr">{`, ${dates(line.date)}`}</span></span>)}
                </div>
            )}
            {place && <ChartScroll api={api} place={place} cellWidth={state.scales.cellWidth} />}
        </>
    );
}
