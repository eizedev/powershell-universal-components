// Tests for -Trend MovingAverage and the style of trend lines (Components/trend.js). Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOption, LARGE } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";
import { styleTrends, trendParameters } from "../../modules/PowerShellUniversal.Component.ECharts/Components/trendStyle.js";
import { readCssTokens, trendStyle, STYLE_PARSERS } from "../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js";
import { readFileSync } from "node:fs";
import { applyColorMap } from "../../modules/PowerShellUniversal.Component.ECharts/Components/colormap.js";

const day = (i) => `2026-03-${String(i + 1).padStart(2, "0")}`;
const average = (o) => o.series.find((s) => String(s.id || "").startsWith("__trend"));

test("moving average: trailing mean of the last n points in x order, from the n-th point on", () => {
    // rows out of order: the average follows the time axis, not the rows
    const rows = [3, 0, 5, 1, 4, 2, 6].map((i) => ({ d: day(i), v: (i + 1) * 10 }));
    const o = buildOption({ chartType: "line", data: rows, x: "d", y: ["v"], trend: "movingaverage", trendWindow: 3 }, { locale: "en-US" });
    const t = average(o);
    assert.equal(t.name, "v (3-point average)");
    // x as the data has it (a date-only string), so the point sits on its series' point
    assert.deepEqual(t.data, [[day(2), 20], [day(3), 30], [day(4), 40], [day(5), 50], [day(6), 60]]);
    assert.equal(t.lineStyle.type, "dashed");
    assert.equal(t.tooltip, undefined, "shown in the axis tooltip");
});

test("moving average: five points without -TrendWindow; fewer points give no line", () => {
    const rows = Array.from({ length: 6 }, (_, i) => ({ d: day(i), v: i }));
    const t = average(buildOption({ chartType: "line", data: rows, x: "d", y: ["v"], trend: "movingaverage" }, {}));
    assert.deepEqual(t.data, [[day(4), 2], [day(5), 3]]);
    assert.equal(average(buildOption({ chartType: "line", data: rows.slice(0, 4), x: "d", y: ["v"], trend: "movingaverage" }, {})), undefined);
});

test("moving average on a category axis: category order, a gap where a category has no value", () => {
    const rows = ["Mon", "Tue", "Wed", "Thu", "Fri"].map((d, i) => ({ d, v: i === 2 ? null : (i + 1) * 2 }));
    const t = average(buildOption({ chartType: "bar", data: rows, x: "d", y: ["v"], trend: "movingaverage", trendWindow: 2 }, {}));
    // values 2, 4, -, 8, 10: Wed has none, Thu averages the last two with a value (4 and 8); Tue
    // stands alone between two gaps, so it gets a symbol to be seen at all
    assert.deepEqual(t.data, [null, { value: 3, symbol: "circle" }, null, 6, 9]);
});

test("moving average: one per series with -GroupBy and -SecondaryY, cells of -Facet, none for horizontal bars or -Normalize", () => {
    const rows = Array.from({ length: 8 }, (_, i) => ({ d: day(i), a: i, b: 2 * i, g: i % 2 ? "X" : "Y", f: i < 4 ? "F1" : "F2" }));
    const grouped = buildOption({ chartType: "line", data: rows, x: "d", y: ["a"], groupBy: "g", trend: "movingaverage", trendWindow: 2 }, {});
    assert.deepEqual(grouped.series.filter((s) => s.trendOf).map((s) => s.trendOf), ["X", "Y"]);
    const second = buildOption({ chartType: "line", data: rows, x: "d", y: ["a", "b"], secondaryY: ["b"], trend: "movingaverage", trendWindow: 2 }, {});
    assert.deepEqual(second.series.filter((s) => s.trendOf).map((s) => s.yAxisIndex), [0, 1]);
    const faceted = buildOption({ chartType: "line", data: rows, x: "d", y: ["a"], facet: "f", trend: "movingaverage", trendWindow: 2 }, {});
    assert.deepEqual(faceted.series.filter((s) => s.trendOf).map((s) => [s.id, s.xAxisIndex]), [["__trend1-0", 0], ["__trend1-1", 1]]);
    const cats = [{ d: "A", a: 1, b: 2 }, { d: "B", a: 2, b: 1 }, { d: "C", a: 3, b: 3 }];
    assert.equal(average(buildOption({ chartType: "bar", horizontal: true, data: cats, x: "d", y: ["a"], trend: "movingaverage", trendWindow: 2 }, {})), undefined);
    assert.equal(average(buildOption({ chartType: "bar", normalize: true, data: cats, x: "d", y: ["a", "b"], trend: "movingaverage", trendWindow: 2 }, {})), undefined);
});

