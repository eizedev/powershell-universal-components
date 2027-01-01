import { formatter, labelFormatSpec } from "../../../shared/js/formatters.js";
import { dateMs } from "../../../shared/js/isoDate.js";
import { textsFor } from "./texts.js";
import { ICONS, SPACES } from "./look.js";

/*
 * The parts every chart builder of buildOption.js uses: value helpers, statistics, -Aggregate, the
 * title, legend, grid, zoom, toolbox and mark lines, and -Options merged over the result.
 */

export const LARGE = 20000;

export const CARTESIAN = new Set(["line", "area", "bar", "scatter", "step"]);

export const ISO_DATE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

// ---- helpers ----------------------------------------------------------------------------------

export function list(value) {
    if (value === undefined || value === null || value === "") {
        return [];
    }
    return Array.isArray(value) ? value : [value];
}

export function num(value) {
    if (value === null || value === undefined || value === "") {
        return null;
    }
    const n = typeof value === "number" ? value : Number(value);
    return isNaN(n) ? null : n;
}

// A value from the data for an axis. ECharts reads an object there as options, such as a label's style
// with an image the browser would request, so an object or a list becomes text.
export function scalar(value) {
    return value !== null && typeof value === "object" ? String(value) : value;
}

export function isDateLike(value) {
    return typeof value === "string" && ISO_DATE.test(value);
}

export function axisTypeFor(values, requested, chartType) {
    if (requested && requested !== "auto") {
        return requested;
    }
    const sample = values.find((v) => v !== null && v !== undefined && v !== "");
    if (isDateLike(sample)) {
        return "time";
    }
    if (chartType === "scatter" && typeof sample === "number") {
        return "value";
    }
    return "category";
}

export function unique(values) {
    const seen = new Set();
    const out = [];
    for (const v of values) {
        const key = v === null || v === undefined ? "" : String(v);
        if (!seen.has(key)) {
            seen.add(key);
            out.push(v === null || v === undefined ? "" : v);
        }
    }
    return out;
}

export function quantile(sorted, q) {
    if (sorted.length === 0) {
        return null;
    }
    const pos = (sorted.length - 1) * q;
    const lo = Math.floor(pos);
    const hi = Math.ceil(pos);
    return lo === hi ? sorted[lo] : sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

// Tukey boxplot: [min, Q1, median, Q3, max] within 1.5 IQR, plus the outliers beyond
export function boxStats(values) {
    const sorted = values.filter((v) => v !== null).sort((a, b) => a - b);
    if (sorted.length === 0) {
        return { box: [null, null, null, null, null], outliers: [] };
    }
    const q1 = quantile(sorted, 0.25);
    const q2 = quantile(sorted, 0.5);
    const q3 = quantile(sorted, 0.75);
    const iqr = q3 - q1;
    const lowFence = q1 - 1.5 * iqr;
    const highFence = q3 + 1.5 * iqr;
    const inside = sorted.filter((v) => v >= lowFence && v <= highFence);
    return {
        box: [inside[0], q1, q2, q3, inside[inside.length - 1]],
        outliers: sorted.filter((v) => v < lowFence || v > highFence)
    };
}

// The name to show for a column: as the user wrote it (-Y Opened), not as PSU camelCased it (opened)
export function displayName(key, requested) {
    for (const r of list(requested)) {
        if (typeof r === "string" && r.toLowerCase() === String(key).toLowerCase()) {
            return r;
        }
    }
    return key;
}

export function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
}

/*
 * Deep merge of the user's -Options over the generated option. Objects merge key by key; arrays
 * merge element by element (series[0] of the user changes the first generated series); an object
 * given where the option has an array is merged into every element (yAxis: {...} for both axes).
 * Anything else replaces.
 */
export function mergeOptions(base, user) {
    if (user === undefined || user === null) {
        return base;
    }
    if (Array.isArray(base) && Array.isArray(user)) {
        const out = base.slice();
        user.forEach((u, i) => {
            out[i] = i < base.length ? mergeOptions(base[i], u) : u;
        });
        return out;
    }
    if (Array.isArray(base) && isPlainObject(user)) {
        return base.map((b) => mergeOptions(b, user));
    }
    if (isPlainObject(base) && isPlainObject(user)) {
        const out = { ...base };
        for (const [k, v] of Object.entries(user)) {
            // never merge into the prototype chain (a "__proto__" key from JSON)
            if (k === "__proto__" || k === "constructor" || k === "prototype") {
                continue;
            }
            out[k] = Object.prototype.hasOwnProperty.call(base, k) ? mergeOptions(base[k], v) : v;
        }
        return out;
    }
    return user;
}

