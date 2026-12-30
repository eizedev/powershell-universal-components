import React, { useContext, useLayoutEffect, useRef } from "react";
import { typeOf, typeStyle } from "../../../shared/js/typeList.js";
import Icon from "./Icon";
import { dateFormat, datesOf, rangeText } from "./dates.js";
import { linkedSides, titlePlace } from "./timeline.js";
import { Bars } from "./useBars.js";

/*
 * What a bar shows, inside SVAR's bar element: the title, inside the bar where it fits and beside it
 * where it does not, so a short task keeps its name: after the bar, or before it at the chart's end, clear of
 * a dependency's line. gantt.css colours the bar by the type class here.
 * The table beside the chart says the same to a screen reader, so the bars are hidden from it while it is
 * shown; without it, as on a phone, they say the title and the dates.
 */
let canvas;

/** The width of a text in the bars' font, in pixels. */
function textWidth(text, font) {
    canvas = canvas || document.createElement("canvas").getContext("2d");
    if (!canvas) return 0;
    canvas.font = font;
    return canvas.measureText(text).width;
}

/** What a bar says after its title. */
function spoken(task, { labels, locale }) {
    return `, ${rangeText(datesOf(task), dateFormat(locale))}${task.broken ? `, ${labels.brokenTask}` : ""}`;
}

/** Gives SVAR's bar around the title the colour -ColorMap has for its type; without one the stylesheet's rule for the slot counts. */
function useOwnColour(ref, type) {
    const own = typeStyle("udgt", type);
    const [name, colour] = own ? Object.entries(own)[0] : [];
    useLayoutEffect(() => {
        const style = name && ref.current?.closest(".wx-bar")?.style;
        style?.setProperty(name, colour);
        return () => style?.removeProperty(name);
    }, [ref, name, colour]);
}

/** @param {() => {font: string, strong: string, sign: number, room: number, gap: number, width: number, links: object[]}} measure the bars' font, that of phases, the width of the sign of broken dates, the sizes titlePlace takes and SVAR's links
 * @param {() => {labels: Record<string, string>, locale: string}} words */
export function createTaskBar(measure, words) {
    return function TaskBar({ data }) {
        const { table, selected, types } = useContext(Bars);
        const ref = useRef(null);
        useOwnColour(ref, typeOf(types, data.category));
        const { font, strong, sign, links, ...size } = measure();
        const text = textWidth(data.text, data.type === "summary" ? strong : font) + (data.broken ? sign : 0);
        const place = titlePlace(data, text, size);
        const linked = place && linkedSides(data.id, links)[place.includes("before") ? "start" : "end"];
        return (
            <span ref={ref} className={`udgt-task udgt-type-${data.slot || 0} ${place}${linked ? " udgt-linked" : ""}${selected.includes(data.id) ? " udgt-chosen" : ""}`} aria-hidden={table || undefined}>
                <span className="udgt-task-title">{data.broken && <span className="udgt-sign"><Icon name="warning" /></span>}{data.text}</span>
                {!table && <span className="udgt-sr">{spoken(data, words())}</span>}
            </span>
        );
    };
}