test("trend names: -TrendName wins; the suffixes are in the chart's language", () => {
    const rows = Array.from({ length: 4 }, (_, i) => ({ d: day(i), v: i }));
    const props = { chartType: "line", data: rows, x: "d", y: ["v"], trendWindow: 2 };
    assert.equal(average(buildOption({ ...props, trend: "movingaverage", trendName: "Smoothed" }, {})).name, "Smoothed");
    assert.equal(average(buildOption({ ...props, trend: "movingaverage" }, { locale: "de-DE" })).name, "v (gleitender Durchschnitt, 2 Punkte)");
    assert.equal(average(buildOption({ ...props, trend: "linear" }, { locale: "de-DE" })).name, "v (Trend)");
    assert.equal(average(buildOption({ ...props, trend: "linear" }, { locale: "en-US" })).name, "v (trend)");
});

test("moving average in the tooltip: its own row, never in a stack's total", () => {
    const rows = ["Mon", "Tue", "Wed"].map((d, i) => ({ d, a: i + 1, b: 10 }));
    const o = buildOption({ chartType: "bar", stacked: true, data: rows, x: "d", y: ["a", "b"], trend: "movingaverage", trendWindow: 2, tooltipMode: "axis" }, { locale: "en-US" });
    const items = o.series.map((s, i) => ({ seriesIndex: i, seriesName: s.name, dataIndex: 2, value: typeof s.data[2] === "object" && s.data[2] ? s.data[2].value : s.data[2], marker: "", axisValueLabel: "Wed" }));
    const text = o.tooltip.formatter(items);
    assert.match(text, /a \(2-point average\): <b>2.5<\/b>/);
    assert.match(text, /Total: <b>13<\/b>/);
});

test("trends on large data: a line from the bare points, the moving average with its series' sampling", () => {
    const rows = Array.from({ length: LARGE + 10 }, (_, i) => ({ t: new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString(), v: i % 7 }));
    const o = buildOption({ chartType: "line", data: rows, x: "t", y: ["v"], trend: "movingaverage" }, {});
    assert.equal(average(o).sampling, "lttb");
    assert.equal(average(o).data.length, rows.length - 4);
    // a linear trend, too: above LARGE rows it had no points before (#367)
    assert.ok(average(buildOption({ chartType: "line", data: rows, x: "t", y: ["v"], trend: "linear" }, {})));
});

test("styleTrends: a moving average in its series' colour, counted as ECharts counts the palette", () => {
    const rows = Array.from({ length: 4 }, (_, i) => ({ d: day(i), a: i, b: 2 * i }));
    const built = buildOption({ chartType: "line", data: rows, x: "d", y: ["a", "b"], trend: "movingaverage", trendWindow: 2 }, {});
    const palette = ["#111111", "#222222", "#333333"];
    const colorOf = (o, name) => o.series.find((s) => s.trendOf === name).lineStyle.color;
    const plain = styleTrends(built, palette, {});
    assert.equal(colorOf(plain, "a"), "#111111");
    assert.equal(colorOf(plain, "b"), "#222222");
    // -ColorMap colours a: it takes no palette place, so b draws in the first colour
    const mapped = styleTrends(applyColorMap(built, [{ name: "a", light: "#e53935" }], "light"), palette, {});
    assert.equal(colorOf(mapped, "a"), "#e53935");
    assert.equal(colorOf(mapped, "b"), "#111111");
    // -Palette (option.color) wins over the theme's
    assert.equal(colorOf(styleTrends({ ...built, color: ["#abcdef"] }, palette, {}), "a"), "#abcdef");
});

