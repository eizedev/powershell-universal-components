import { resolveColumn, resolveColumns } from "../../../shared/js/columns.js";
import { BASE_FONT } from "./fonts.js";
import { formatter } from "./formatters.js";
import { html, joinHtml, trusted } from "./html.js";
import { num, unique, naturalOrder, displayName, valueFormatter, labelFormatter, titleOf, legendOf, gridOf, dataZoomOf, toolboxOf, markLineOf, addStatisticLines, aggregate, groupRows, PARETO_ID, NAME_ROW } from "./optionParts.js";
import { PARETO_STYLE } from "./themes.js";

/*
 * -Type pareto (buildOption.js): the categories as bars, largest first, and the cumulative share of the
 * total as a line on a second axis from 0 to 100 %, with a reference line at -ParetoThreshold. The bars
 * after the category where the running share reaches the threshold keep their colour at reduced opacity.
 * With -GroupBy the bars stack per group, ranked by the category's total; the line runs on the totals.
 * The builder draws with the defaults of themes.js PARETO_STYLE; stylePareto gives the lines the theme's
 * text and muted colours and applies the page's --psu-chart-pareto-* tokens when the option is drawn.
 */

// the id of the cumulative share line: a helper series (optionParts.js isHelperSeries)
export { PARETO_ID };

// the id of the note that counts the categories left out for negative values
const NOTE_ID = "__paretoNote";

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
        // without a value column the bars count rows
        name: g ?? (model.yKey === undefined ? ctx.texts.count : displayName(model.yKey, props.y)),
        stack: groups.length > 1 ? "pareto" : undefined,
        emphasis: { focus: "self" },
        // the rank is the data index; rowIndex is the category's (cell's) first row for click events
        data: categories.map((c, i) => {
            const cell = c.cells[gi];
            if (!cell) return { value: null };
            const item = { value: cell.value, rowIndex: cell.rowIndex };
            // dimmed: the fill only, a value label keeps its full contrast (stylePareto: the token)
            return dimmed(i) ? { ...item, dimmed: true, itemStyle: { opacity: PARETO_STYLE.dimOpacity }, label: { opacity: 1 } } : item;
        }),
        label: props.dataLabels ? { show: true, position: groups.length > 1 ? "inside" : props.horizontal ? "right" : "top", formatter: (p) => (p.value === null || p.value === undefined ? "" : lfmt(p.value)) } : undefined,
        labelLayout: props.dataLabels ? { hideOverlap: true } : undefined
    }));
}

function shareLine(props, shares, threshold, ctx) {
    const pct = formatter("percent100:0", ctx.locale);
    const axis = props.horizontal ? "xAxis" : "yAxis";
    return {
        type: "line",
        id: PARETO_ID,
        name: ctx.texts.cumulativeShare,
        data: shares,
        [props.horizontal ? "xAxisIndex" : "yAxisIndex"]: 1,
        lineStyle: { width: PARETO_STYLE.lineWidth, type: PARETO_STYLE.lineDash },
        symbolSize: PARETO_STYLE.symbolSize,
        emphasis: { focus: "none" },
        markLine: {
            silent: true,
            symbol: ["none", "none"],
            // horizontal: written level at the line's bottom end, beside the smallest bars
            label: props.horizontal ? { formatter: () => pct(threshold), position: "insideEndTop", rotate: 0 } : { formatter: () => pct(threshold), position: "insideEndTop" },
            lineStyle: { width: PARETO_STYLE.thresholdWidth, type: PARETO_STYLE.thresholdDash },
            data: [{ [axis]: threshold }]
        }
    };
}

function axes(props, model, withLine, ctx) {
    const pointerFmt = valueFormatter(props, ctx.locale) || formatter("number", ctx.locale);
    const pct = formatter("percent100:0", ctx.locale);
    const category = { type: "category", name: props.xTitle, data: model.categories.map((c) => c.name), axisLabel: { hideOverlap: true } };
    const value = { type: "value", name: props.yTitle, min: props.yMin, max: props.yMax, axisLabel: { formatter: (v) => pointerFmt(v) } };
    // the cumulative share: right of the bars, above them when they lie (as -Normalize writes its axis);
    // -SecondaryTitle names it
    const share = { type: "value", name: props.secondaryTitle, min: 0, max: 100, position: props.horizontal ? "top" : "right", splitLine: { show: false }, axisLabel: { formatter: (v) => pct(v) } };
    const values = withLine ? [value, share] : [value];
    // horizontal: the largest category on top
    return props.horizontal ? { xAxis: values, yAxis: { ...category, inverse: true } } : { xAxis: category, yAxis: values };
}

/*
 * The axis tooltip: the category, each bar's value, the total with -GroupBy, share and cumulative share.
 * With -TooltipTemplate or -TooltipColumns (buildOption.js applyTemplates) the bars' rows replace the
 * values: reduce leaves the line out, footer keeps total and shares below them.
 */