// ---- common parts ------------------------------------------------------------------------------

export function valueFormatter(props, locale) {
    return formatter(props.format, locale);
}

// Value labels: -LabelFormat, else -Format with the short form for large numbers only, so
// 9.850.000,00 € becomes 9,9 Mio. € while 99,97 stays 99,97
export function labelFormatter(props, locale) {
    if (props.labelFormat) {
        return formatter(props.labelFormat, locale);
    }
    const full = formatter(props.format || "number", locale);
    const short = formatter(labelFormatSpec(props.format), locale);
    return (v) => (typeof v === "number" && Math.abs(v) >= 10000 ? short(v) : full(v));
}

export function titleOf(props) {
    if (!props.title && !props.subtitle) {
        return undefined;
    }
    return { text: props.title || "", subtext: props.subtitle || "", left: "center" };
}

export function legendOf(props, hasSeriesNames) {
    const position = (props.legend || (hasSeriesNames ? "bottom" : "none")).toLowerCase();
    if (position === "none") {
        return { show: false };
    }
    // scroll (default): one line with paging arrows; plain: wraps over as many lines as needed
    const legend = { show: true, itemGap: SPACES.normal, type: String(props.legendType || "scroll").toLowerCase() === "plain" ? "plain" : "scroll" };
    if (position === "top") {
        legend.top = props.title ? 50 : 10;
    } else if (position === "left" || position === "right") {
        legend[position] = 10;
        legend.orient = "vertical";
        legend.top = "middle";
    } else {
        legend.bottom = 0;
    }
    return legend;
}

// the height of one row of axis names above the plot
export const NAME_ROW = 24;

// where the toolbox starts below a title, and how far down its icons reach from its start (measured with
// ECharts 6.1: a margin of 20 px), in px
const TOOLBOX_BELOW_TITLE = 34;
export const TOOLBOX_MARGIN = 20;
const TOOLBOX_END = TOOLBOX_MARGIN + ICONS.size;
// the room for a label that stands on the plot's top edge: a reference line's, the top bar's value
export const EDGE_LABEL = 18;

/*
 * Where a plot starts, in px: at its own place, `titled` or `untitled`, but never under the toolbox's
 * icons (#409). above: the room between the icons and the plot, for what the chart draws there; a small
 * gap where it draws nothing. `bareTop` is the top without the toolbox: a tiny chart shows none
 * (responsive.js). ECharts ignores that key.
 */
export function plotTop(props, { titled = 60, untitled = 20, above = 9 } = {}) {
    const bareTop = props.title ? Math.max(titled, props.subtitle ? 80 : 0) : untitled;
    const icons = (props.title ? TOOLBOX_BELOW_TITLE : 0) + TOOLBOX_END + above;
    return { top: props.toolbox === false ? bareTop : Math.max(bareTop, icons), bareTop };
}

// the place of a plot (plotTop) that many px lower
export function lowered(place, by) {
    return { ...place, top: place.top + by, bareTop: place.bareTop + by };
}

// the room right of the plot for an axis name at the end of the x axis: the gap before the name and
// about 8 px per character, at every width (withEndName, the narrow rule in responsive.js; capped by
// layout.js capEndName); 0 without a name
export const END_NAME_GAP = 16;

export function endNameRoom(name) {
    return name ? END_NAME_GAP + 8 * String(name).length : 0;
}

// the name at the end of the option's first x axis, if it has one there (ECharts' default place)
export function endNameOf(option) {
    const x = list(option && option.xAxis)[0];
    return x && x.name && (x.nameLocation ?? "end") === "end" ? x.name : undefined;
}

// the grid with room right of the plot for a name at the end of an upright x axis: only for the charts
// that draw -XTitle there (cartesian.js); lying bars name their category axis elsewhere
export function withEndName(grid, name, lying = false) {
    const room = lying ? 0 : endNameRoom(name);
    return room > grid.right ? { ...grid, right: room } : grid;
}

/*
 * topAxis: a value axis along the top (the secondary axis of horizontal bars) whose labels need a row.
 * toolboxAxis: a value axis whose top end lies at the right, where the toolbox sits (the right axis of
 * -SecondaryY, the pareto share axis): its top label and its name need a row below the toolbox (#388).
 */
