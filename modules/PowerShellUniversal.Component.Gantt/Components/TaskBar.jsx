import React from "react";

/*
 * What a bar shows, inside SVAR's bar element: the title, inside the bar where it fits and beside it
 * where it does not, so a short task keeps its name. gantt.css colours the bar by the type class here.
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

/** @param {() => {font: string, room: number}} measure the bars' font and the padding of their texts */
export function createTaskBar(measure) {
    return function TaskBar({ data }) {
        const { font, room } = measure();
        const outside = data.type === "milestone" || textWidth(data.text, font) + room > data.$w;
        return (
            <span className={`udgt-task udgt-type-${data.slot || 0}${outside ? " udgt-outside" : ""}`} aria-hidden="true">
                <span className="udgt-task-title">{data.text}</span>
            </span>
        );
    };
}
