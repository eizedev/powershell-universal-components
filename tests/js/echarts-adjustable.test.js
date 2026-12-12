// Tests for what an app can adjust in the ECharts module (#381): -Options at every width, the
// breakpoints, and the colours from the --psu-chart-* tokens. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { buildOption, responsive, optionForWidth, breakpoints, widthBand, layoutKeyOf, withoutUserKeys, NARROW, TINY } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";
import { scaleFonts } from "../../modules/PowerShellUniversal.Component.ECharts/Components/fonts.js";
import { chartColors, pageTheme, readCssTokens } from "../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js";
import { fitPlot, insideLabelColors } from "../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js";

const shares = [{ Team: "Ops", Tickets: 40 }, { Team: "Dev", Tickets: 25 }, { Team: "Sec", Tickets: 10 }];
const months = [{ Month: "Jan", Opened: 12 }, { Month: "Feb", Opened: 18 }, { Month: "Mar", Opened: 9 }];

// the option at a width as EChart.jsx draws it: the width rules, then the text sizes of the page
function drawn(props, width, fontSize) {
    const base = buildOption(props, { locale: "en-US" });
    return scaleFonts(optionForWidth(base, responsive(base, props, { locale: "en-US" }), width), fontSize);
}

// ---- -Options wins at every width (A2) ----------------------------------------------------------

test("-Options: legend, title, radius and labels the app set stay at 360, 520 and 800 px", () => {
    const options = {
        legend: { top: 30, textStyle: { fontSize: 13 } },
        title: { textStyle: { fontSize: 20 } },
        series: [{ radius: ["30%", "60%"], label: { position: "outside" } }]
    };
    const props = { chartType: "donut", data: shares, x: "Team", y: ["Tickets"], title: "Tickets", options };
    for (const width of [360, 520, 800]) {
        const o = drawn(props, width);
        assert.equal(o.legend.top, 30, `${width}: legend place`);
        assert.equal(o.legend.textStyle.fontSize, 13, `${width}: legend size`);
        assert.equal(o.title.textStyle.fontSize, 20, `${width}: title size`);
        assert.deepEqual(o.series[0].radius, ["30%", "60%"], `${width}: radius`);
        assert.equal(o.series[0].label.position, "outside", `${width}: label position`);
    }
    // what the app left open still follows the rules: the narrow legend's item gap, the inside percentages
    const narrow = drawn(props, 520);
    assert.equal(narrow.legend.itemGap, 6);
    assert.equal(narrow.series[0].label.formatter({ percent: 50 }), "50%");
    assert.equal(drawn(props, 800).legend.itemGap, undefined, "wide: no rule");
});

test("-Options: value labels the app turned on stay on a tiny bar chart, the toolbox goes", () => {
    const props = { chartType: "bar", data: months, x: "Month", y: ["Opened"], dataLabels: true, options: { series: { label: { show: true } }, grid: { left: 40 } } };
    const tiny = drawn(props, 360);
    assert.equal(tiny.series[0].label.show, true);
    assert.equal(tiny.grid.left, 40);
    assert.equal(tiny.toolbox.show, false);
    assert.equal(drawn({ ...props, options: undefined }, 360).series[0].label.show, false, "without -Options the tiny rule applies");
});

test("-Options: an app's text size is scaled by --psu-chart-font-size at every width, as on a wide chart", () => {
    const props = { chartType: "pie", data: shares, x: "Team", y: ["Tickets"], options: { legend: { textStyle: { fontSize: 12 } } } };
    for (const width of [360, 520, 800]) {
        assert.equal(drawn(props, width, 18).legend.textStyle.fontSize, 18, `${width} px`);
    }
});

