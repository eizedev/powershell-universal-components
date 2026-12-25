import { resolveColumn, resolveColumns } from "../../../shared/js/columns.js";
import { formatter } from "../../../shared/js/formatters.js";
import { layoutFacets, FACET_TEXT } from "./layout.js";
import { LARGE, CARTESIAN, breakAreaOf, list, num, axisTypeFor, unique, displayName, isPlainObject, valueFormatter, labelFormatter, titleOf, legendOf, gridOf, dataZoomOf, toolboxOf, markAreaOf, markLineOf, addStatisticLines, isHelperSeries, isMarkAreaSeries, MARK_AREA_ID, markPointOf, withEndName, axisBreaks, maxOf, minOf, axisKeys, itemValue, aggregate, groupRows, toTime, naturalOrder } from "./optionParts.js";
import { timeAxisLabel } from "./timeaxis.js";
import { addTrendLines } from "./trend.js";
import { cartesianTooltipFormatter, resolveTooltipMode } from "./tooltipMode.js";

// line, area, bar, scatter and step charts (buildOption.js), as one chart, a sparkline or small multiples

// whether a chart draws horizontal bars: -Horizontal on a bar chart; one rule for cartesian and facets
export function horizontalBars(props, type) {
    return Boolean(props.horizontal) && type === "bar";
}

