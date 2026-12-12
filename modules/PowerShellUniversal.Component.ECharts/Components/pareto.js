import { resolveColumn, resolveColumns } from "../../../shared/js/columns.js";
import { BASE_FONT } from "./fonts.js";
import { formatter } from "./formatters.js";
import { html, joinHtml, trusted } from "./html.js";
import { num, unique, naturalOrder, displayName, valueFormatter, labelFormatter, titleOf, legendOf, gridOf, dataZoomOf, toolboxOf, markLineOf, addStatisticLines, aggregate, groupRows } from "./optionParts.js";

/*
 * -Type pareto (buildOption.js): the categories as bars, largest first, and the cumulative share of the
 * total as a line on a second axis from 0 to 100 %, with a reference line at -ParetoThreshold. The bars
 * after the category where the running share reaches the threshold keep their colour at reduced opacity.
 * With -GroupBy the bars stack per group, ranked by the category's total; the line runs on the totals.
 * Colours, widths, dashes and the dimming come from the --psu-chart-pareto-* tokens (themes.js).
 */

// the id of the cumulative share line: a helper series (optionParts.js isHelperSeries)
export const PARETO_ID = "__pareto";

export const DEFAULT_THRESHOLD = 80;

// the indices of the values, largest first; equal values keep their order (Array.prototype.sort is stable)
export function paretoOrder(values) {
    return values.map((_, i) => i).sort((a, b) => values[b] - values[a]);
}

// the running share of the total in percent; the last is 100. null when the total is not above 0
export function cumulativeShares(values) {
    const total = values.reduce((a, b) => a + b, 0);
    if (!(total > 0)) return null;
    let run = 0;
    return values.map((v) => {
        run += v;
        return (run / total) * 100;
    });
}

// the index of the first category whose running share reaches the threshold; -1 for none. Shares are
// sums of floats: 80 % can arrive as 79.99999999999999
export function thresholdIndex(shares, threshold) {
    return shares ? shares.findIndex((s) => s >= threshold - 1e-9) : -1;
}

/*
 * The categories with their cells (one per group, or one without -GroupBy): value (-Aggregate, else the
 * last row), rowIndex (the cell's first row); the category's total and first row. Categories with a
 * negative value are left out and counted: their share of a total has no meaning.
 */
export function paretoCategories(rows, { xKey, yKey, groupKey, mode }) {
    const catOf = (r) => String(r[xKey] ?? "");
    const groups = groupKey ? unique(rows.map((r) => r[groupKey])).map(String).sort(naturalOrder) : [undefined];
    const cellKey = (c, g) => (g === undefined ? c : `${c}\u0000${g}`);
    const byCell = groupRows(rows, (r) => cellKey(catOf(r), groupKey ? String(r[groupKey] ?? "") : undefined), (r) => num(r[yKey]));
    const categories = [];
    let left = 0;
    for (const name of unique(rows.map(catOf))) {
        const cells = groups.map((g) => {
            const cell = byCell.get(cellKey(name, g));
            return cell ? { value: aggregate(cell.values, mode), rowIndex: cell.rowIndex } : undefined;
        });
        if (cells.some((c) => c && c.value < 0)) {
            left++;
            continue;
        }
        const total = cells.reduce((sum, c) => sum + (c && c.value ? c.value : 0), 0);
        const rowIndex = Math.min(...cells.filter(Boolean).map((c) => c.rowIndex));
        categories.push({ name, cells, total, rowIndex });
    }
    const order = paretoOrder(categories.map((c) => c.total));
    return { groups, categories: order.map((i) => categories[i]), left };
}

function barSeries(props, model, dimmed, ctx) {
    const { groups, categories } = model;
    const lfmt = labelFormatter(props, ctx.locale);
    return groups.map((g, gi) => ({
        type: "bar",
        // without a value column (-Aggregate Count alone) the bars are the count of rows
        name: g ?? (model.yKey === undefined ? ctx.texts.count : displayName(model.yKey, props.y)),
        stack: groups.length > 1 ? "pareto" : undefined,
        emphasis: { focus: "self" },
        // the rank is the data index; rowIndex is the category's (cell's) first row for click events
        data: categories.map((c, i) => {
            const cell = c.cells[gi];
            if (!cell) return { value: null };
            return dimmed(i) ? { value: cell.value, rowIndex: cell.rowIndex, itemStyle: { opacity: ctx.style.pareto.dim } } : { value: cell.value, rowIndex: cell.rowIndex };
        }),
        label: props.dataLabels ? { show: true, position: groups.length > 1 ? "inside" : props.horizontal ? "right" : "top", formatter: (p) => (p.value === null || p.value === undefined ? "" : lfmt(p.value)) } : undefined,
        labelLayout: props.dataLabels ? { hideOverlap: true } : undefined
    }));
}

function shareLine(props, shares, threshold, ctx) {
    const s = ctx.style.pareto;
    const pct = formatter("percent100:0", ctx.locale);
    const axis = props.horizontal ? "xAxis" : "yAxis";
    return {
        type: "line",
        id: PARETO_ID,
        name: ctx.texts.cumulativeShare,
        data: shares,
        [props.horizontal ? "xAxisIndex" : "yAxisIndex"]: 1,
        color: s.line,
        lineStyle: { color: s.line, width: s.lineWidth, type: s.lineDash },
        itemStyle: { color: s.line },
        symbolSize: s.symbolSize,
        emphasis: { focus: "none" },
        markLine: {
            silent: true,
            symbol: ["none", "none"],
            // horizontal: at the end next to the share axis above the bars (the category axis runs top-down)
            label: { formatter: () => pct(threshold), position: props.horizontal ? "insideStartTop" : "insideEndTop" },
            lineStyle: { color: s.threshold, width: s.thresholdWidth, type: s.thresholdDash },
            data: [{ [axis]: threshold }]
        }
    };
}

