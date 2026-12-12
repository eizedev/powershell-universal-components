import { formatter } from "./formatters.js";
import { html } from "./html.js";
import { num, toTime, isHelperSeries, isPlainObject, mergeOptions, TREND_ID } from "./optionParts.js";
import { TREND_STYLE } from "./themes.js";

// -Trend on line, area, bar, scatter and step charts (cartesian.js): a helper line per data series,
// drawn beside it. Horizontal bars and -Normalize have no trend.

// -TrendWindow when it is not given: the points a moving average takes
const DEFAULT_WINDOW = 5;

/*
 * Adds a trend line after the series for each data series.
 *   series  the chart's series; trend lines are pushed onto it
 *   props   the chart's props (trend, forecast, trendTarget, trendWindow, trendName, normalize)
 *   axis    { categories, xType, horizontal } of the chart
 *   ctx     { locale, texts } of the chart: the target date and value, the trend's legend name
 *   fmt     the value formatter of the chart, or undefined
 */
export function addTrendLines(series, props, axis, ctx, fmt) {
    const kind = String(props.trend || "").toLowerCase();
    const build = kind === "linear" ? linearTrend : kind === "movingaverage" ? movingAverage : undefined;
    if (!build || axis.horizontal || props.normalize) {
        return;
    }
    series.slice().forEach((s) => {
        if (isHelperSeries(s)) {
            return;
        }
        const t = build(s, trendPoints(s.data, axis), props, axis, { ...ctx, fmt, id: `${TREND_ID}${series.length}` });
        if (t) {
            series.push(t);
        }
    });
}

// [x, y, x as given] of each point with a value, in data order: on a category axis x is the
// category's index, on a time axis the timestamp
function trendPoints(data, { categories, xType }) {
    // above LARGE rows a point is a bare [x, y] (cartesian.js)
    const valueOf = (d) => (d && typeof d === "object" && !Array.isArray(d) ? d.value : d);
    const pts = [];
    data.forEach((d, i) => {
        const v = valueOf(d);
        if (categories) {
            if (num(v) !== null) pts.push([i, num(v)]);
        } else if (Array.isArray(v)) {
            const x = xType === "time" ? toTime(v[0]) : num(v[0]);
            if (x !== null && num(v[1]) !== null) pts.push([x, num(v[1]), v[0]]);
        }
    });
    return pts;
}

// the helper series every trend line is built from: dashed (TREND_STYLE; the page's tokens apply in
// styleTrends), no symbols, no tooltip, behind its series
function trendSeries(s, id, name, data) {
    return {
        type: "line",
        id,
        name,
        data,
        yAxisIndex: s.yAxisIndex,
        symbol: "none",
        smooth: false,
        lineStyle: { type: TREND_STYLE.dash, width: TREND_STYLE.width },
        emphasis: { disabled: true },
        tooltip: { show: false },
        z: 1
    };
}

// -Trend Linear: a least-squares line; on a time or value axis it runs on for -Forecast steps, or
// until it reaches -TrendTarget (a full datastore, a licence limit), marked with the date
function linearTrend(s, pts, props, { categories, xType }, { locale, texts, fmt, id }) {
    const fit = linearFit(pts);
    if (!fit) {
        return undefined;
    }
    const xs = pts.map((p) => p[0]).sort((a, b) => a - b);
    const first = xs[0];
    const end = categories ? { last: xs[xs.length - 1] } : linearEnd(xs, fit, props);
    const line = categories
        ? categories.map((_, i) => fit.slope * i + fit.intercept)
        : [[first, fit.slope * first + fit.intercept], [end.last, fit.slope * end.last + fit.intercept]];
    const t = trendSeries(s, id, props.trendName || fill(texts.trend, { name: s.name }), line);
    if (end.hit !== undefined) {
        markTarget(t, s, end.hit, props, formatter(xType === "time" ? "date" : "number", locale), fmt);
    }
    return t;
}

// where the line ends on a time or value axis: after -Forecast steps, or where it reaches -TrendTarget
function linearEnd(xs, fit, props) {
    const first = xs[0];
    let last = xs[xs.length - 1];
    let hit;
    const step = medianStep(xs);
    if (props.forecast > 0 && step > 0) {
        last += step * props.forecast;
    }
    const target = num(props.trendTarget);
    if (target !== null && fit.slope !== 0) {
        const at = (target - fit.intercept) / fit.slope;
        // only ahead of the data and within five times its span
        if (at > xs[xs.length - 1] && at - first <= 5 * Math.max(1, xs[xs.length - 1] - first)) {
            hit = at;
            last = Math.max(last, at);
        }
    }
    return { last, hit };
}

// the date as a label below the target, the line down to the axis without text of its own
function markTarget(t, s, hit, props, xFormat, fmt) {
    const when = xFormat(hit);
    t.markPoint = { symbol: "circle", symbolSize: 8, data: [{ coord: [hit, num(props.trendTarget)], value: when }], label: { show: true, position: "left", distance: 6, formatter: () => when, fontSize: 11, fontWeight: "bold", textBorderWidth: 0, color: "inherit" }, tooltip: { show: true, formatter: () => html`${s.name}: ${fmt ? fmt(num(props.trendTarget)) : props.trendTarget} ≈ ${when}` } };
    t.markLine = { symbol: "none", silent: true, label: { show: false }, data: [{ xAxis: hit }], lineStyle: { type: "dotted" } };
}

