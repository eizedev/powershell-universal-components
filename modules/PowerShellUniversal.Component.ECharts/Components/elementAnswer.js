import { answerStateRequests } from "../../../shared/js/elementState.js";
import { createHandOver } from "../../../shared/js/handOver.js";

// what Get-UDElement answers goes to the chart that PSU mounts in place of this one, like its view (viewState.js)
const states = createHandOver();

/*
 * Answers Get-UDElement for a chart with its last click, range and zoom, kept in `state.current`. Starts with
 * those of the chart this one replaces. Returns the function that ends it and hands them over.
 */
export function answerFor(pubsub, id, state) {
    state.current = states.take(id) || {};
    // only these, never the props: they hold every row
    const stop = answerStateRequests(pubsub, id, () => {
        const { selected, range, zoom } = state.current;
        return { id, selected, range, zoom };
    });
    return () => {
        stop();
        // the chart mounted next does not take over the lines a parallel chart left out (viewState.js), so it has no range
        const { range } = state.current;
        states.give(id, { ...state.current, range: range && "filtered" in range ? undefined : range });
    };
}

// Restore shows the whole chart without a selection, so Get-UDElement returns neither range nor zoom. Returns the function that ends it
export function forgetOnRestore(chart, remember) {
    const forget = () => remember({ range: null, zoom: null });
    chart.on("restore", forget);
    return () => chart.off("restore", forget);
}