export function gridOf(props, legend, { topAxis = false, toolboxAxis = false } = {}) {
    const topWith = (toolbox) => {
        // the rows of names stand above the plot, below the title or the legend
        const rows = NAME_ROW * ((props.yTitle || props.secondaryTitle ? 1 : 0) + (topAxis ? 1 : 0) + (toolboxAxis && props.title && toolbox !== false ? 1 : 0));
        const untitled = legend.show && legend.top !== undefined ? 56 : toolbox === false ? 24 : TOOLBOX_END + EDGE_LABEL;
        return plotTop({ ...props, toolbox }, { titled: (props.subtitle ? 80 : 60) + rows, untitled: untitled + rows, above: EDGE_LABEL }).top;
    };
    // pins (-MarkPoint) reach 46 px above their point
    const inPlot = (props.dataLabels ? 16 : 0) + (props.markPoint ? 30 : 0);
    return {
        left: 12,
        right: String(props.zoomAxis || "x").toLowerCase() !== "x" && zoomMode(props).slider ? 40 : 24,
        ...lowered({ top: topWith(props.toolbox), bareTop: topWith(false) }, inPlot),
        bottom: (legend.show && legend.bottom !== undefined ? 30 : 8) + (zoomMode(props).slider ? 34 : 0),
        containLabel: true
    };
}

/*
 * -Zoom Auto (default): wheel zoom everywhere, plus the slider with its data preview where there is
 * a lot to scroll through - a time axis or more than 60 categories. props.zoomAuto carries that
 * decision from the builder.
 */
export function zoomMode(props) {
    let mode = String(props.zoom || "auto").toLowerCase();
    if (mode === "auto") {
        mode = props.zoomAuto ? "both" : "inside";
    }
    return { inside: mode === "inside" || mode === "both", slider: mode === "slider" || mode === "both" };
}

// the key a series names its value axis by: horizontal bars have their value axes as x axes
export function valueAxisKey(horizontal) {
    return horizontal ? "xAxisIndex" : "yAxisIndex";
}

// the key a series names its category (or time) axis by
export function categoryAxisKey(horizontal) {
    return valueAxisKey(!horizontal);
}

/*
 * The axes of a cartesian chart by its orientation: the keys its series name them by, and where a
 * point [x, y] holds its value and its category (horizontal bars hold [value, category]).
 */
export function axisKeys(horizontal) {
    return { value: valueAxisKey(horizontal), category: categoryAxisKey(horizontal), valuePos: horizontal ? 0 : 1, categoryPos: horizontal ? 1 : 0 };
}

// the value of a data item: an item object holds it in `value`, a plain number or point is it
export function itemValue(d) {
    return d && typeof d === "object" && !Array.isArray(d) ? d.value : d;
}

/*
 * -ZoomAxis: X zooms the axis the data runs along (default; for horizontal bars the vertical one),
 * Y the value axis (to look into small bars next to large ones), Both both. On the value axis the
 * mouse wheel needs Shift, so it does not fight the category zoom.
 */
export function dataZoomOf(props, horizontal, legendBottom = false) {
    const mode = zoomMode(props);
    const which = String(props.zoomAxis || "x").toLowerCase();
    const axes = [];
    if (which === "x" || which === "both") {
        axes.push({ axis: { [categoryAxisKey(horizontal)]: horizontal ? 0 : [0] }, vertical: horizontal, value: false });
    }
    if (which === "y" || which === "both") {
        axes.push({ axis: { [valueAxisKey(horizontal)]: [0] }, vertical: !horizontal, value: true });
    }
    const zooms = [];
    for (const { axis, vertical, value } of axes) {
        if (mode.inside) {
            zooms.push({ type: "inside", ...axis, filterMode: "none", zoomOnMouseWheel: value && which === "both" ? "shift" : true, moveOnMouseMove: !(value && which === "both") });
        }
        if (mode.slider) {
            zooms.push(vertical
                ? { type: "slider", ...axis, filterMode: "none", width: 16, right: 4, orient: "vertical" }
                : { type: "slider", ...axis, filterMode: "none", height: 22, bottom: legendBottom ? 34 : 8 });
        }
    }
    return zooms;
}

