import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { positionOf } from "./timeline.js";

/*
 * The line of today and those of -Markers, drawn into SVAR's chart area behind the bars, so they scroll
 * with it. Their names stand in a strip under the chart, where they cover no task.
 */
// the width of a character of a name, roughly
const CHARACTER = 8;

/** Gives a line whose name would cover the one before it the level below. */
function withLevels(lines) {
    let before = null;
    return [...lines].sort((a, b) => a.x - b.x).map((line) => {
        const level = before && line.x < before.end ? before.level + 1 : 0;
        before = { end: line.x + (line.text.length + 1) * CHARACTER, level };
        return { ...line, level };
    });
}

/** Where SVAR's chart stands in its frame, and how far it is scrolled. */
function useChartPlace(api, host, area) {
    const [place, setPlace] = useState(null);
    useEffect(() => {
        const chart = area?.closest(".wx-chart");
        if (!chart) return undefined;
        const read = () => {
            const [outer, inner] = [host.current?.getBoundingClientRect(), chart.getBoundingClientRect()];
            if (outer) setPlace({ left: inner.left - outer.left, width: inner.width, scrolled: api.getState().scrollLeft || 0 });
        };
        const stop = api.getReactiveState().scrollLeft.subscribe(read);
        const observer = new ResizeObserver(read);
        observer.observe(chart);
        return () => {
            stop();
            observer.disconnect();
        };
    }, [api, host, area]);
    return place;
}

export default function TimeLines({ api, host, lines }) {
    const [state, setState] = useState(null);
    useEffect(() => {
        const read = () => {
            const { _scales, cellWidth, cellHeight } = api.getState();
            // the lines between the cells are drawn by gantt.css
            host.current?.style.setProperty("--udgt-cell-width", `${cellWidth}px`);
            host.current?.style.setProperty("--udgt-cell-height", `${cellHeight}px`);
            setState({ area: host.current?.querySelector(".wx-area") ?? null, scales: { _scales, cellWidth } });
        };
        const { _scales, cellWidth } = api.getReactiveState();
        const stop = [_scales, cellWidth].map((s) => s.subscribe(read));
        return () => stop.forEach((off) => off());
    }, [api, host]);
    const place = useChartPlace(api, host, state?.area);
    if (!state?.area) return null;
    const shown = withLevels(lines.map((line) => ({ ...line, x: positionOf(line.date, state.scales) })).filter((line) => line.x !== null));
    const named = shown.filter((line) => line.text);
    const kind = (line) => (line.today ? "udgt-today" : "");
    return (
        <>
            {createPortal(shown.map((line) => <div key={line.key} className={`udgt-line ${kind(line)}`} style={{ left: `${line.x}px` }} />), state.area)}
            {named.length > 0 && place && (
                <div className="udgt-line-names" style={{ marginInlineStart: `${place.left}px`, width: `${place.width}px`, "--udgt-line-levels": Math.max(...named.map((line) => line.level)) + 1 }}>
                    {named.map((line) => <span key={line.key} className={`udgt-line-name ${kind(line)}`} style={{ left: `${line.x - place.scrolled}px`, "--udgt-line-level": line.level }}>{line.text}</span>)}
                </div>
            )}
        </>
    );
}