test("styleTrends: the page's --psu-chart-trend-* style every trend line; a linear trend keeps its palette colour", () => {
    const rows = Array.from({ length: 4 }, (_, i) => ({ d: day(i), a: i }));
    const linear = buildOption({ chartType: "line", data: rows, x: "d", y: ["a"], trend: "linear" }, {});
    // without the tokens a trend line stays as built, also as -Options restyled it
    assert.deepEqual(average(styleTrends(linear, ["#111111"], trendStyle({}))).lineStyle, { type: "dashed", width: 1.5 });
    const restyled = { ...linear, series: linear.series.map((s) => (s.id ? { ...s, lineStyle: { type: "dotted", width: 4 } } : s)) };
    assert.deepEqual(average(styleTrends(restyled, ["#111111"], {})).lineStyle, { type: "dotted", width: 4 });
    const css = { "--psu-chart-trend-color": "#ff00ff", "--psu-chart-trend-width": "3px", "--psu-chart-trend-dash": "6 3" };
    const style = trendStyle(readCssTokens((n) => css[n] || ""));
    assert.deepEqual(average(styleTrends(linear, ["#111111"], style)).lineStyle, { type: [6, 3], width: 3, color: "#ff00ff" });
    // values that are no colour, width or dash keep the defaults
    const bad = { "--psu-chart-trend-color": "url(x)", "--psu-chart-trend-width": "wide", "--psu-chart-trend-dash": "zigzag" };
    assert.deepEqual(trendStyle(readCssTokens((n) => bad[n] || "")), {});
});

test("moving average with -TooltipMode Auto on stacked bars: at an axis position the stack's total only", () => {
    const rows = ["Mon", "Tue", "Wed"].map((d, i) => ({ d, a: i + 1, b: 10 }));
    const o = buildOption({ chartType: "bar", stacked: true, data: rows, x: "d", y: ["a", "b"], trend: "movingaverage", trendWindow: 2 }, { locale: "en-US" });
    const items = o.series.map((s, i) => ({ seriesIndex: i, seriesName: s.name, dataIndex: 2, value: typeof s.data[2] === "object" && s.data[2] ? s.data[2].value : s.data[2], marker: "", axisValueLabel: "Wed" }));
    // as for stacked bars without a trend: the gap between bars shows the total, not every row
    assert.equal(o.tooltip.formatter(items), "Wed<br/>Total: <b>13</b>");
});

test("moving average with -TooltipColumns: the data rows show their columns, the average (no row behind it) its name", () => {
    const rows = Array.from({ length: 4 }, (_, i) => ({ d: day(i), v: i, host: `h${i}` }));
    const o = buildOption({ chartType: "line", data: rows, x: "d", y: ["v"], trend: "movingaverage", trendWindow: 2, tooltipColumns: ["host"], tooltipMode: "axis" }, { locale: "en-US" });
    const t = average(o);
    const items = [
        { seriesIndex: 0, seriesName: "v", dataIndex: 3, data: o.series[0].data[3], value: o.series[0].data[3].value, marker: "", axisValueLabel: day(3) },
        { seriesIndex: o.series.indexOf(t), seriesName: t.name, dataIndex: 2, data: t.data[2], value: t.data[2], marker: "", axisValueLabel: day(3) }
    ];
    const text = o.tooltip.formatter(items);
    assert.match(text, /h3/);
    assert.match(text, /v \(2-point average\)/);
});

test("toolbox switches: line, bar and stack change the data series only, never a trend line", () => {
    const rows = Array.from({ length: 6 }, (_, i) => ({ d: day(i), a: i, b: 2 * i }));
    for (const trend of ["movingaverage", "linear"]) {
        const o = buildOption({ chartType: "line", data: rows, x: "d", y: ["a", "b"], trend, trendWindow: 2 }, {});
        const data = o.series.map((s, i) => (String(s.id || "").startsWith("__trend") ? -1 : i)).filter((i) => i >= 0);
        assert.deepEqual(data, [0, 1]);
        assert.deepEqual(o.toolbox.feature.magicType.seriesIndex, { line: data, bar: data, stack: data }, trend);
    }
});