export function toolboxOf(props, cartesian, ctx = {}) {
    const exportIcons = ctx.exportIcons;
    if (props.toolbox === false) {
        return undefined;
    }
    const feature = {};
    if (cartesian) {
        feature.dataZoom = { yAxisIndex: "none" };
        if (props.brush) {
            feature.brush = { type: ["lineX", "clear"] };
        }
        feature.magicType = { type: ["line", "bar", "stack"] };
    }
    feature.restore = {};
    feature.saveAsImage = { name: props.exportFileName || props.title || "chart", pixelRatio: 2 };
    // custom features need their onclick in the very first setOption, or ECharts fails to bind it
    if (exportIcons && exportIcons.onCsv && exportIcons.onXlsx) {
        feature.myCsv = { show: true, title: "CSV", icon: exportIcons.csv, onclick: exportIcons.onCsv };
        feature.myXlsx = { show: true, title: "Excel", icon: exportIcons.xlsx, onclick: exportIcons.onXlsx };
    }
    if (exportIcons && exportIcons.onFullscreen) {
        feature.myFullscreen = { show: true, title: (ctx.texts ?? textsFor()).fullScreen, icon: exportIcons.fullscreen, onclick: exportIcons.onFullscreen };
    }
    return { show: true, itemSize: ICONS.size, itemGap: SPACES.normal, right: 8, top: props.title ? TOOLBOX_BELOW_TITLE : 0, feature };
}

/*
 * -MarkArea: shaded ranges such as maintenance windows or outages:
 * @{ from = '2026-11-03T02:00'; to = '2026-11-03T04:00'; name = 'Maintenance'; color = '...' }
 * axis = 'y' shades a value range (e.g. the SLA corridor) instead.
 */
export function markAreaOf(props, xType, horizontal, shade) {
    const items = list(props.markArea).filter(isPlainObject);
    if (items.length === 0) {
        return undefined;
    }
    const value = (v, axis) => (axis === "x" && xType === "time" && typeof v === "string" ? dateMs(v) : v);
    return {
        // the range belongs to no data series: hovering it highlights none, and it stays when a series
        // is hovered (ECharts needs a series to draw it on)
        silent: true,
        emphasis: { disabled: true },
        blur: { itemStyle: { opacity: 1 }, label: { opacity: 1 } },
        label: { position: "insideTop" },
        data: items.map((m) => {
            const axis = (m.axis || "x").toLowerCase();
            const key = (axis === "x") !== horizontal ? "xAxis" : "yAxis";
            const start = { name: m.name || "", [key]: value(m.from, axis), itemStyle: { color: m.color || shade } };
            return [isPlainObject(m.label) ? { ...start, label: m.label } : start, { [key]: value(m.to, axis) }];
        })
    };
}

/*
 * markLine entries from PowerShell: "median", "average", "min", "max" (of each series) or
 * @{ value = 48; name = 'SLA'; axis = 'y' } for a fixed line. Labels sit above the line's end;
 * placeStatisticLabels moves those of statistic lines that lie below another series' line.
 */
export function markLineOf(props, horizontal, fmt) {
    const items = list(props.markLine);
    if (items.length === 0) {
        return undefined;
    }
    const data = [];
    for (const item of items) {
        if (typeof item === "string") {
            const t = item.toLowerCase();
            if (["median", "average", "min", "max"].includes(t)) {
                data.push({ type: t, name: t.charAt(0).toUpperCase() + t.slice(1) });
            }
        } else if (isPlainObject(item) && item.value !== undefined) {
            const axis = (item.axis || (horizontal ? "x" : "y")).toLowerCase();
            const line = { name: item.name || "", [axis === "x" ? "xAxis" : "yAxis"]: item.value };
            if (item.color) {
                line.lineStyle = { color: item.color };
            }
            data.push(line);
        }
    }
    return {
        symbol: ["none", "none"],
        label: { formatter: (p) => `${p.name ? p.name + ": " : ""}${fmt ? fmt(p.value) : p.value}`, position: "insideEndTop" },
        lineStyle: { type: "dashed" },
        data
    };
}

/*
 * The ground behind a line's text is made for the theme's text colour (themes.js). A colour the app sets for the
 * text in -Options gets one it can be read on, unless the app sets the ground too.
 */