export function cartesian(props_, rows, keys, ctx) {
    // -Normalize is a stack that sums to 100 %: everything that applies to stacks applies
    let props = props_.normalize ? { ...props_, stacked: true } : props_;
    const type = String(props.chartType).toLowerCase();
    const horizontal = horizontalBars(props, type);
    const axes = axisKeys(horizontal);
    const xKey = resolveColumn(props.x, keys) ?? keys[0];
    const yKeys = resolveColumns(props.y, keys);
    const groupKey = resolveColumn(props.groupBy, keys);
    const secondary = new Set(resolveColumns(props.secondaryY, keys));
    const sizeKey = resolveColumn(props.size, keys);
    if (yKeys.length === 0) {
        // all numeric columns except x and the group
        keys.filter((k) => k !== xKey && k !== groupKey && rows.some((r) => typeof r[k] === "number")).forEach((k) => yKeys.push(k));
    }
    const xValues = rows.map((r) => r[xKey]);
    const xType = axisTypeFor(xValues, props.xAxisType, type);
    // decided here because it depends on the axis: see zoomMode
    props = { ...props, zoomAuto: xType === "time" || unique(xValues).length > 60 };
    const fmt = valueFormatter(props, ctx.locale);
    const lfmt = labelFormatter(props, ctx.locale);
    // the axis pointer shows the exact value under the mouse: never a raw float
    const pointerFmt = fmt || formatter("number", ctx.locale);
    const xFmt = formatter(props.xFormat || (xType === "time" ? "date" : undefined), ctx.locale);
    const large = rows.length > LARGE;
    const seriesType = type === "area" || type === "step" ? "line" : type;
    const categories = xType === "category" ? unique(xValues).map(String) : undefined;

    // one series per y column, or per group value when -GroupBy is given (long data)
    const seriesDefs = [];
    if (groupKey) {
        const y = yKeys[0];
        // groups in natural order (P1, P2 ... P10), so legend and colours do not depend on row order
        const groups = unique(rows.map((r) => r[groupKey])).sort(naturalOrder);
        for (const g of groups) {
            seriesDefs.push({ name: String(g), y, filter: (r) => String(r[groupKey] ?? "") === String(g) });
        }
    } else {
        for (const y of yKeys) {
            seriesDefs.push({ name: displayName(y, props.y), y, filter: () => true });
        }
    }

    const series = seriesDefs.map((def, i) => {
        let data;
        if (categories) {
            // aligned to the categories; missing combinations stay empty (null)
            // one point per category and series; -Aggregate combines rows with the same category,
            // otherwise the last row wins
            const byCat = groupRows(rows, (r) => String(r[xKey] ?? ""), (r) => num(r[def.y]), def.filter);
            data = categories.map((c) => {
                const g = byCat.get(c);
                if (!g) return { value: null };
                return props.aggregate ? { value: aggregate(g.values, props.aggregate), rowIndex: g.rowIndex } : { value: g.values[g.values.length - 1], rowIndex: g.lastRowIndex };
            });
            if (large) {
                data = data.map((d) => d.value);
            }
        } else {
            data = [];
            const timeGroups = new Map();
            rows.forEach((r, rowIndex) => {
                if (def.filter(r)) {
                    const point = horizontal ? [num(r[def.y]), r[xKey]] : [xType === "value" ? num(r[xKey]) : r[xKey], num(r[def.y])];
                    // -Aggregate on a time or value axis: rows with the same x become one point
                    // (bucket dates first, e.g. to the day, when events should be counted per day)
                    if (props.aggregate && !horizontal && !sizeKey) {
                        const key = String(point[0]);
                        const seen = timeGroups.get(key);
                        if (seen) {
                            seen.values.push(point[1]);
                            return;
                        }
                        timeGroups.set(key, { point, values: [point[1]], rowIndex });
                        return;
                    }
                    if (sizeKey) {
                        point.push(num(r[sizeKey]));
                    }
                    data.push(large ? point : { value: point, rowIndex });
                }
            });
            for (const g of timeGroups.values()) {
                const point = [g.point[0], aggregate(g.values, props.aggregate)];
                data.push(large ? point : { value: point, rowIndex: g.rowIndex });
            }
        }
        const s = {
            type: seriesType,
            name: def.name,
            data,
            // a bar lights up alone, as the tooltip names it alone; a line lights up as a whole
            emphasis: { focus: seriesType === "bar" ? "self" : "series" },
            [axes.value]: secondary.has(def.y) ? 1 : 0
        };
        if (seriesType === "line") {
            s.smooth = Boolean(props.smooth);
            s.showSymbol = !large && data.length <= 200;
            if (type === "area") {
                s.areaStyle = { opacity: 0.25 };
            }
            if (type === "step") {
                s.step = "end";
            }
            if (large) {
                s.sampling = "lttb";
            }
        }
        if (seriesType === "bar" && large) {
            s.large = true;
        }
        if (seriesType === "scatter" && sizeKey) {
            // bubble: area grows with -Size (square root scale, 6 to 48 px)
            const sizes = rows.map((r) => num(r[sizeKey])).filter((v) => v !== null && v >= 0);
            const maxSize = Math.max(1, ...sizes);
            s.symbolSize = (v) => 6 + 42 * Math.sqrt(Math.max(0, (Array.isArray(v) ? v[2] : 0) || 0) / maxSize);
            s.itemStyle = { opacity: 0.75 };
            s.emphasis = { focus: "series", label: { show: true, formatter: (p) => p.seriesName, position: "top" } };
        } else if (seriesType === "scatter") {
            s.symbolSize = 8;
            if (large) {
                s.large = true;
            }
        }
        if (props.stacked && seriesType !== "scatter") {
            s.stack = secondary.has(def.y) ? "secondary" : "total";
        }
        if (props.dataLabels) {
            s.label = {
                show: true,
                position: seriesType === "bar" ? (props.stacked ? "inside" : horizontal ? "right" : "top") : "top",
                formatter: (p) => {
                    const v = Array.isArray(p.value) ? p.value[axes.valuePos] : p.value;
                    // in a 100 % stack, a label in a sliver below 4 % only collides with its neighbours
                    if (props.normalize && typeof v === "number" && v < 4) {
                        return "";
                    }
                    return v === null || v === undefined ? "" : lfmt(v);
                }
            };
            s.labelLayout = { hideOverlap: true };
        }
        if (props.negativeColor && seriesType === "bar") {
            const valueOf = (value) => (Array.isArray(value) ? value[axes.valuePos] : value);
            const color = (p) => (valueOf(p.value) < 0 ? props.negativeColor : p.color);
            // for the labels inside the bars (layout.js insideLabelColors): which fill a value gets
            color.negative = { color: props.negativeColor, valueOf };
            s.itemStyle = { color };
        }
        const mp = props.markPoint ? markPointOf(props, def.name, i === 0, fmt) : undefined;
        if (mp && !horizontal) {
            s.markPoint = mp;
        }
        if (i === 0) {
            const ml = markLineOf(props, horizontal, fmt);
            if (ml) {
                s.markLine = ml;
            }
        }
        return s;
    });
    addMarkArea(series, markAreaOf(props, xType, horizontal, ctx.colors.shade), Boolean(categories), seriesType);
    // -Band Lower, Upper: a shaded range (forecast, confidence, normal operating range) behind the
    // series, drawn as an invisible base plus the stacked difference
    const band = resolveColumns(props.band, keys);
    if (band.length === 2 && !horizontal) {
        const [lowKey, highKey] = band;
        const point = (r, v) => (categories ? v : [xType === "value" ? num(r[xKey]) : r[xKey], v]);
        // first row per category, looked up once (a find per category is quadratic)
        const rowOfCat = new Map();
        rows.forEach((x) => { const c = String(x[xKey] ?? ""); if (!rowOfCat.has(c)) rowOfCat.set(c, x); });
        const low = categories ? categories.map((c) => { const r = rowOfCat.get(c); return r ? num(r[lowKey]) : null; }) : rows.map((r) => point(r, num(r[lowKey])));
        const width = categories
            ? categories.map((c) => { const r = rowOfCat.get(c); return r && num(r[highKey]) !== null && num(r[lowKey]) !== null ? num(r[highKey]) - num(r[lowKey]) : null; })
            : rows.map((r) => point(r, num(r[highKey]) !== null && num(r[lowKey]) !== null ? num(r[highKey]) - num(r[lowKey]) : null));
        const bandName = props.bandName || `${displayName(lowKey, props.band)} - ${displayName(highKey, props.band)}`;
        series.unshift(
            { type: "line", name: bandName, data: width, stack: "__band", lineStyle: { opacity: 0 }, symbol: "none", areaStyle: { color: ctx.colors.shade }, tooltip: { show: false }, emphasis: { disabled: true }, silent: true },
            { type: "line", name: bandName, data: low, stack: "__band", lineStyle: { opacity: 0 }, symbol: "none", tooltip: { show: false }, emphasis: { disabled: true }, silent: true }
        );
        // the base must come first in the stack: ECharts stacks in series order
        const [w, l] = series.splice(0, 2);
        series.unshift(l, w);
    }

    // -Normalize: every category sums to 100 %; the original value stays on the item for the tooltip
    if (props.normalize && categories) {
        const totals = categories.map((_, i) => series.reduce((sum, s) => sum + Math.abs(itemValue(s.data[i]) || 0), 0));
        series.forEach((s) => {
            s.stack = "total";
            s.data = s.data.map((d, i) => {
                const raw = itemValue(d);
                // unrounded: rounded shares can sum to 100.01, and ECharts clips a bar beyond the axis max
                const share = raw === null || raw === undefined || totals[i] === 0 ? null : (raw / totals[i]) * 100;
                return { ...(d && typeof d === "object" ? d : {}), value: share, raw };
            });
        });
    }

    addTrendLines(series, props, { categories, xType, horizontal }, ctx, fmt);
    addStatisticLines(series, props, horizontal, fmt);

    const valueAxis = (index) => ({
        type: props.logScale ? "log" : "value",
        breaks: index === 0 ? axisBreaks(props.yBreaks, "value") : undefined,
        breakArea: index === 0 && props.yBreaks ? breakAreaOf(ctx.colors) : undefined,
        min: index === 0 ? props.yMin : undefined,
        max: index === 0 ? props.yMax : undefined,
        name: index === 0 ? props.yTitle : props.secondaryTitle,
        // numbers in the page's language also without -Format (ECharts itself writes 1,200 everywhere)
        axisLabel: { formatter: (v) => pointerFmt(v) },
        splitLine: { show: index === 0 }
    });
    const categoryAxis = {
        type: xType,
        breaks: axisBreaks(props.breaks, xType),
        breakArea: props.breaks ? breakAreaOf(ctx.colors) : undefined,
        name: props.xTitle,
        data: categories,
        boundaryGap: seriesType === "bar" || xType === "category" ? undefined : false,
        // -XFormat wins; a time axis without it gets dates at day boundaries (see timeaxis.js)
        axisLabel: xType === "time" ? timeAxisLabel(ctx.locale, props.xFormat && xFmt ? (v) => xFmt(v) : undefined) : props.xFormat && xFmt ? { formatter: (v) => xFmt(v), hideOverlap: true } : { hideOverlap: true }
    };
    const yAxes = secondary.size > 0 ? [valueAxis(0), valueAxis(1)] : [valueAxis(0)];
    if (props.normalize) {
        const pct100 = formatter("percent100:0", ctx.locale);
        yAxes[0] = { ...yAxes[0], max: (extent) => Math.max(100, extent.max), axisLabel: { formatter: (v) => pct100(v) } };
    }
    const visualMap = seriesType === "line" && !horizontal ? thresholdMap(props.thresholds, series) : undefined;
    // -TooltipMode (tooltipMode.js); scatter has no axis position to show, so it is always item
    const tipMode = cartesianTooltipMode(props, ctx.tooltipMode);
    const cartesianTooltip = () => {
        const pctF = formatter("percent100:1", ctx.locale);
        const pick = (v) => (Array.isArray(v) ? v[axes.valuePos] : v);
        // a 100 % stack keeps the original value on the item (only on a category axis, see -Normalize above)
        const rawOf = (p) => (props.normalize && p.data && typeof p.data === "object" && p.data.raw !== undefined ? p.data.raw : undefined);
        // the number behind an item: the original value in a 100 % stack, else the value on the value axis
        const valueOf = (p) => rawOf(p) ?? pick(p.value);
        // x of an item on a time or value axis, where every series holds only its own rows
        const xOf = (v) => (Array.isArray(v) ? v[axes.categoryPos] : undefined);
        // an unreadable date matches nothing (two of them would both read as null)
        const sameX = (a, b) => (xType === "time" ? toTime(a) !== null && toTime(a) === toTime(b) : String(a) === String(b));
        const pointAt = (i, ref) => {
            const data = Array.isArray(series[i].data) ? series[i].data : [];
            const d = categories ? data[ref.dataIndex] : data.find((e) => sameX(xOf(itemValue(e)), xOf(ref.value)));
            return d === undefined ? undefined : { data: d, value: itemValue(d) };
        };
        const tip = {
            trigger: tipMode === "item" ? "item" : "axis",
            axisPointer: { type: seriesType === "bar" ? "shadow" : "cross", label: { formatter: (p) => String((horizontal ? p.axisDimension === "y" : p.axisDimension === "x") ? (xFmt && xType !== "category" ? xFmt(p.value) : p.value) : pointerFmt(p.value)) } },
            // scatter keeps ECharts' own text, which hands the formatter each value of the point
            valueFormatter: fmt ? (v) => fmt(Array.isArray(v) ? v[v.length - 1] : v) : undefined,
            confine: true
        };
        if (seriesType === "scatter" && !props.normalize) {
            // ECharts' own text for a point (x, y and -Size)
            return tip;
        }
        tip.formatter = cartesianTooltipFormatter({
            mode: tipMode,
            series,
            valueOf,
            pointAt,
            // normalized: the share and the original value
            rowText: (p) => (rawOf(p) !== undefined ? `${pctF(p.value)} (${fmt ? fmt(rawOf(p)) : rawOf(p)})` : pointerFmt(pick(p.value))),
            // with -SecondaryY two stacks can show: name the second by its axis
            totalLabel: (stack, several) => (several && stack === "secondary" ? ctx.texts.totalSecondary : ctx.texts.total),
            header: (items) => {
                const p = items[0];
                if (p.axisValueLabel !== undefined) return p.axisValueLabel;
                if (categories) return p.name;
                const x = Array.isArray(p.value) ? p.value[axes.categoryPos] : undefined;
                return x === undefined ? p.name : xFmt ? xFmt(x) : String(x);
            },
            fmt: pointerFmt,
            state: ctx.tooltipState
        });
        return tip;
    };
    // the series that carries -MarkArea ranges is no series for the reader: no legend for it alone
    const legend = legendOf(props, series.filter((s) => !isMarkAreaSeries(s)).length > 1);
    return {
        title: titleOf(props),
        legend,
        visualMap,
        grid: withEndName(gridOf(props, legend, axisRows(horizontal, secondary)), props.xTitle, horizontal),
        tooltip: cartesianTooltip(),
        // auto: the axis position does not highlight every bar, only the one under the pointer lights up
        axisPointer: tipMode === "auto" && seriesType === "bar" ? { triggerEmphasis: false } : undefined,
        xAxis: horizontal ? yAxes : categoryAxis,
        yAxis: horizontal ? { ...categoryAxis, inverse: true } : yAxes,
        dataZoom: dataZoomOf(props, horizontal, legend.show && legend.bottom !== undefined),
        brush: props.brush ? { xAxisIndex: "all", brushLink: "all", brushType: "lineX", outOfBrush: { colorAlpha: 0.2 } } : undefined,
        toolbox: withoutHelperSeries(toolboxOf(props, true, ctx), series),
        series
    };
}