test("styleTrends: the chart's -Options for a trend line win over the page's tokens", () => {
    const rows = Array.from({ length: 4 }, (_, i) => ({ d: day(i), a: i }));
    // the trend is the second series: -Options series by position, as mergeOptions merges them
    const options = { series: [{}, { lineStyle: { color: "#00aa00", width: 5 } }] };
    const o = buildOption({ chartType: "line", data: rows, x: "d", y: ["a"], trend: "movingaverage", trendWindow: 2, options }, {});
    const style = { color: "#ff00ff", width: 3, dash: "dotted" };
    const t = average(styleTrends(o, ["#111111"], style, { options }));
    // colour and width from -Options, the dash -Options leaves open from the page
    assert.deepEqual(t.lineStyle, { type: "dotted", width: 5, color: "#00aa00" });
    // without -Options the page's tokens apply
    assert.deepEqual(average(styleTrends(o, ["#111111"], style, {})).lineStyle.width, 3);
});

test("sparkline: a trend line keeps its dash and gets no area, marker or smoothing", () => {
    const rows = Array.from({ length: 6 }, (_, i) => ({ d: day(i), a: i % 3 }));
    for (const trend of ["movingaverage", "linear"]) {
        const o = buildOption({ chartType: "area", sparkline: true, data: rows, x: "d", y: ["a"], trend, trendWindow: 2 }, {});
        const t = average(o);
        assert.equal(t.lineStyle.type, "dashed", trend);
        assert.equal(t.areaStyle, undefined);
        assert.equal(t.markPoint, undefined);
        assert.equal(t.smooth, false);
        // the data series still gets the sparkline's look
        assert.ok(o.series[0].areaStyle && o.series[0].markPoint);
    }
});

test("trend points: Infinity and NaN are no points", () => {
    const rows = [1, 2, 3, Infinity, 5, 6].map((v, i) => ({ d: day(i), v }));
    const t = average(buildOption({ chartType: "line", data: rows, x: "d", y: ["v"], trend: "movingaverage", trendWindow: 2 }, {}));
    // the averages of 1, 2, 3, 5, 6 in pairs; the day of Infinity has no point
    assert.deepEqual(t.data, [[day(1), 1.5], [day(2), 2.5], [day(4), 4], [day(5), 5.5]]);
    const nan = [1, 2, NaN, 4].map((v, i) => ({ d: day(i), v }));
    assert.ok(average(buildOption({ chartType: "line", data: nan, x: "d", y: ["v"], trend: "linear" }, {})).data.every((p) => Number.isFinite(p[1])));
});

test("-TrendStyle wins over -Options and the page's tokens, in every facet cell", () => {
    const rows = Array.from({ length: 8 }, (_, i) => ({ d: day(i), a: i, f: i < 4 ? "F1" : "F2" }));
    // a trend line comes after the data series, in each cell: series 1 and 3 here
    const options = { series: [{}, { lineStyle: { color: "#00aa00", width: 5, type: "solid" } }, {}, { lineStyle: { color: "#00aa00", width: 5, type: "solid" } }] };
    const tokens = { color: "#ff00ff", width: 3, dash: "dotted" };
    for (const params of [{ trendStyle: { color: "#123456" } }, { trendStyle: { width: 7 } }, { trendStyle: { width: "0.5rem" } }, { trendStyle: { dash: "6 3" } }]) {
        const props = { chartType: "line", data: rows, x: "d", y: ["a"], facet: "f", trend: "movingaverage", trendWindow: 2, options, ...params };
        const styled = styleTrends(buildOption(props, {}), ["#111111"], tokens, { options, ...params });
        const trends = styled.series.filter((s) => String(s.id).startsWith("__trend"));
        assert.equal(trends.length, 2);
        for (const t of trends) {
            // the parameter's value (0.5rem: 8 px at the root's 16 px); the others from -Options, which win over the tokens
            const { color, width, dash } = params.trendStyle;
            assert.deepEqual(t.lineStyle, { type: dash ? [6, 3] : "solid", width: width === "0.5rem" ? 8 : (width ?? 5), color: color ?? "#00aa00" });
        }
    }
    // a value the chart cannot draw is left out
    const props = { chartType: "line", data: rows, x: "d", y: ["a"], trend: "linear", trendStyle: { color: "url(x)", width: 0, dash: "zigzag" } };
    assert.deepEqual(average(styleTrends(buildOption(props, {}), ["#111111"], {}, props)).lineStyle, { type: "dashed", width: 1.5 });
});

