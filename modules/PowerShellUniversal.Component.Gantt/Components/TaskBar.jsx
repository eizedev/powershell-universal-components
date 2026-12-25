import React from "react";
import Icon from "./Icon";
import { titlePlace } from "./timeline.js";

/*
 * What a bar shows, inside SVAR's bar element: the title, inside the bar where it fits and beside it
 * where it does not, so a short task keeps its name: after the bar, or before it at the chart's end. gantt.css colours the bar by the type class here.
 * The table beside the chart says the same to a screen reader, so the bars are hidden from it.
 */
let canvas;

/** The width of a text in the bars' font, in pixels. */
function textWidth(text, font) {
    canvas = canvas || document.createElement("canvas").getContext("2d");
    if (!canvas) return 0;
    canvas.font = font;
    return canvas.measureText(text).width;
}

/** @param {() => {font: string, sign: number, room: number, gap: number, width: number}} measure the bars' font, the width of the sign of broken dates, and the sizes titlePlace takes */
export function createTaskBar(measure) {
    return function TaskBar({ data }) {
        const { font, sign, ...size } = measure();
        const text = textWidth(data.text, font) + (data.broken ? sign : 0);
        return (
            <span className={`udgt-task udgt-type-${data.slot || 0} ${titlePlace(data, text, size)}`} aria-hidden="true">
                <span className="udgt-task-title">{data.broken && <span className="udgt-sign"><Icon name="warning" /></span>}{data.text}</span>
            </span>
        );
    };
}