/*
 * The tooltip mode a cartesian chart uses: scatter is always item (no axis position to show),
 * sparklines and -Facet panels always axis (too small to hit, linked panels), else -TooltipMode
 * (none is applied by buildOption for every type). One place for buildOption and EChart.jsx.
 */
export function cartesianTooltipMode(props, resolved) {
    const type = String(props.chartType || "").toLowerCase();
    if (type === "scatter") return "item";
    if (props.sparkline || props.facet) return "axis";
    return resolved === "item" || resolved === "axis" ? resolved : "auto";
}

// whether a chart's tooltip reads the hovered element (EChart.jsx tracks it only then)
export function tooltipTracksHover(props) {
    const type = String(props.chartType || "line").toLowerCase();
    const resolved = resolveTooltipMode(props.tooltipMode, type);
    return CARTESIAN.has(type) && resolved !== "none" && cartesianTooltipMode({ ...props, chartType: type }, resolved) === "auto";
}

// ---- sparkline: a tiny trend without axes, for tiles and tables ----------------------------------

export function sparkline(props, rows, keys, ctx) {
    // too small to hit a point: always the values at the position
    const base = cartesian({ ...props, legend: "none", toolbox: false, zoom: "none", dataLabels: false, markLine: undefined }, rows, keys, { ...ctx, tooltipMode: "axis" });
    const last = (data) => {
        for (let i = data.length - 1; i >= 0; i--) {
            const v = itemValue(data[i]);
            if (v !== null && v !== undefined) {
                return i;
            }
        }
        return -1;
    };
    // the data series only: a trend line keeps its dash and gets no area, marker or smoothing, a
    // band's series keep their shading
    base.series.filter((s) => !isHelperSeries(s)).forEach((s) => {
        s.smooth = props.smooth !== false;
        s.showSymbol = false;
        s.symbolSize = 6;
        s.lineStyle = { width: 1.5 };
        if (s.type === "line" && props.chartType !== "line") {
            s.areaStyle = { opacity: 0.2 };
        }
        const i = last(s.data);
        if (i >= 0) {
            // the latest value stands out
            s.markPoint = { symbol: "circle", symbolSize: 6, label: { show: false }, data: [{ coord: Array.isArray(s.data[i].value) ? s.data[i].value : [i, s.data[i].value ?? s.data[i]] }] };
        }
    });
    const hide = (axis) => ({ ...axis, show: false, name: undefined });
    return {
        ...base,
        title: undefined,
        grid: { left: 2, right: 6, top: 4, bottom: 2, containLabel: false },
        xAxis: Array.isArray(base.xAxis) ? base.xAxis.map(hide) : hide(base.xAxis),
        yAxis: Array.isArray(base.yAxis) ? base.yAxis.map((a) => ({ ...hide(a), scale: true })) : { ...hide(base.yAxis), scale: true },
        tooltip: { ...base.tooltip, axisPointer: { type: "line" }, position: (pt) => [pt[0] + 10, 0] },
        dataZoom: [],
        toolbox: undefined,
        brush: undefined
    };
}