test("-TrendStyle and --psu-chart-trend-width: rem and em count against the page's root font size", () => {
    assert.deepEqual(trendParameters({ trendStyle: { width: "0.25rem" } }, 20), { width: 5 });
    // more than 20 px once converted: left out (PowerShell passes it on, EChartsTrend.Tests.ps1; so not in the fixture)
    assert.deepEqual(trendParameters({ trendStyle: { width: "2em" } }, 16), {});
    assert.deepEqual(trendParameters({}), {});
    const page = { "font-size": "20px", "--psu-chart-trend-width": "0.25rem" };
    assert.equal(readCssTokens((name) => page[name] || "").trend.width, 5);
});

test("styleTrends: a colour -Options gives a trend line as color or itemStyle.color counts as its own", () => {
    const rows = Array.from({ length: 4 }, (_, i) => ({ d: day(i), a: i }));
    for (const own of [{ color: "#00aa00" }, { itemStyle: { color: "#00aa00" } }]) {
        const options = { series: [{}, own] };
        const o = buildOption({ chartType: "line", data: rows, x: "d", y: ["a"], trend: "movingaverage", trendWindow: 2, options }, {});
        // not the series' palette colour, and over the page's token
        assert.equal(average(styleTrends(o, ["#111111"], {}, { options })).lineStyle.color, "#00aa00", JSON.stringify(own));
        assert.equal(average(styleTrends(o, ["#111111"], { color: "#ff00ff" }, { options })).lineStyle.color, "#00aa00");
    }
});

test("styleTrends: a data series coloured through lineStyle.color keeps its palette place, its average follows the line", () => {
    const rows = Array.from({ length: 4 }, (_, i) => ({ d: day(i), a: i, b: 2 * i }));
    const options = { series: [{ lineStyle: { color: "#00aa00" } }] };
    const o = buildOption({ chartType: "line", data: rows, x: "d", y: ["a", "b"], trend: "movingaverage", trendWindow: 2, options }, {});
    const styled = styleTrends(o, ["#111111", "#222222"], {}, { options });
    const colorOf = (name) => styled.series.find((s) => s.trendOf === name).lineStyle.color;
    assert.equal(colorOf("a"), "#00aa00");
    // a lineStyle colour does not free a's palette place (ECharts' visual/style.js): b keeps the second
    assert.equal(colorOf("b"), "#222222");
});

test("sparkline: a band keeps its shading and invisible edges", () => {
    const rows = Array.from({ length: 6 }, (_, i) => ({ d: day(i), a: i, lo: i - 1, hi: i + 1 }));
    const o = buildOption({ chartType: "line", sparkline: true, data: rows, x: "d", y: ["a"], band: ["lo", "hi"] }, {});
    const band = o.series.filter((s) => s.stack === "__band");
    assert.equal(band.length, 2);
    for (const s of band) {
        assert.equal(s.lineStyle.opacity, 0);
        assert.equal(s.markPoint, undefined);
    }
    assert.ok(band.some((s) => s.areaStyle && s.areaStyle.color));
});

test("style tokens, -TrendStyle and -ParetoStyle: the browser accepts exactly the values PowerShell accepts", () => {
    // the same file EChartsTrend.Tests.ps1 runs through ConvertTo-UDEChartStyle; rem and em at 16 px
    const cases = JSON.parse(readFileSync(new URL("../fixtures/style-values.json", import.meta.url), "utf8"));
    for (const { group, key, value, valid } of cases) {
        const parse = STYLE_PARSERS[group][key[0].toLowerCase() + key.slice(1)];
        assert.equal(parse(value, 16) !== undefined, valid, `${group} ${key} ${JSON.stringify(value)}`);
    }
});
