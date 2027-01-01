import { pickColumns } from "../../../shared/js/columns.js";

/*
 * Values from ECharts events turned into something PowerShell can use: a time (epoch ms) on a time axis
 * becomes an ISO string, the index of a category its name.
 */
function axisValue(axis, value) {
    if (typeof value !== "number") return value;
    if (axis?.type === "time") return new Date(value).toISOString();
    if (axis?.type === "category" && axis.data?.length) {
        const item = axis.data[Math.max(0, Math.min(axis.data.length - 1, Math.round(value)))];
        return item && typeof item === "object" ? item.value : item;
    }
    return value;
}

/*
 * `value` of a click on a series of the drawn option: its first entry as the axis it stands on shows it.
 * That is the first x axis, or the y axis where the series says so (encode: the lane of a gantt bar).
 * The other entries stay as they are; `row` has the times of a gantt bar as the data gives them.
 */
export function clickValue(option, seriesIndex, value) {
    if (!Array.isArray(value)) return value;
    const series = option.series?.[seriesIndex] || {};
    const onY = [series.encode?.y].flat()[0] === 0;
    const axis = onY ? option.yAxis?.[series.yAxisIndex || 0] : option.xAxis?.[0];
    return value.map((v, i) => (i === 0 ? axisValue(axis, v) : v));
}

// the ends of a selected or zoomed range, on the first x axis of the drawn option
export function rangeValue(option, from, to) {
    const axis = option.xAxis?.[0];
    return { from: axisValue(axis, from), to: axisValue(axis, to) };
}

// the data rows of the lines a parallel chart still shows after the reader dragged along an axis, and whether any is left out
export function shownLines(chart, data, columns) {
    const rows = [];
    let filtered = false;
    chart.getModel().eachSeriesByType("parallel", (series) => {
        const raw = series.getRawData();
        filtered = filtered || series.getRawIndicesByActiveState("inactive").length > 0;
        series.getRawIndicesByActiveState("active").forEach((i) => {
            const row = data[raw.getRawDataItem(i)?.rowIndex];
            if (row) rows.push(pickColumns(row, columns));
        });
    });
    return { filtered, rows };
}