// -MarkArea: on a category axis ECharts fills whole categories only for a range on a bar series
// (a line's range runs between category centres, and one category alone has no width), so other
// chart types draw their ranges on an empty bar series of their own
function addMarkArea(series, markArea, categoryAxis, seriesType) {
    if (!markArea || !series.length) return;
    if (categoryAxis && seriesType !== "bar") {
        // a colour of its own: a series without one takes a palette slot and would shift the colours
        // of the series after it (with -Facet, a series first seen in a later cell)
        series.push({ type: "bar", id: MARK_AREA_ID, data: [], silent: true, tooltip: { show: false }, itemStyle: { color: "transparent" }, markArea });
    } else {
        series[0].markArea = markArea;
    }
}

// the toolbox's line, bar and stack switches change the data series only: the -MarkArea series stays
// a bar (as a line it would lose the category bands its ranges fill), a -Trend line stays a dashed
// line beside its series, never stacked onto them, and the two series of a -Band stay as they are
function withoutHelperSeries(toolbox, series) {
    const magic = toolbox && toolbox.feature && toolbox.feature.magicType;
    if (!magic || !series.some(isHelperSeries)) return toolbox;
    const data = series.map((s, i) => (isHelperSeries(s) ? -1 : i)).filter((i) => i >= 0);
    return { ...toolbox, feature: { ...toolbox.feature, magicType: { ...magic, seriesIndex: { line: data, bar: data, stack: data } } } };
}

