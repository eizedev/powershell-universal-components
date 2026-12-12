/*
 * The rows a chart shows when Set-UDEChartData appends (-Append, -MaxRows). PSU merges each
 * Set-UDElement into the props, so `append` stays there after it was applied, next to a `data` sent
 * later. Each batch carries an id: a render applies a batch only once, and a new `data` replaces all
 * rows without bringing the last batch back. Rows stay in the order they arrived. withLiveData.jsx
 * passes the merged rows to the chart as its data, so everything that reads the rows (the option,
 * export, the row of a click, -OnSelect) works as after a replace.
 */
import { createHandOver } from "./handOver.js";

// state: the `data` prop last seen, the rows shown and the id of the last batch applied
export const NO_LIVE_DATA = Object.freeze({ data: undefined, rows: undefined, appendId: undefined });

// the state after these props; the same object when nothing changed
export function nextLiveData(state, data, append) {
    let next = state;
    if (data !== state.data) {
        next = { data, rows: data, appendId: state.appendId };
    }
    if (append && append.id !== undefined && append.id !== null && append.id !== next.appendId) {
        const rows = (Array.isArray(next.rows) ? next.rows : []).concat(Array.isArray(append.rows) ? append.rows : []);
        const max = append.maxRows > 0 ? append.maxRows : rows.length;
        next = { data: next.data, rows: rows.length > max ? rows.slice(rows.length - max) : rows, appendId: append.id };
    }
    return next;
}

/*
 * PSU's remount (handOver.js) starts the chart again from the props of New-UDEChart. The chart that
 * goes hands its rows over with the `data` it was mounted with. The new chart takes them only when it
 * is mounted with that same `data` (PSU passes the same object again); a chart New-UDDynamic built
 * anew brings new data and starts from it.
 */
const rows = createHandOver();

export function handOverLiveData(id, mountData, state) {
    rows.give(id, { mountData, state });
}

// the state the new chart continues with, or null to start from its own props
export function takeLiveData(id, mountData) {
    const handed = rows.take(id);
    return handed && handed.mountData === mountData ? { ...handed.state, data: mountData } : null;
}