test("withoutUserKeys: drops what -Options set, by the shapes of mergeOptions", () => {
    const rule = { legend: { itemGap: 6, textStyle: { fontSize: 11 } }, series: [{ radius: ["38%", "78%"], label: { show: true, fontSize: 11 } }, { label: { show: false } }] };
    // an object for the series applies to every element; a list of values replaces the whole key
    assert.deepEqual(withoutUserKeys(rule, { legend: { textStyle: { fontSize: 13 } }, series: { radius: "50%", label: { show: false } } }), {
        legend: { itemGap: 6, textStyle: {} },
        series: [{ label: { fontSize: 11 } }, { label: {} }]
    });
    // a list goes element by element
    assert.deepEqual(withoutUserKeys(rule, { series: [{ label: { show: false } }] }).series, [{ radius: ["38%", "78%"], label: { fontSize: 11 } }, { label: { show: false } }]);
    // a value for a whole part replaces it
    assert.deepEqual(withoutUserKeys(rule, { legend: false }), { series: rule.series });
    // a list for one part (two y axes): the rule per element, the second axis keeps the narrow size
    assert.deepEqual(withoutUserKeys({ yAxis: { axisLabel: { fontSize: 10 } } }, { yAxis: [{ axisLabel: { fontSize: 14 } }, {}] }), { yAxis: [{ axisLabel: {} }, { axisLabel: { fontSize: 10 } }] });
    // a shorter list than the option's: the axes beyond it keep the whole rule
    const two = { yAxis: [{ name: "a" }, { name: "b" }] };
    assert.deepEqual(withoutUserKeys({ yAxis: { axisLabel: { fontSize: 10 } } }, { yAxis: [{ axisLabel: { fontSize: 18 } }] }, two), { yAxis: [{ axisLabel: {} }, { axisLabel: { fontSize: 10 } }] });
    assert.equal(withoutUserKeys(rule, undefined), rule);
});

test("-Options for the first of two y axes: the second keeps the narrow text size", () => {
    const data = [{ M: "Jan", V: 1, W: 100 }, { M: "Feb", V: 2, W: 300 }];
    const props = { chartType: "line", data, x: "M", y: ["V", "W"], secondaryY: ["W"], options: { yAxis: [{ axisLabel: { fontSize: 18 } }] } };
    const o = drawn(props, 300);
    assert.equal(o.yAxis.length, 2);
    assert.equal(o.yAxis[0].axisLabel.fontSize, 18, "the app's size on the first axis");
    assert.equal(o.yAxis[1].axisLabel.fontSize, 10, "the narrow rule on the second axis");
    assert.equal(drawn(props, 800).yAxis[1].axisLabel.fontSize, undefined, "wide: no rule");
});

// ---- breakpoints (A1) and the narrow pie's legend (D6) -----------------------------------------

test("-NarrowWidth and -TinyWidth: where the rules start, 0 turns one off", () => {
    assert.deepEqual(breakpoints({}), { narrow: NARROW, tiny: TINY });
    assert.deepEqual(breakpoints({ narrowWidth: 700, tinyWidth: 0 }), { narrow: 700, tiny: 0 });
    const props = { chartType: "bar", data: months, x: "Month", y: ["Opened"], dataLabels: true };
    // wider than the default 520: narrow rules at 600 px
    assert.equal(drawn({ ...props, narrowWidth: 700 }, 600).toolbox.itemSize, 13);
    assert.equal(drawn(props, 600).toolbox.itemSize, undefined);
    // 0: no narrow and no tiny rule at any width
    const off = drawn({ ...props, narrowWidth: 0, tinyWidth: 0 }, 300);
    assert.equal(off.toolbox.itemSize, undefined);
    assert.notEqual(off.series[0].label.show, false);
    // the band decides when EChart.jsx applies the option again
    assert.equal(widthBand(500, {}), "narrow");
    assert.equal(widthBand(300, {}), "tiny");
    assert.equal(widthBand(500, { narrowWidth: 400 }), "wide");
    assert.equal(widthBand(300, { tinyWidth: 0 }), "narrow");
    assert.equal(widthBand(0, {}), "wide", "a hidden container has no band");
});

test("-TinyWidth above -NarrowWidth: a tiny chart always gets the narrow rules too", () => {
    assert.deepEqual(breakpoints({ narrowWidth: 300, tinyWidth: 400 }), { narrow: 400, tiny: 400 });
    assert.deepEqual(breakpoints({ narrowWidth: 0 }), { narrow: TINY, tiny: TINY });
    const props = { chartType: "bar", data: months, x: "Month", y: ["Opened"], dataLabels: true, narrowWidth: 300, tinyWidth: 400 };
    const o = drawn(props, 350);
    assert.equal(o.toolbox.show, false, "tiny rule");
    assert.equal(o.xAxis.axisLabel.fontSize, 10, "narrow rule");
    assert.equal(drawn(props, 450).toolbox.itemSize, undefined, "wide above both");
});