// ---- small multiples: one small chart per value of -Facet, shared scale ------------------------

/*
 * -Thresholds on lines and areas: each stretch of the line in the colour of its band (red above the
 * SLA). Upper bounds ascending, as for the gauge; above the last bound the last colour stays. The
 * visualMap for the line series, or undefined without thresholds.
 */
function thresholdMap(thresholds, series) {
    const stops = list(thresholds).filter(isPlainObject).map((t) => ({ value: num(t.value), color: t.color })).filter((t) => t.value !== null && t.color).sort((a, b) => a.value - b.value);
    if (!stops.length) return undefined;
    const lines = series.map((s, i) => (s.type === "line" && !isHelperSeries(s) ? i : -1)).filter((i) => i >= 0);
    const pieces = stops.map((t, i) => ({ gt: i === 0 ? undefined : stops[i - 1].value, lte: t.value, color: t.color }));
    pieces.push({ gt: stops[stops.length - 1].value, color: stops[stops.length - 1].color });
    return { type: "piecewise", show: false, dimension: 1, seriesIndex: lines, pieces, outOfRange: { color: stops[stops.length - 1].color } };
}

// the rows gridOf leaves for the secondary value axis: along the top, horizontal bars' labels need a
// row there; at the right of upright charts, its top end meets the toolbox below a title
function axisRows(horizontal, secondary) {
    return { topAxis: horizontal && secondary.size > 0, toolboxAxis: !horizontal && secondary.size > 0 };
}

