import { formatter } from "./formatters.js";
import { html } from "./html.js";
import { num, toTime, isHelperSeries, TREND_ID } from "./optionParts.js";

// -Trend on line, area, bar, scatter and step charts (cartesian.js): a helper line per data series,
// drawn beside it. Horizontal bars and -Normalize have no trend.

/*
 * Adds a trend line after the series for each data series.
 *   series  the chart's series; trend lines are pushed onto it
 *   props   the chart's props (trend, forecast, trendTarget, trendName, normalize)
 *   axis    { categories, xType, horizontal } of the chart
 *   locale  the chart's locale, for the target date and value
 *   fmt     the value formatter of the chart, or undefined
 */
export function addTrendLines(series, props, axis, locale, fmt) {
    if (String(props.trend || "").toLowerCase() !== "linear" || axis.horizontal || props.normalize) {
        return;
    }
    series.slice().forEach((s) => {
        if (isHelperSeries(s)) {
            return;
        }
        const t = linearTrend(s, trendPoints(s.data, axis), props, axis, { locale, fmt, id: `${TREND_ID}${series.length}` });
        if (t) {
            series.push(t);
        }
    });
}

// [x, y] of each point with a value, in data order: on a category axis x is the category's index,
// on a time axis the timestamp
function trendPoints(data, { categories, xType }) {
    const valueOf = (d) => (d && typeof d === "object" ? d.value : d);
    const pts = [];
    data.forEach((d, i) => {
        const v = valueOf(d);
        if (categories) {
            if (num(v) !== null) pts.push([i, num(v)]);
        } else if (Array.isArray(v)) {
            const x = xType === "time" ? toTime(v[0]) : num(v[0]);
            if (x !== null && num(v[1]) !== null) pts.push([x, num(v[1])]);
        }
    });
    return pts;
}

// the helper series every trend line is built from: dashed, no symbols, no tooltip, behind its series
function trendSeries(s, id, name, data) {
    return {
        type: "line",
        id,
        name,
        data,
        yAxisIndex: s.yAxisIndex,
        symbol: "none",
        smooth: false,
        lineStyle: { type: "dashed", width: 1.5 },
        emphasis: { disabled: true },
        tooltip: { show: false },
        z: 1
    };
}

// -Trend Linear: a least-squares line; on a time or value axis it runs on for -Forecast steps, or
// until it reaches -TrendTarget (a full datastore, a licence limit), marked with the date
function linearTrend(s, pts, props, { categories, xType }, { locale, fmt, id }) {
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
    const t = trendSeries(s, id, props.trendName || `${s.name} (trend)`, line);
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