test("layoutKeyOf: a live change of -NarrowWidth draws again, and so does the next resize", () => {
    const props = { chartType: "bar", data: months, x: "Month", y: ["Opened"], dataLabels: true, narrowWidth: 520, tinyWidth: 200 };
    const option = buildOption(props, {});
    const before = layoutKeyOf(400, 300, option, props);
    assert.equal(before, "narrow");
    // the app sends -NarrowWidth 300: the key at the stored width 400 changes, so the chart is drawn again, wide
    const changed = { ...props, narrowWidth: 300 };
    const now = layoutKeyOf(400, 300, buildOption(changed, {}), changed);
    assert.equal(now, "wide");
    assert.notEqual(now, before);
    // then the container shrinks to 280 px: narrow again, with the narrow rules
    const after = layoutKeyOf(280, 300, buildOption(changed, {}), changed);
    assert.equal(after, "narrow");
    assert.notEqual(after, now);
    assert.equal(drawn(changed, 280).toolbox.itemSize, 13);
    // charts placed by size also key on the size
    const pie = { chartType: "pie", data: shares, x: "Team", y: ["Tickets"] };
    assert.notEqual(layoutKeyOf(800, 300, buildOption(pie, {}), pie), layoutKeyOf(800, 400, buildOption(pie, {}), pie));
});

test("a narrow pie keeps -Legend; without it the legend goes to the bottom", () => {
    const props = { chartType: "pie", data: shares, x: "Team", y: ["Tickets"] };
    const right = drawn({ ...props, legend: "right" }, 400);
    assert.equal(right.legend.right, 10);
    assert.equal(right.legend.bottom, undefined);
    assert.equal(drawn({ ...props, legend: "none" }, 400).legend.show, false);
    const auto = drawn(props, 400);
    assert.equal(auto.legend.show, true);
    assert.equal(auto.legend.bottom, 0);
});

// -XTitle at the end of an upright x axis, drawn by the module's ECharts (server-side rendering): the
// narrow rule's smaller margins keep its room (#397); lying, it names the category axis above the plot
const echartsUrl = new URL("../../modules/PowerShellUniversal.Component.ECharts/node_modules/echarts/index.js", import.meta.url);
test("-XTitle is drawn whole at 375 px, upright and horizontal (#397)", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    const rows = [{ Host: "db01", Iops: 1200 }, { Host: "db02", Iops: 900 }, { Host: "web01", Iops: 400 }];
    for (const extra of [{ chartType: "bar" }, { chartType: "line", xTitle: "Requests per second" }, { chartType: "bar", horizontal: true }]) {
        const props = { data: rows, x: "Host", y: ["Iops"], xTitle: "IOPS", ...extra };
        const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 375, height: 300 });
        try {
            chart.setOption({ ...drawn(props, 375), animation: false });
            const names = chart.getZr().storage.getDisplayList(true).filter((el) => el.style && el.style.text === props.xTitle).map((el) => {
                const r = el.getBoundingRect().clone();
                r.applyTransform(el.getComputedTransform());
                return r;
            });
            const label = `${extra.chartType}${extra.horizontal ? " horizontal" : ""}`;
            assert.equal(names.length, 1, `${label}: -XTitle drawn`);
            assert.ok(names[0].x >= 0 && names[0].x + names[0].width <= 375, `${label}: -XTitle inside the chart (${names[0].x}..${names[0].x + names[0].width})`);
        } finally {
            chart.dispose();
        }
    }
});

// ---- tokens: defaults per mode, and the page's values over them -------------------------------

const TOKENS = {
    fillTextDark: "#101010", fillTextLight: "#fafafa", rise: "#00aa00", fall: "#aa0000", shade: "rgba(0,0,255,0.1)",
    shadeBorder: "rgba(0,0,255,0.4)", fullscreenBackground: "#222222", error: "#ff00ff", muted: "#777777"
};

test("chartColors: each new token has a default in light and dark, and the page's value wins in both", () => {
    const page = { "--psu-chart-fill-text-dark": "#101010", "--psu-chart-fill-text-light": "#fafafa", "--psu-chart-rise": "#00aa00", "--psu-chart-fall": "#aa0000", "--psu-chart-shade": "rgba(0,0,255,0.1)", "--psu-chart-shade-border": "rgba(0,0,255,0.4)", "--psu-chart-fullscreen-background": "#222222", "--psu-chart-error": "#ff00ff" };
    const tokens = readCssTokens((name) => page[name] || "");
    for (const mode of ["light", "dark"]) {
        const plain = chartColors(mode, undefined, undefined, {});
        for (const key of Object.keys(TOKENS)) assert.ok(plain[key], `${mode}: default for ${key}`);
        const themed = chartColors(mode, undefined, undefined, tokens);
        for (const key of Object.keys(TOKENS).filter((k) => k !== "muted")) assert.equal(themed[key], TOKENS[key], `${mode}: ${key}`);
    }
    assert.notEqual(chartColors("light", undefined, undefined, {}).fullscreenBackground, chartColors("dark", undefined, undefined, {}).fullscreenBackground);
    // the palette of -LightTheme/-DarkTheme wins over the tokens' (waterfall totals, gauge arc)
    assert.equal(chartColors("light", undefined, { color: ["#abcdef"] }, tokens).palette[0], "#abcdef");
    // the full-screen background follows PSU's page unless the token sets it
    assert.equal(chartColors("dark", { background: "rgb(1, 2, 3)" }, undefined, {}).fullscreenBackground, "rgb(1, 2, 3)");
    assert.equal(chartColors("dark", { background: "rgb(1, 2, 3)" }, undefined, tokens).fullscreenBackground, "#222222");
    // the style groups of -Trend and -Type pareto stay out of the colours
    const styled = readCssTokens((name) => ({ ...page, "--psu-chart-trend-width": "3" })[name] || "");
    assert.equal(chartColors("light", undefined, undefined, styled).trend, undefined);
});