// -Trend MovingAverage: each point the mean of the last -TrendWindow points with a value, from the
// n-th on; in the colour of its series (styleTrends) and in the axis tooltip. On a time or value axis
// in the order of x; on a category axis in category order, with a gap where a category has no value.
function movingAverage(s, pts, props, { categories }, { texts, id }) {
    // New-UDEChart validates -TrendWindow (2 to 10000); the fallback only guards a direct caller of
    // buildOption with no or an invalid window
    const n = Number.isInteger(props.trendWindow) && props.trendWindow >= 2 ? props.trendWindow : DEFAULT_WINDOW;
    const ordered = categories ? pts : pts.slice().sort((a, b) => a[0] - b[0]);
    const means = trailingMeans(ordered.map((p) => p[1]), n);
    if (means.every((m) => m === null)) {
        return undefined;
    }
    let line;
    if (categories) {
        line = categories.map(() => null);
        ordered.forEach((p, i) => { line[p[0]] = means[i]; });
    } else {
        // x as the series has it: ECharts reads a date-only string as local time, Date.parse as UTC
        line = ordered.map((p, i) => (means[i] === null ? null : [p[2], means[i]])).filter(Boolean);
    }
    const t = { ...trendSeries(s, id, props.trendName || fill(texts.movingAverage, { name: s.name, n }), line), trendOf: s.name };
    // shown in the axis tooltip beside its series, unlike a linear trend
    delete t.tooltip;
    if (s.sampling) {
        t.sampling = s.sampling;
    }
    return t;
}

// the mean of each value and the n - 1 before it; null for the first n - 1. A running sum keeps large
// data linear; adding and subtracting lets rounding errors accumulate, far below what a chart shows
// (relative 1e-12 after a million points of similar size)
function trailingMeans(values, n) {
    let sum = 0;
    return values.map((v, i) => {
        sum += v;
        if (i >= n) sum -= values[i - n];
        return i >= n - 1 ? sum / n : null;
    });
}

// a text of texts.js with its {placeholders} filled in
function fill(text, values) {
    return text.replace(/\{(\w+)\}/g, (all, key) => (values[key] === undefined ? all : String(values[key])));
}

/*
 * The -Trend lines as the page styles them, called with the theme's palette before the option is
 * drawn: --psu-chart-trend-width and -dash for every trend line, --psu-chart-trend-color for every
 * trend line, else a moving average in the colour of its series. A value the page does not set leaves
 * the line as built (TREND_STYLE); what -Options of the chart sets for a series wins over the page.
 *   option   the option buildOption made (option.color is -Palette, over the theme's palette)
 *   palette  the theme's colours; style trendStyle() of themes.js; options the chart's -Options
 */
export function styleTrends(option, palette, style, options) {
    const series = Array.isArray(option && option.series) ? option.series : [];
    const isTrend = (s) => String((s && s.id) || "").startsWith(TREND_ID);
    if (!series.some(isTrend)) {
        return option;
    }
    const own = (s) => Boolean(s.lineStyle && s.lineStyle.color);
    const colored = (s) => isTrend(s) && Boolean(style.color || (s.trendOf !== undefined && !own(s)));
    const colorOf = seriesColors(series.filter((s) => !colored(s)), Array.isArray(option.color) && option.color.length ? option.color : palette);
    const set = { ...(style.dash !== undefined ? { type: style.dash } : {}), ...(style.width !== undefined ? { width: style.width } : {}) };
    // -Options' series: one per position, or one object for every series (mergeOptions)
    const users = options && options.series;
    const userOf = (i) => (Array.isArray(users) ? users[i] : isPlainObject(users) ? users : undefined);
    return {
        ...option,
        series: series.map((s, i) => {
            if (!isTrend(s)) return s;
            const color = colored(s) ? style.color || colorOf(s.trendOf) : undefined;
            const lineStyle = { ...(s.lineStyle || {}), ...set };
            const styled = color ? { ...s, lineStyle: { ...lineStyle, color }, itemStyle: { ...(s.itemStyle || {}), color } } : { ...s, lineStyle };
            // merged once more: buildOption merged it already, so only what the page overrode changes back
            return isPlainObject(userOf(i)) ? mergeOptions(styled, userOf(i)) : styled;
        })
    };
}

/*
 * The colour ECharts draws a series of the given name in: its own colour, or the palette colour of its
 * name, counted over the series without a colour of their own in order of first appearance (ECharts'
 * visual/style.js: a series with its own colour takes no place in the palette).
 */
function seriesColors(series, palette) {
    const own = (s) => (typeof s.color === "string" ? s.color : s.itemStyle && typeof s.itemStyle.color === "string" ? s.itemStyle.color : undefined);
    const byName = new Map();
    const fromPalette = new Map();
    for (const s of series) {
        const name = String(s.name ?? "");
        if (own(s)) {
            if (!byName.has(name)) byName.set(name, own(s));
        } else if (!fromPalette.has(name) && Array.isArray(palette) && palette.length) {
            fromPalette.set(name, palette[fromPalette.size % palette.length]);
        }
    }
    return (name) => byName.get(String(name ?? "")) ?? fromPalette.get(String(name ?? ""));
}

// least squares y = slope * x + intercept; undefined with fewer than two distinct x
export function linearFit(points) {
    const n = points.length;
    if (n < 2) return undefined;
    // centred on the means: timestamps squared would lose all precision
    const mx = points.reduce((a, p) => a + p[0], 0) / n;
    const my = points.reduce((a, p) => a + p[1], 0) / n;
    let sxx = 0, sxy = 0;
    for (const [x, y] of points) {
        sxx += (x - mx) * (x - mx);
        sxy += (x - mx) * (y - my);
    }
    if (sxx === 0) return undefined;
    const slope = sxy / sxx;
    return { slope, intercept: my - slope * mx };
}

function medianStep(sortedXs) {
    const steps = [];
    for (let i = 1; i < sortedXs.length; i++) steps.push(sortedXs[i] - sortedXs[i - 1]);
    steps.sort((a, b) => a - b);
    return steps.length ? steps[Math.floor(steps.length / 2)] : 0;
}