export function groundLineLabels(option, groundOf) {
    const grounded = (part, line) => (part.label?.color && (part.label.backgroundColor ?? line?.label?.backgroundColor) === undefined ? { ...part, label: { ...part.label, backgroundColor: groundOf(part.label.color) } } : part);
    const series = list(option.series).map((s) => {
        if (!isPlainObject(s?.markLine)) return s;
        const line = grounded(s.markLine);
        return { ...s, markLine: Array.isArray(line.data) ? { ...line, data: line.data.map((item) => (isPlainObject(item) ? grounded(item, s.markLine) : item)) } : line };
    });
    return option.series ? { ...option, series } : option;
}

// -MarkLine statistics belong to every series of a cartesian chart; fixed lines only to the first,
// which has them from markLineOf already
export function addStatisticLines(series, props, horizontal, fmt) {
    const statistics = list(props.markLine).filter((m) => typeof m === "string");
    if (statistics.length === 0) {
        return;
    }
    // the data series after the first, which has its lines from markLineOf already; a trend line or a
    // band's helper series keeps its own mark lines (a trend's target line) and gets no statistic
    series.filter((s) => !isHelperSeries(s)).slice(1).forEach((s) => {
        s.markLine = markLineOf({ markLine: statistics }, horizontal, fmt);
    });
    placeStatisticLabels(series, horizontal);
}

// the series the module adds beside the data: a -Trend line, the two series of a -Band, the
// series that carries -MarkArea ranges on a category axis, the cumulative share of -Type pareto
export function isHelperSeries(s) {
    return isTrendSeries(s) || isParetoId(s.id) || isMarkAreaSeries(s) || s.stack === "__band";
}

// the id prefix of a -Trend line (trend.js); faceted charts add the cell's index
export const TREND_ID = "__trend";
export function isTrendSeries(s) {
    return String((s && s.id) || "").startsWith(TREND_ID);
}

// the id prefix of the cumulative share line of -Type pareto (pareto.js); seriesIds.js adds its place
export const PARETO_ID = "__pareto";
export function isParetoId(id) {
    return String(id ?? "").startsWith(PARETO_ID);
}

// the empty bar series that carries -MarkArea ranges on a category axis (cartesian.js addMarkArea);
// faceted charts add the cell's index to its id, as ids must be unique
export const MARK_AREA_ID = "__markArea";
export function isMarkAreaSeries(s) {
    return String(s.id || "").startsWith(MARK_AREA_ID);
}

// the value a statistic line is drawn at, as ECharts computes it (marker/markerHelper.js numCalculate)
const STATISTICS = {
    average: (v) => AGGREGATES.avg(v),
    median: (v) => quantile([...v].sort((a, b) => a - b), 0.5),
    min: (v) => AGGREGATES.min(v),
    max: (v) => AGGREGATES.max(v)
};

// a data item as built: a number, { value }, [x, y] or { value: [x, y] } ([y, x] for horizontal bars)
function pointOf(item, index, horizontal) {
    const point = item && typeof item === "object" && !Array.isArray(item) ? item.value : item;
    return Array.isArray(point) ? { x: point[horizontal ? 1 : 0], value: num(point[horizontal ? 0 : 1]) } : { x: index, value: num(point) };
}

// each series' values as drawn: a stacked series on top of the earlier ones of its stack with the same
// sign (ECharts' default stackStrategy), matched by x on a time or value axis, by position otherwise
function drawnValues(series, horizontal) {
    const stacks = new Map();
    return series.map((s) => {
        const sums = s.stack ? stacks.get(s.stack) ?? new Map() : null;
        if (sums) {
            stacks.set(s.stack, sums);
        }
        return (s.data || []).map((item, i) => {
            const { x, value } = pointOf(item, i, horizontal);
            if (!sums || value === null) {
                return value;
            }
            const key = `${x}|${value < 0 ? "-" : "+"}`;
            sums.set(key, (sums.get(key) ?? 0) + value);
            return sums.get(key);
        });
    });
}

// highest line: label above; lowest: below; one in between: away from its nearer neighbour
function labelSide(lines, rank) {
    if (rank === 0) {
        return "insideEndTop";
    }
    if (rank === lines.length - 1) {
        return "insideEndBottom";
    }
    const gapAbove = lines[rank - 1].value - lines[rank].value;
    const gapBelow = lines[rank].value - lines[rank + 1].value;
    return gapBelow <= gapAbove ? "insideEndTop" : "insideEndBottom";
}

