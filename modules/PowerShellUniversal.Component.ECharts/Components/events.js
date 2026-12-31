import { resolveColumn } from "../../../shared/js/columns.js";
import { formatter } from "../../../shared/js/formatters.js";
import { html, trusted } from "./html.js";
import { SPACES } from "./look.js";
import { num, unique, displayName, titleOf, plotTop, legendOf, gridOf, dataZoomOf, zoomMode, toolboxOf, maxOf, minOf, naturalOrder, toMs } from "./optionParts.js";
import { timeAxisLabel } from "./timeaxis.js";

/*
 * events: one circle per row at its -Start time in its -X lane, coloured by -GroupBy, sized by -Size
 * (incidents per service, deployments per system). The rows of a gantt work as they are.
 *
 * Two styles (-EventStyle):
 * - Lanes: one time line per lane, the circles on it (ECharts singleAxis). Every line has the same
 *   min and max, so one zoom moves them together (ECharts zooms each axis by percent of its extent).
 * - Grid: one time axis, the lanes as categories on the y axis; it stays readable with many lanes.
 * Auto takes Lanes while each lane gets LANE_PX of the chart's height. The height is known only when
 * the chart is drawn: events() builds the Grid option and keeps what Lanes needs in `eventLanes`;
 * eventsForChart() picks the style for the drawn height (EChart.jsx, on every resize).
 * -Options for grid, xAxis and yAxis apply to Grid only: Lanes has none of them. -ColorMap and the
 * -Options of a series reach every lane of its group.
 */
export const LANE_PX = 50;
// circle diameter in px: without -Size, and the range of -Size
const DOT = 10;
const MIN_DOT = 6;
const MAX_DOT = 30;
// the widest lane name in px; longer ones are cut with an ellipsis
const NAME_PX = 180;

export function events(props, rows, keys, ctx) {
    const laneKey = resolveColumn(props.x, keys) ?? keys[0];
    const timeKey = resolveColumn(props.start ?? "start", keys);
    const groupKey = resolveColumn(props.groupBy, keys);
    const sizeKey = resolveColumn(props.size, keys);
    const lanes = unique(rows.map((r) => r[laneKey])).map(String);
    const groups = groupKey ? unique(rows.map((r) => r[groupKey])).map(String).sort(naturalOrder) : [displayName(laneKey, props.x)];
    const points = rows
        .map((r, rowIndex) => ({ r, rowIndex, t: toMs(r[timeKey]), size: sizeKey ? num(r[sizeKey]) : null }))
        .filter((p) => !isNaN(p.t));
    const sizes = points.map((p) => p.size).filter((v) => v !== null && v > 0);
    const maxSize = sizes.length ? maxOf(sizes) : 0;
    const dot = (size) => (sizeKey && maxSize > 0 ? MIN_DOT + (MAX_DOT - MIN_DOT) * Math.sqrt(Math.max(0, size || 0) / maxSize) : DOT);
    const dt = formatter("datetime", ctx.locale);
    const sizeFmt = formatter(props.format || "number", ctx.locale);
    const legend = legendOf(props, groups.length > 1);
    // the group's points (those `keep` takes); `coord(p)` gives a point's position on its axes
    const dataOf = (g, coord, keep = () => true) => points
        .filter((p) => (!groupKey || String(p.r[groupKey] ?? "") === g) && keep(p))
        .map((p) => ({ value: coord(p), symbolSize: dot(p.size), rowIndex: p.rowIndex }));
    const laneOf = (p) => lanes.indexOf(String(p.r[laneKey] ?? ""));
    const option = {
        title: titleOf(props),
        legend,
        tooltip: {
            trigger: "item",
            confine: true,
            formatter: (p) => {
                const row = rows[p.data.rowIndex] || {};
                const size = sizeKey ? html`<br/>${displayName(sizeKey, props.size)}: ${sizeFmt(num(row[sizeKey]))}` : "";
                return html`${trusted(p.marker)}<b>${String(row[laneKey] ?? "")}</b>${groupKey ? " · " + p.seriesName : ""}<br/>${dt(toMs(row[timeKey]))}${size}`;
            }
        },
        grid: gridOf({ ...props, dataLabels: false, zoomAuto: true }, legend),
        xAxis: { type: "time", splitLine: { show: true }, axisLabel: timeAxisLabel(ctx.locale) },
        // every lane named, long names cut (the tooltip has them whole)
        yAxis: { type: "category", data: lanes, inverse: true, axisTick: { show: false }, splitLine: { show: true }, axisLabel: { interval: 0, width: NAME_PX, overflow: "truncate" } },
        // the slider's outline of scattered points is noise
        dataZoom: dataZoomOf({ ...props, zoomAuto: true }, false, legend.show && legend.bottom !== undefined).map((z) => (z.type === "slider" ? { ...z, showDataShadow: false } : z)),
        toolbox: toolboxOf(props, false, ctx),
        series: groups.map((g) => ({ type: "scatter", name: g, itemStyle: { opacity: 0.8 }, emphasis: { focus: "series" }, data: dataOf(g, (p) => [p.t, laneOf(p)]) }))
    };
    const style = String(props.eventStyle || "auto").toLowerCase();
    if (style === "grid" || lanes.length === 0) {
        return option;
    }
    const times = points.map((p) => p.t);
    // a little room at both ends, so the first and last circle are whole
    const pad = times.length ? Math.max((maxOf(times) - minOf(times)) * 0.02, 60000) : 0;
    return {
        ...option,
        eventLanes: {
            forced: style === "lanes",
            lanes,
            min: times.length ? minOf(times) - pad : undefined,
            max: times.length ? maxOf(times) + pad : undefined,
            largest: sizeKey && maxSize > 0 ? MAX_DOT : DOT,
            zoom: zoomMode({ ...props, zoomAuto: true }),
            axisLabel: timeAxisLabel(ctx.locale),
            series: groups.flatMap((g) => lanes.map((_, lane) => ({
                type: "scatter",
                name: g,
                coordinateSystem: "singleAxis",
                singleAxisIndex: lane,
                // translucent, so events at nearly the same time stay apart
                itemStyle: { opacity: 0.8 },
                emphasis: { focus: "series" },
                data: dataOf(g, (p) => [p.t], (p) => laneOf(p) === lane)
            })))
        }
    };
}

