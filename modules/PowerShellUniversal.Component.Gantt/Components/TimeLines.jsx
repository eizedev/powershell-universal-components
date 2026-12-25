import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { positionOf } from "./timeline.js";

/*
 * The line of today and those of -Markers, drawn into SVAR's chart area behind the bars, so they scroll
 * with it.
 */
// the width of a character of a label, roughly
const CHARACTER = 8;

/** Gives a line whose label would cover the one before it the level above. */
function withLevels(lines) {
    let before = null;
    return [...lines].sort((a, b) => a.x - b.x).map((line) => {
        const level = before && line.x < before.end ? before.level + 1 : 0;
        before = { end: line.x + (line.text.length + 1) * CHARACTER, level };
        return { ...line, level };
    });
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
    if (!state?.area) return null;
    const shown = lines.map((line) => ({ ...line, x: positionOf(line.date, state.scales) })).filter((line) => line.x !== null);
    return createPortal(withLevels(shown).map((line) => (
        <div key={line.key} className={line.today ? "udgt-line udgt-today" : "udgt-line"} style={{ left: `${line.x}px`, "--udgt-line-level": line.level }}>
            {line.text && <span className="udgt-line-text">{line.text}</span>}
        </div>
    )), state.area);
}