/*
 * The labels of statistic lines of several series, by where the lines lie, so the labels of close
 * lines face away from each other. Each statistic is ordered on its own, among the series on the same
 * value axis; equal values keep the series order. A line alone there keeps the series' position (from
 * markLineOf or -Options); a position set here on a line item wins over the series' one.
 */
export function placeStatisticLabels(series, horizontal) {
    const drawn = drawnValues(series, horizontal);
    const groups = new Map();
    series.forEach((s, i) => {
        const values = drawn[i].filter((v) => v !== null);
        for (const item of (s.markLine && s.markLine.data) || []) {
            if (STATISTICS[item.type] && values.length) {
                const key = `${item.type}|${s[valueAxisKey(horizontal)] ?? 0}`;
                groups.set(key, [...(groups.get(key) ?? []), { item, value: STATISTICS[item.type](values) }]);
            }
        }
    });
    for (const lines of [...groups.values()].filter((g) => g.length > 1)) {
        lines.sort((a, b) => b.value - a.value);
        lines.forEach((line, rank) => {
            line.item.label = { position: labelSide(lines, rank) };
        });
    }
}

// ---- axis breaks -----------------------------------------------------------------------------------

/*
 * -Breaks / -YBreaks: @{ start; end; gap } from PowerShell. On a time axis start and end may be ISO
 * dates; ECharts wants epoch milliseconds there. gap defaults to a thin '1%' so the cut stays visible.
 */
/*
 * -MarkPoint: pins on single values. 'min', 'max', 'average' pin that value of every series;
 * @{ x = 'Thu'; y = 306; label = 'Outage' } pins a given point (on -Series, or the first series).
 */
export function markPointOf(props, seriesName, isFirst, fmt) {
    const data = [];
    for (const item of list(props.markPoint)) {
        if (typeof item === "string") {
            const t = item.toLowerCase();
            if (["min", "max", "average"].includes(t)) {
                data.push({ type: t, name: t.charAt(0).toUpperCase() + t.slice(1) });
            }
        } else if (isPlainObject(item) && item.x !== undefined && item.y !== undefined) {
            const target = item.series === undefined ? isFirst : String(item.series) === seriesName;
            if (target) {
                data.push({ coord: [item.x, item.y], value: item.label ?? item.y, name: item.label ?? "" });
            }
        }
    }
    if (data.length === 0) {
        return undefined;
    }
    return {
        symbol: "pin",
        symbolSize: 46,
        label: { color: "#fff", formatter: (p) => (typeof p.value === "number" ? (fmt ? fmt(p.value) : String(Math.round(p.value * 100) / 100)) : String(p.value ?? "")) },
        data
    };
}

// the first series colour: of -Palette, else of the page's palette (--psu-chart-1)
export function firstColor(props, ctx) {
    return (Array.isArray(props.palette) && props.palette[0]) || ctx.colors.palette[0];
}

// the look of the gaps -Breaks and -YBreaks cut: the shade behind bands, with a border (themes.js)
export function breakAreaOf(colors) {
    return { itemStyle: { color: colors.shade, borderColor: colors.shadeBorder, borderWidth: 1 }, zigzagAmplitude: 2 };
}

export function axisBreaks(list_, axisType) {
    const items = list(list_);
    if (items.length === 0 || axisType === "category") {
        return undefined;
    }
    const toValue = (v) => (axisType === "time" && typeof v === "string" ? dateMs(v) : num(v));
    const out = items
        .filter(isPlainObject)
        .map((b) => ({ start: toValue(b.start), end: toValue(b.end), gap: b.gap ?? "1%" }))
        .filter((b) => b.start !== null && b.end !== null && !isNaN(b.start) && !isNaN(b.end) && b.end > b.start);
    // ECharts does not allow mixing percentage and absolute gaps within one axis
    if (out.some((b) => typeof b.gap === "string") && out.some((b) => typeof b.gap !== "string")) {
        out.forEach((b) => {
            b.gap = typeof b.gap === "string" ? b.gap : "1%";
        });
    }
    return out.length ? out : undefined;
}

// ---- -Aggregate: rows with the same key combined --------------------------------------------------