test("pageTheme: the colours of one draw, from the same page tokens, -DarkTheme's palette winning", () => {
    const psu = { background: "#000000", surface: "#1e1e1e" };
    const page = pageTheme("dark", psu, { color: ["#abcdef"] }, true);
    assert.equal(page.colors.palette[0], "#abcdef");
    assert.equal(page.colors.shade, chartColors("dark", psu, undefined, {}).shade);
    // in full screen, translucent fills are read on the full-screen background
    assert.equal(page.background, page.colors.fullscreenBackground);
});

for (const mode of ["light", "dark"]) {
    const colors = { ...chartColors(mode, undefined, undefined, {}), ...TOKENS };

    test(`tokens (${mode}): waterfall steps, totals from the palette, -TotalColor`, () => {
        const steps = [{ Step: "Revenue", Amount: 100 }, { Step: "Costs", Amount: -40 }, { Step: "Result", Amount: 0 }];
        const props = { chartType: "waterfall", data: steps, x: "Step", y: ["Amount"], totals: ["Result"] };
        const fills = (o) => o.series[1].data.map((d) => d.itemStyle.color);
        assert.deepEqual(fills(buildOption(props, { mode, colors })), ["#00aa00", "#aa0000", colors.palette[0]]);
        assert.deepEqual(fills(buildOption({ ...props, positiveColor: "#111111", negativeColor: "#222222", totalColor: "#333333" }, { mode, colors })), ["#111111", "#222222", "#333333"]);
        assert.equal(fills(buildOption({ ...props, palette: ["#123456"] }, { mode, colors }))[2], "#123456");
    });

    test(`tokens (${mode}): shade of -Band, -MarkArea and axis breaks; gauge arc; no data text`, () => {
        const band = buildOption({ chartType: "line", data: months.map((m) => ({ ...m, Lo: 5, Hi: 20 })), x: "Month", y: ["Opened"], band: ["Lo", "Hi"], markArea: [{ from: "Jan", to: "Feb" }], yBreaks: [{ start: 50, end: 90 }] }, { mode, colors });
        assert.equal(band.series.find((s) => s.areaStyle && s.stack === "__band").areaStyle.color, TOKENS.shade);
        assert.equal(band.series.find((s) => s.markArea).markArea.data[0][0].itemStyle.color, TOKENS.shade);
        assert.deepEqual(band.yAxis[0].breakArea.itemStyle, { color: TOKENS.shade, borderColor: TOKENS.shadeBorder, borderWidth: 1 });
        const gauge = buildOption({ chartType: "gauge", data: [{ V: 40 }], y: ["V"], gaugeStyle: "grade" }, { mode, colors });
        assert.deepEqual(gauge.series[0].axisLine.lineStyle.color, [[1, colors.palette[0]]]);
        assert.equal(buildOption({ chartType: "bar", data: [], x: "a", y: ["b"] }, { mode, colors }).graphic.style.fill, TOKENS.muted);
        // without colours (tests, the docs site): the defaults of the mode
        assert.equal(buildOption({ chartType: "bar", data: [], x: "a", y: ["b"] }, { mode }).graphic.style.fill, chartColors(mode, undefined, undefined, {}).muted);
    });

    test(`tokens (${mode}): text on fills, a series label colour kept, the funnel's label lines muted`, () => {
        const funnel = buildOption({ chartType: "funnel", data: shares, x: "Team", y: ["Tickets"], palette: ["#ffd10a", "#003452"] }, { mode, colors });
        const labelled = insideLabelColors(funnel, colors.palette, "#000000", undefined, colors);
        assert.deepEqual(labelled.series[0].data.map((d) => d.label.color), ["#101010", "#fafafa", "#101010"]);
        // a label colour for the whole series (-Options) wins over the contrast
        const own = buildOption({ chartType: "funnel", data: shares, x: "Team", y: ["Tickets"], options: { series: { label: { color: "#ff8800" } } } }, { mode, colors });
        assert.equal(insideLabelColors(own, colors.palette, "#000000", undefined, colors), own);
        // labels moved out of their stage: lines muted, unless the series sets a line style
        const many = Array.from({ length: 7 }, (_, i) => ({ Team: `Stage ${i}`, Tickets: Math.round(1000 * 0.6 ** i) }));
        const low = buildOption({ chartType: "funnel", data: many, x: "Team", y: ["Tickets"] }, { mode, colors });
        const out = insideLabelColors(fitPlot(low, { width: 400, height: 260 }), colors.palette, "#000000", undefined, colors).series[0].data;
        assert.equal(out[6].labelLine.lineStyle.color, TOKENS.muted);
        const lines = { series: { labelLine: { lineStyle: { color: "#00ff00" } } } };
        const styled = buildOption({ chartType: "funnel", data: many, x: "Team", y: ["Tickets"], options: lines }, { mode, colors });
        const kept = insideLabelColors(fitPlot(styled, { width: 400, height: 260 }, lines), colors.palette, "#000000", undefined, colors).series[0].data;
        assert.equal(kept[6].labelLine.lineStyle.color, "#00ff00");
    });

    test(`tokens (${mode}): gantt text contrasts with its bar and takes the series' label size`, () => {
        const runs = [{ Job: "Backup", Start: "2026-01-01T01:00:00Z", End: "2026-01-01T03:00:00Z", Label: "full" }];
        const o = buildOption({ chartType: "gantt", data: runs, x: "Job", start: "Start", end: "End", value: "Label" }, { mode, colors });
        const series = o.series[0];
        assert.equal(series.label.fontSize, 11, "on the series, where -Options and the font scale reach it");
        assert.equal(series.label.show, undefined, "ECharts draws no second label");
        // a stub of ECharts' renderItem api: the bar's fill and the label size it reads from the series
        const api = (fill) => ({ value: (i) => [0, 0, 3600000, "full"][i], coord: ([x]) => [x / 36000, 50], size: () => [0, 40], style: () => ({ fill, fontSize: 16.5 }) });
        const pale = series.renderItem({}, api("#ffd10a")).textContent.style;
        assert.equal(pale.fill, "#101010");
        assert.equal(pale.fontSize, 16.5);
        assert.equal(series.renderItem({}, api("#003452")).textContent.style.fill, "#fafafa");
    });
}