function axes(props, model, withLine, ctx) {
    const pointerFmt = valueFormatter(props, ctx.locale) || formatter("number", ctx.locale);
    const pct = formatter("percent100:0", ctx.locale);
    const category = { type: "category", name: props.xTitle, data: model.categories.map((c) => c.name), axisLabel: { hideOverlap: true } };
    const value = { type: "value", name: props.yTitle, min: props.yMin, max: props.yMax, axisLabel: { formatter: (v) => pointerFmt(v) } };
    // the cumulative share: right of the bars, above them when they lie (as -Normalize writes its axis)
    const share = { type: "value", min: 0, max: 100, position: props.horizontal ? "top" : "right", splitLine: { show: false }, axisLabel: { formatter: (v) => pct(v) } };
    const values = withLine ? [value, share] : [value];
    // horizontal: the largest category on top
    return props.horizontal ? { xAxis: values, yAxis: { ...category, inverse: true } } : { xAxis: category, yAxis: values };
}

function tooltip(props, model, shares, ctx) {
    const fmt = valueFormatter(props, ctx.locale) || formatter("number", ctx.locale);
    const pct = formatter("percent100:1", ctx.locale);
    const sum = model.categories.reduce((a, c) => a + c.total, 0);
    const t = ctx.texts;
    return {
        trigger: "axis",
        confine: true,
        axisPointer: { type: "shadow" },
        formatter: (items) => {
            const list = (Array.isArray(items) ? items : [items]).filter((p) => p.seriesId !== PARETO_ID && p.value !== null && p.value !== undefined);
            const c = model.categories[(Array.isArray(items) ? items[0] : items).dataIndex];
            if (!c) return "";
            const lines = [html`<b>${c.name}</b>`, ...list.map((p) => html`${trusted(p.marker)}${p.seriesName}: ${fmt(p.value)}`)];
            if (model.groups.length > 1) lines.push(html`${t.total}: ${fmt(c.total)}`);
            if (shares) {
                const i = model.categories.indexOf(c);
                lines.push(html`${t.share}: ${pct((c.total / sum) * 100)}`, html`${t.cumulativeShare}: ${pct(shares[i])}`);
            }
            return joinHtml(lines, "<br/>");
        }
    };
}

// the count of categories left out for negative values, below the plot: above the legend and the slider
function leftOutNote(model, grid, ctx) {
    if (!model.left) return undefined;
    const bottom = grid.bottom;
    // one line of text and its gap
    grid.bottom += BASE_FONT * 2;
    return { type: "text", left: grid.left, bottom, silent: true, style: { text: ctx.texts.negativeLeftOut.replace("{n}", String(model.left)), fontSize: BASE_FONT, fill: ctx.style.muted } };
}

// ctx.style: themes.js chartStyle(), set by buildOption
export function pareto(props_, rows, keys, ctx) {
    const xKey = resolveColumn(props_.x, keys) ?? keys[0];
    const groupKey = resolveColumn(props_.groupBy, keys);
    const yKey = resolveColumns(props_.y, keys)[0] ?? keys.find((k) => k !== xKey && k !== groupKey && rows.some((r) => typeof r[k] === "number"));
    const model = { ...paretoCategories(rows, { xKey, yKey, groupKey, mode: props_.aggregate }), yKey };
    // the slider with its preview where there is a lot to scroll through, as for bar charts
    const props = { ...props_, zoomAuto: model.categories.length > 60 };
    const threshold = num(props.paretoThreshold) ?? DEFAULT_THRESHOLD;
    const shares = cumulativeShares(model.categories.map((c) => c.total));
    const cut = thresholdIndex(shares, threshold);
    const series = barSeries(props, model, (i) => cut >= 0 && i > cut, ctx);
    const ml = markLineOf(props, Boolean(props.horizontal), valueFormatter(props, ctx.locale));
    if (ml && series.length) series[0].markLine = ml;
    if (shares) series.push(shareLine(props, shares, threshold, ctx));
    addStatisticLines(series, props, Boolean(props.horizontal), valueFormatter(props, ctx.locale));
    // the line is no series of its own for the reader: one bar series has no legend
    const legend = legendOf(props, model.groups.length > 1);
    const grid = gridOf(props, legend);
    const graphic = leftOutNote(model, grid, ctx);
    const toolbox = toolboxOf({ ...props, brush: false }, true, ctx);
    // the line/bar/stack switches would turn the ranking into something else
    if (toolbox) delete toolbox.feature.magicType;
    return {
        title: titleOf(props),
        legend,
        grid,
        graphic,
        tooltip: tooltip(props, model, shares, ctx),
        ...axes(props, model, Boolean(shares), ctx),
        dataZoom: dataZoomOf(props, Boolean(props.horizontal), legend.show && legend.bottom !== undefined),
        toolbox,
        series
    };
}