// the value of a data item as drawn: horizontal bars hold [value, category]
function drawnValue(d, horizontal) {
    const v = itemValue(d);
    return Array.isArray(v) ? v[axisKeys(horizontal).valuePos] : v;
}

/*
 * The values a value axis must show for these series: each value of an unstacked series, and per
 * stack (-Stacked: total, secondary) and position its sum, positive and negative values apart as
 * ECharts stacks them.
 */
function axisValues(series, horizontal) {
    const plain = [];
    const sums = new Map();
    series.forEach((s) => s.data.forEach((d, i) => {
        const value = drawnValue(d, horizontal);
        if (typeof value !== "number") return;
        if (!s.stack) {
            plain.push(value);
            return;
        }
        const v = itemValue(d);
        // a category item's position is its index, a point on a time or value axis its x
        const key = `${s.stack}\u0000${Array.isArray(v) ? v[axisKeys(horizontal).categoryPos] : i}\u0000${value < 0}`;
        sums.set(key, (sums.get(key) ?? 0) + value);
    }));
    return [...plain, ...sums.values()];
}

/*
 * One scale per value axis for all cells, comparable at a glance: [min, max] of every series on the
 * primary axis, and of every series on the secondary one (-SecondaryY), stacks by their sums.
 * -YMin and -YMax set the primary one; with -Normalize it keeps its own maximum of 100 %.
 */
function sharedScales(parts, props, horizontal) {
    const key = axisKeys(horizontal).value;
    return [0, 1].map((axis) => {
        // each cell stacks on its own
        const all = parts.flatMap((p) => axisValues(p.series.filter((s) => (s[key] ?? 0) === axis), horizontal));
        const max = all.length ? maxOf(all) : undefined;
        const min = all.length && minOf(all) < 0 ? minOf(all) : 0;
        if (axis > 0) return { min, max };
        return props.normalize ? { min: props.yMin ?? min } : { min: props.yMin ?? min, max: props.yMax ?? max };
    });
}

// a cell's data items with their rowIndex in all rows of the chart (events read the row there);
// indices: the position in all rows of each row of the cell
function inAllRows(data, indices) {
    return data.map((d) => (d && typeof d === "object" && d.rowIndex !== undefined ? { ...d, rowIndex: indices[d.rowIndex] } : d));
}

/*
 * The axes and series of one -Facet cell `i`. The category axis keeps its labels in every cell. On
 * upright charts a value axis shows its labels only beside the outer cells of a row (the first for
 * the primary axis, the last for the secondary one), as all cells share its scale. Horizontal bars
 * have their value axes as x axes, the primary along the bottom and the secondary along the top,
 * each cell with its labels. shared: { horizontal, columns, rowsOf, last, scales, axesPerCell }.
 */