/*
 * The events option for a chart `height` px high: Lanes when they are asked for or each gets LANE_PX,
 * the Grid option otherwise. Options of other chart types pass unchanged.
 */
export function eventsForHeight(option, height) {
    if (!option || !option.eventLanes) return option;
    const { eventLanes: l, ...grid } = option;
    if (!l.forced && !(height / l.lanes.length >= LANE_PX)) return grid;
    const legendBottom = grid.legend && grid.legend.show && grid.legend.bottom !== undefined;
    // bands of title and toolbox on top; time labels, zoom slider and legend below
    const { text: title, subtext: subtitle } = grid.title ?? {};
    const { top } = plotTop({ title, subtitle, toolbox: Boolean(grid.toolbox) && grid.toolbox.show !== false }, { untitled: 16 });
    const bottom = 28 + (l.zoom.slider ? 34 : 0) + (legendBottom ? 30 : 0);
    const laneHeight = Math.max(12, (height - top - bottom) / l.lanes.length);
    // the lane names left of the lines: about 7 px per character, at most NAME_PX
    const left = 20 + Math.min(NAME_PX, Math.max(40, 7 * Math.max(...l.lanes.map((n) => n.length))));
    // the lines have no height (see below), so a mouse between them would zoom nothing: one more
    // axis, never drawn, covers the whole area of the lanes and takes the wheel and drag for all
    const all = [...l.lanes.map((_, i) => i), l.lanes.length];
    const hidden = { show: false };
    // zoomed in, events outside the window go: ECharts would draw them across the lane names
    const dataZoom = [];
    if (l.zoom.inside) dataZoom.push({ type: "inside", singleAxisIndex: all, filterMode: "filter" });
    if (l.zoom.slider) dataZoom.push({ type: "slider", singleAxisIndex: all, filterMode: "filter", showDataShadow: false, height: 22, bottom: legendBottom ? 34 : 8 });
    return {
        ...grid,
        grid: undefined,
        xAxis: undefined,
        yAxis: undefined,
        singleAxis: l.lanes.map((name, i) => ({
            type: "time",
            min: l.min,
            max: l.max,
            // ECharts puts the circles in the middle of an axis' box and its line at the bottom: a box
            // of no height in the lane's middle puts the circles on the line
            top: top + (i + 0.5) * laneHeight,
            height: 0,
            left,
            right: 24,
            name,
            nameLocation: "start",
            nameGap: SPACES.normal,
            nameTruncate: { maxWidth: left - 20, ellipsis: "…" },
            axisTick: { show: i === l.lanes.length - 1 },
            splitLine: { show: false },
            // the time labels once, below the last line, clear of its largest circle
            axisLabel: { ...l.axisLabel, show: i === l.lanes.length - 1, margin: l.largest / 2 + 6 }
        })).concat({
            type: "time",
            min: l.min,
            max: l.max,
            top,
            height: laneHeight * l.lanes.length,
            left,
            right: 24,
            axisLine: hidden,
            axisTick: hidden,
            axisLabel: hidden,
            splitLine: hidden,
            axisPointer: hidden
        }),
        dataZoom,
        // the lanes' series carry what was set on the Grid series of their group after they were built
        // (-ColorMap, -Options): same name, same style
        series: l.series.map((s) => ({
            ...(grid.series || []).find((g) => g.name === s.name),
            // the lane's own place and points, not the Grid's; an id would repeat on every lane
            id: undefined,
            xAxisIndex: undefined,
            yAxisIndex: undefined,
            coordinateSystem: "singleAxis",
            singleAxisIndex: s.singleAxisIndex,
            data: s.data
        }))
    };
}

// the style each chart was last drawn in
const drawnStyle = new WeakMap();

/*
 * eventsForHeight for a chart instance, and whether its style changed since its last draw: then the
 * other style's axes and zoom must go entirely (EChart.jsx draws without merging).
 */
export function eventsForChart(chart, option, height) {
    const styled = eventsForHeight(option, height);
    const style = option && option.eventLanes ? (styled.singleAxis ? "lanes" : "grid") : null;
    const restyled = style !== null && drawnStyle.has(chart) && drawnStyle.get(chart) !== style;
    drawnStyle.set(chart, style);
    return { option: styled, restyled };
}