test("-EdgeLabel: size and place on the series' edgeLabel, the text per link", () => {
    const links = [{ From: "a", To: "b", Port: "443" }];
    const o = buildOption({ chartType: "graph", data: links, source: "From", target: "To", edgeLabel: "Port" }, {});
    assert.deepEqual(o.series[0].edgeLabel, { fontSize: 10, position: "middle" });
    assert.deepEqual(o.series[0].links[0].label, { show: true, formatter: "443" });
    assert.equal(scaleFonts(o, 18).series[0].edgeLabel.fontSize, 15);
});

test("funnel: left and width from -Options stay when labels move out of their stages", () => {
    const many = Array.from({ length: 7 }, (_, i) => ({ Stage: `Stage ${i}`, Count: Math.round(1000 * 0.6 ** i) }));
    const options = { series: { left: 20, width: "40%" } };
    const o = buildOption({ chartType: "funnel", data: many, x: "Stage", y: ["Count"], options }, {});
    const fitted = fitPlot(o, { width: 400, height: 260 }, options).series[0];
    assert.equal(fitted.left, 20);
    assert.equal(fitted.width, "40%");
    assert.ok(fitted.data.some((d) => d.label && d.label.position === "right"), "labels still move out");
    // a box that leaves no room right of it: the labels that do not fit are hidden, the box stays
    const full = { series: { left: 0, width: "100%" } };
    const hidden = fitPlot(buildOption({ chartType: "funnel", data: many, x: "Stage", y: ["Count"], options: full }, {}), { width: 400, height: 260 }, full).series[0];
    assert.equal(hidden.width, "100%");
    assert.ok(hidden.data.some((d) => d.label && d.label.show === false), "hidden");
    assert.ok(!hidden.data.some((d) => d.label && d.label.position === "right"), "none outside");
    // without them the funnel makes room itself
    assert.equal(typeof fitPlot(buildOption({ chartType: "funnel", data: many, x: "Stage", y: ["Count"] }, {}), { width: 400, height: 260 }).series[0].width, "number");
});