function facetCell(p, i, shared) {
    const { horizontal, columns, rowsOf, last, scales, axesPerCell } = shared;
    const axes = axisKeys(horizontal);
    const col = i % columns;
    const category = horizontal ? p.yAxis : p.xAxis;
    const values = list(horizontal ? p.xAxis : p.yAxis);
    const shown = (k) => horizontal || (k === 0 ? col === 0 : col === columns - 1 || i === last);
    // the value labels of horizontal cells run along a narrow cell's width: drop those that overlap
    const valueLabel = (a, k) => ({ ...(a.axisLabel || {}), fontSize: FACET_TEXT.label, show: shown(k), hideOverlap: horizontal || undefined });
    // the shared scale; with -Normalize it has no max and the cell axis keeps its own (100 %)
    const valueAxes = values.map((a, k) => ({ ...a, gridIndex: i, ...scales[k], axisLabel: valueLabel(a, k), name: undefined, splitNumber: 3 }));
    const categoryAxis = { ...category, gridIndex: i, axisLabel: { ...(category.axisLabel || {}), fontSize: FACET_TEXT.label, hideOverlap: true } };
    // ids are unique across the chart: each cell has its own helper series. So are stack names:
    // ECharts stacks series of one name across all grids, so a cell would start on the one before
    const ownNames = (s) => ({ id: s.id === undefined ? undefined : `${s.id}-${i}`, ...(s.stack ? { stack: `${s.stack}-${i}` } : {}) });
    const ownAxes = (s) => ({ [axes.category]: i, [axes.value]: i * axesPerCell + (s[axes.value] ?? 0) });
    const series = p.series.map((s) => ({ ...s, ...ownNames(s), ...ownAxes(s), data: inAllRows(s.data, rowsOf[i]) }));
    return { categoryAxis, valueAxes, series };
}

export function facets(props, rows, keys, ctx) {
    const facetKey = resolveColumn(props.facet, keys);
    const values = unique(rows.map((r) => r[facetKey])).map(String);
    const columns = Math.max(1, Math.min(props.facetColumns || Math.min(4, values.length), values.length));
    // per cell the positions of its rows in all rows
    const rowsOf = values.map((v) => rows.flatMap((r, index) => (String(r[facetKey] ?? "") === v ? [index] : [])));
    // linked panels compare one position across all of them: always the values at the position
    const parts = rowsOf.map((indices) => cartesian({ ...props, facet: undefined, title: undefined, toolbox: false, legend: "none", zoom: "none", brush: false }, indices.map((index) => rows[index]), keys, { ...ctx, tooltipMode: "axis" }));
    const horizontal = horizontalBars(props, String(props.chartType).toLowerCase());
    const shared = { horizontal, columns, rowsOf, last: parts.length - 1, scales: sharedScales(parts, props, horizontal), axesPerCell: parts.length ? list(horizontal ? parts[0].xAxis : parts[0].yAxis).length : 1 };
    const categoryAxes = [];
    const valueAxes = [];
    const series = [];
    parts.forEach((p, i) => {
        const drawn = facetCell(p, i, shared);
        categoryAxes.push(drawn.categoryAxis);
        valueAxes.push(...drawn.valueAxes);
        series.push(...drawn.series);
    });
    // the series that carries -MarkArea ranges is no series for the reader: no legend entry
    const names = unique(series.filter((s) => !isMarkAreaSeries(s)).map((s) => s.name));
    // the cells are laid out for the drawn height: fitPlot lays them out again for the measured one,
    // so -Height 70vh or 30rem works; here a pixel -Height, or 400, gives the first layout
    const facetLayout = { names: values, columns, title: Boolean(props.title), toolbox: props.toolbox !== false, legend: names.length > 1 };
    const first = layoutFacets(facetLayout, /^\s*\d+(\.\d+)?\s*(px)?\s*$/.test(String(props.height ?? "")) ? parseFloat(props.height) : 400);
    return {
        title: props.title ? [titleOf(props), ...first.title] : first.title,
        facetLayout,
        legend: names.length > 1 ? { show: true, type: "scroll", bottom: 0, data: names } : { show: false },
        tooltip: { trigger: "axis", confine: true, valueFormatter: parts[0] ? parts[0].tooltip.valueFormatter : undefined },
        axisPointer: { link: [{ [axisKeys(horizontal).category]: "all" }] },
        grid: first.grid,
        xAxis: horizontal ? valueAxes : categoryAxes,
        yAxis: horizontal ? categoryAxes : valueAxes,
        toolbox: toolboxOf({ ...props, brush: false }, false, ctx),
        series
    };
}