function tooltip(props, model, shares, ctx) {
    const fmt = valueFormatter(props, ctx.locale) || formatter("number", ctx.locale);
    const pct = formatter("percent100:1", ctx.locale);
    const sum = model.categories.reduce((a, c) => a + c.total, 0);
    const t = ctx.texts;
    const listOf = (items) => (Array.isArray(items) ? items : [items]);
    const bars = (items) => listOf(items).filter((p) => p.seriesId !== PARETO_ID);
    const footer = (items) => {
        const first = listOf(items)[0];
        const i = first ? first.dataIndex : -1;
        const c = model.categories[i];
        if (!c) return [];
        const lines = model.groups.length > 1 ? [html`${t.total}: ${fmt(c.total)}`] : [];
        return shares ? [...lines, html`${t.share}: ${pct((c.total / sum) * 100)}`, html`${t.cumulativeShare}: ${pct(shares[i])}`] : lines;
    };
    const text = (items) => {
        const c = model.categories[listOf(items)[0].dataIndex];
        if (!c) return "";
        const values = bars(items).filter((p) => p.value !== null && p.value !== undefined).map((p) => html`${trusted(p.marker)}${p.seriesName}: ${fmt(p.value)}`);
        return joinHtml([html`<b>${c.name}</b>`, ...values, ...footer(items)], "<br/>");
    };
    text.reduce = bars;
    text.footer = footer;
    return { trigger: "axis", confine: true, axisPointer: { type: "shadow" }, formatter: text };
}

// the count of categories left out for negative values, below the plot: above the legend and the slider
function leftOutNote(model, grid, ctx) {
    if (!model.left) return undefined;
    const bottom = grid.bottom;
    // one line of text and its gap
    grid.bottom += BASE_FONT * 2;
    return { type: "text", id: NOTE_ID, left: grid.left, bottom, silent: true, style: { text: ctx.texts.negativeLeftOut.replace("{n}", String(model.left)), fontSize: BASE_FONT } };
}

export function pareto(props_, rows, keys, ctx) {
    const xKey = resolveColumn(props_.x, keys) ?? keys[0];
    const groupKey = resolveColumn(props_.groupBy, keys);
    const yKey = resolveColumns(props_.y, keys)[0] ?? keys.find((k) => k !== xKey && k !== groupKey && rows.some((r) => typeof r[k] === "number"));
    // without a value column there is nothing to add up but the rows: they are counted
    const mode = props_.aggregate ?? (yKey === undefined ? "count" : undefined);
    const model = { ...paretoCategories(rows, { xKey, yKey, groupKey, mode }), yKey };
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
    // the legend names the bars and the line, also for a single bar series
    const legend = legendOf(props, true);
    const grid = gridOf(props, legend);
    const graphic = leftOutNote(model, grid, ctx);
    const toolbox = toolboxOf({ ...props, brush: false }, true, ctx);
    // below a title the toolbox ends at the plot's top edge, where the line always ends (100 %) on the
    // share axis: one row more keeps the axis end and its name clear of it
    if (toolbox && shares && props.title) grid.top += NAME_ROW;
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

/*
 * The pareto parts in the page's style, when the option is drawn (EChart.jsx): the line and its points
 * in --psu-chart-pareto-line-color, else a colour -Options gave it, else the theme's text colour; the
 * reference line in --psu-chart-pareto-threshold-color, else its own, else the muted colour (neither
 * ever a series colour); the token widths, dashes, symbol size and dim opacity over the defaults; the
 * note in the muted colour. theme: themes.js themeObject; style: themes.js paretoStyle.
 */
export function stylePareto(option, theme, style) {
    const series = Array.isArray(option && option.series) ? option.series : [];
    const line = series.find((s) => s && s.id === PARETO_ID);
    const dimmed = series.some((s) => s && s.type === "bar" && Array.isArray(s.data) && s.data.some((d) => d && d.dimmed));
    if (!line && !dimmed && !hasNote(option)) return option;
    const text = theme && theme.textStyle && theme.textStyle.color;
    const muted = (theme && theme.categoryAxis && theme.categoryAxis.axisLabel && theme.categoryAxis.axisLabel.color) || text;
    return {
        ...option,
        graphic: noteStyled(option.graphic, muted),
        series: series.map((s) => (s === line ? styledLine(s, text, muted, style) : dimmed && s.type === "bar" ? styledBars(s, style) : s))
    };
}

function hasNote(option) {
    return [].concat(option.graphic || []).some((g) => g && g.id === NOTE_ID);
}

function noteStyled(graphic, muted) {
    const one = (g) => (g && g.id === NOTE_ID ? { ...g, style: { ...g.style, fill: muted } } : g);
    return Array.isArray(graphic) ? graphic.map(one) : one(graphic);
}

function styledLine(s, text, muted, style) {
    const own = (part) => s[part] && s[part].color;
    const color = style.lineColor || own("lineStyle") || text;
    const lineStyle = { ...s.lineStyle, color, ...(style.lineWidth !== undefined ? { width: style.lineWidth } : {}), ...(style.lineDash !== undefined ? { type: style.lineDash } : {}) };
    const ml = s.markLine || {};
    const thresholdColor = style.thresholdColor || (ml.lineStyle && ml.lineStyle.color) || muted;
    const thresholdStyle = { ...ml.lineStyle, color: thresholdColor, ...(style.thresholdWidth !== undefined ? { width: style.thresholdWidth } : {}), ...(style.thresholdDash !== undefined ? { type: style.thresholdDash } : {}) };
    return {
        ...s,
        lineStyle,
        itemStyle: { ...s.itemStyle, color: style.lineColor || own("itemStyle") || color },
        symbolSize: style.symbolSize ?? s.symbolSize,
        markLine: { ...ml, lineStyle: thresholdStyle }
    };
}

function styledBars(s, style) {
    if (style.dimOpacity === undefined) return s;
    return { ...s, data: s.data.map((d) => (d && d.dimmed ? { ...d, itemStyle: { ...d.itemStyle, opacity: style.dimOpacity } } : d)) };
}