// every function gets the non-empty values and returns null for none (a gap, not a 0); loops instead of
// Math.min(...v), which overflows the call stack for groups of a few hundred thousand rows
export const AGGREGATES = {
    sum: (v) => (v.length ? v.reduce((a, b) => a + b, 0) : null),
    avg: (v) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null),
    min: (v) => (v.length ? v.reduce((a, b) => (b < a ? b : a)) : null),
    max: (v) => (v.length ? v.reduce((a, b) => (b > a ? b : a)) : null)
};

export const maxOf = AGGREGATES.max;

export const minOf = AGGREGATES.min;

// values of the rows that share a key -> one value; without a mode the last row wins (as without -Aggregate)
export function aggregate(values, mode) {
    const name = String(mode || "").toLowerCase();
    // count counts rows, also those without a value
    if (name === "count") {
        return values.length;
    }
    const fn = AGGREGATES[name];
    if (!fn) {
        return values.length ? values[values.length - 1] : null;
    }
    return fn(values.filter((v) => v !== null && v !== undefined));
}

// rows grouped by key, in first-seen order: [{ key, values, rowIndex (first row), lastRowIndex }]
export function groupRows(rows, keyOf, valueOf, filter = () => true) {
    const groups = new Map();
    rows.forEach((r, rowIndex) => {
        if (!filter(r)) return;
        const key = keyOf(r);
        let g = groups.get(key);
        if (!g) {
            g = { key, values: [], rowIndex, lastRowIndex: rowIndex };
            groups.set(key, g);
        }
        g.values.push(valueOf(r));
        g.lastRowIndex = rowIndex;
    });
    return groups;
}

// ---- small statistics helpers --------------------------------------------------------------------

export function toTime(v) {
    if (typeof v === "number") return v;
    const t = dateMs(v);
    return Number.isNaN(t) ? null : t;
}

export function visualMapOf(values, props, ctx, extra) {
    const nums = values.filter((v) => v !== null);
    return {
        min: props.min ?? (nums.length ? minOf(nums) : 0),
        max: props.max ?? (nums.length ? maxOf(nums) : 1),
        calculable: true,
        orient: "horizontal",
        left: "center",
        bottom: 0,
        formatter: formatter(props.format, ctx.locale) || undefined,
        ...extra
    };
}

// Hierarchy from a list of path columns (-Path Region, Country, City) or a "/"-separated column
export function hierarchy(rows, pathKeys, vKey) {
    const root = { children: [] };
    rows.forEach((r, rowIndex) => {
        const parts = pathKeys.length === 1 ? String(r[pathKeys[0]] ?? "").split("/").filter(Boolean) : pathKeys.map((k) => String(r[k] ?? ""));
        let node = root;
        parts.forEach((part, depth) => {
            node.children = node.children || [];
            let child = node.children.find((c) => c.name === part);
            if (!child) {
                child = { name: part };
                node.children.push(child);
            }
            if (depth === parts.length - 1) {
                child.value = (child.value || 0) + (num(r[vKey]) || 0);
                child.rowIndex = rowIndex;
            }
            node = child;
        });
    });
    return root.children;
}

/*
 * Removes undefined keys and makes every formatter return a string: ECharts calls string methods on
 * a formatter's result, and a number or null there throws ("t.replace is not a function").
 */
export function normalize(value) {
    if (Array.isArray(value)) {
        return value.map(normalize);
    }
    if (isPlainObject(value)) {
        const out = {};
        for (const [k, v] of Object.entries(value)) {
            if (v === undefined) {
                continue;
            }
            out[k] = k === "formatter" && typeof v === "function"
                ? (...args) => {
                    const r = v(...args);
                    return r === null || r === undefined ? "" : String(r);
                }
                : normalize(v);
        }
        return out;
    }
    return value;
}

// natural order of names (P1, P2 ... P10), so legends and colours do not depend on the rows' order
export const naturalOrder = (a, b) => String(a).localeCompare(String(b), undefined, { numeric: true });

/*
 * A point in time as ms since 1970: numbers as they are, digits only as a number ("1700000000000"),
 * PowerShell 5.1's "/Date(1700000000000)/", anything else through dateMs (ISO 8601). NaN when
 * none of them reads it.
 */
export function toMs(v) {
    if (typeof v === "number") return v;
    const s = String(v ?? "").trim();
    const wrapped = /^\/Date\((-?\d+)[^)]*\)\/$/.exec(s);
    if (wrapped) return Number(wrapped[1]);
    if (/^-?\d+$/.test(s)) return Number(s);
    return s ? dateMs(s) : NaN;
}
