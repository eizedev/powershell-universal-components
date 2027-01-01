// Tests for what an app can adjust in the ECharts module (#381): -Options at every width, the
// breakpoints, and the colours from the --psu-chart-* tokens. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { buildOption, responsive, optionForWidth, breakpoints, widthBand, layoutKeyOf, withoutUserKeys, NARROW, TINY } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";
import { rulesAt } from "../../modules/PowerShellUniversal.Component.ECharts/Components/responsive.js";
import { sizedOption } from "../../modules/PowerShellUniversal.Component.ECharts/Components/sizedOption.js";
import { sizeText } from "../../modules/PowerShellUniversal.Component.ECharts/Components/fonts.js";
import { chartColors, drawnTheme, readCssTokens, tokenText } from "../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js";
import { fitTiles, tileText } from "../../modules/PowerShellUniversal.Component.ECharts/Components/tileText.js";
import { fitTree } from "../../modules/PowerShellUniversal.Component.ECharts/Components/treeRoom.js";
import { inFont, linesIn, textWidth } from "../../modules/PowerShellUniversal.Component.ECharts/Components/textWidth.js";
import { fitPlot, insideLabelColors } from "../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js";

const shares = [{ Team: "Ops", Tickets: 40 }, { Team: "Dev", Tickets: 25 }, { Team: "Sec", Tickets: 10 }];
const months = [{ Month: "Jan", Opened: 12 }, { Month: "Feb", Opened: 18 }, { Month: "Mar", Opened: 9 }];

// the option at a width as EChart.jsx draws it: the width rules, then the text sizes of the page
function drawn(props, width, fontSize) {
    const base = buildOption(props, { locale: "en-US" });
    const rules = responsive(base, props, { locale: "en-US" });
    return sizeText(optionForWidth(base, rules, width), { narrow: rulesAt(rules, width).length > 0, size: fontSize });
}

// the whole option at a size, with names, values and trees fitted to their room
function atSize(props, size, tokens = {}) {
    const base = buildOption(props, { locale: "en-US" });
    return sizedOption(base, responsive(base, props, { locale: "en-US" }), size, { tokens, user: props.options });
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
    assert.equal(drawn(props, 800).legend.itemGap, 8, "wide: no rule");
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
        assert.equal(drawn(props, width, 21).legend.textStyle.fontSize, 18, `${width} px`);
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
    assert.equal(o.yAxis[1].axisLabel.fontSize, 12, "the narrow size on the second axis");
    assert.equal(drawn(props, 800).yAxis[1].axisLabel.fontSize, 13, "wide: the size of small text");
});

// ---- breakpoints (A1) and the narrow pie's legend (D6) -----------------------------------------

test("-NarrowWidth and -TinyWidth: where the rules start, 0 turns one off", () => {
    assert.deepEqual(breakpoints({}), { narrow: NARROW, tiny: TINY });
    assert.deepEqual(breakpoints({ narrowWidth: 700, tinyWidth: 0 }), { narrow: 700, tiny: 0 });
    const props = { chartType: "bar", data: months, x: "Month", y: ["Opened"], dataLabels: true };
    // wider than the default 520: narrow rules at 600 px
    assert.equal(drawn({ ...props, narrowWidth: 700 }, 600).toolbox.feature.magicType.show, false);
    assert.equal(drawn(props, 600).toolbox.feature.magicType.show, undefined);
    // 0: no narrow and no tiny rule at any width
    const off = drawn({ ...props, narrowWidth: 0, tinyWidth: 0 }, 300);
    assert.equal(off.toolbox.feature.magicType.show, undefined);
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
    assert.equal(o.xAxis.axisLabel.fontSize, 12, "narrow size");
    assert.equal(drawn(props, 450).toolbox.feature.magicType.show, undefined, "wide above both");
});

test("layoutKeyOf: a live change of -NarrowWidth draws again, and so does the next resize", () => {
    const props = { chartType: "bar", data: months, x: "Month", y: ["Opened"], dataLabels: true, narrowWidth: 520, tinyWidth: 200 };
    const option = buildOption(props, {});
    const before = layoutKeyOf(400, 300, option, props);
    assert.equal(before.split("|")[0], "narrow");
    // the app sends -NarrowWidth 300: the key at the stored width 400 changes, so the chart is drawn again, wide
    const changed = { ...props, narrowWidth: 300 };
    const now = layoutKeyOf(400, 300, buildOption(changed, {}), changed);
    assert.equal(now.split("|")[0], "wide");
    assert.notEqual(now, before);
    // then the container shrinks to 280 px: narrow again, with the narrow rules
    const after = layoutKeyOf(280, 300, buildOption(changed, {}), changed);
    assert.equal(after.split("|")[0], "narrow");
    assert.notEqual(after, now);
    assert.equal(drawn(changed, 280).toolbox.feature.magicType.show, false);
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

// ---- tokens: defaults per mode, and the page's values over them -------------------------------

const TOKENS = {
    fillTextDark: "#101010", fillTextLight: "#fafafa", rise: "#00aa00", fall: "#aa0000", shade: "rgba(0,0,255,0.1)",
    shadeBorder: "rgba(0,0,255,0.4)", fullscreenBackground: "#222222", error: "#ff00ff", muted: "#777777"
};

test("tokenText: the values of the chart's own element, never those of <html>; only rem and em count against <html> (#716)", (t) => {
    const html = { fontSize: "20px", "--psu-chart-1": "#111111", "--psu-chart-text": "#222222" };
    const chart = { fontSize: "40px", "--psu-chart-1": " #7b1fa2 ", "--psu-chart-font-size": "0.8rem" };
    const before = [globalThis.document, globalThis.getComputedStyle];
    t.after(() => { [globalThis.document, globalThis.getComputedStyle] = before; });
    globalThis.document = { documentElement: html };
    globalThis.getComputedStyle = (element) => ({ ...element, getPropertyValue: (name) => element[name] ?? "" });
    const values = JSON.parse(tokenText(chart));
    assert.deepEqual(readCssTokens((name) => values[name]), { palette: ["#7b1fa2"], fontSize: 16 });
    assert.equal(tokenText(chart), tokenText({ ...chart }));
});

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

test("drawnTheme: the colours of one draw, from the same page tokens, -DarkTheme's palette winning", () => {
    const psu = { background: "#000000", surface: "#1e1e1e" };
    const page = drawnTheme("dark", psu, { color: ["#abcdef"] }, {}, true);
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
        assert.equal(sizeText({ series: [series] }).series[0].label.fontSize, 13, "on the series, where -Options and the font scale reach it");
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
    assert.deepEqual(o.series[0].edgeLabel, { position: "middle" });
    assert.deepEqual(o.series[0].links[0].label, { show: true, formatter: "443" });
    assert.equal(sizeText(o).series[0].edgeLabel.fontSize, 13);
    assert.equal(sizeText(o, { size: 28 }).series[0].edgeLabel.fontSize, 26);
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

// ---- text sizes by role -------------------------------------------------------------------------

test("text sizes: what -Options and -LightTheme set wins, wide and narrow", () => {
    const o = { title: { text: "T" }, legend: {}, xAxis: { type: "category", axisLabel: { fontSize: 20 } }, yAxis: { type: "value" }, series: [{ type: "gauge" }] };
    const theme = { title: { textStyle: { fontSize: 30 } }, legend: { textStyle: { fontSize: 15 } }, valueAxis: { axisLabel: { fontSize: 17 } }, gauge: { detail: { fontSize: 40 } } };
    for (const narrow of [false, true]) {
        const sized = sizeText(o, { narrow, theme });
        assert.equal(sized.xAxis.axisLabel.fontSize, 20, "-Options");
        assert.equal(sized.title.textStyle.fontSize, 30, "the theme's title");
        assert.equal(sized.legend.textStyle.fontSize, 15, "the theme's legend");
        assert.equal(sized.yAxis.axisLabel.fontSize, 17, "the theme's value axis");
        assert.equal(sized.series[0].detail.fontSize, 40, "the theme's gauge");
        assert.equal(sized.series[0].axisLabel.fontSize, narrow ? 11 : 13, "what nobody set");
    }
    assert.equal(o.title.textStyle, undefined, "the option itself is left alone");
});

test("heatmap: every value stays, as large as its cell allows, and names turn only where they do not fit", () => {
    const names = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const data = names.flatMap((Month) => ["North", "South"].map((Site) => ({ Month, Site, Load: 1234 })));
    const props = { chartType: "heatmap", data, x: "Month", y: ["Site"], value: "Load", dataLabels: true };
    const at = (width, options, extra) => atSize({ ...props, ...extra, options }, { width, height: 400 });
    assert.equal(at(1000).series[0].label.fontSize, 13);
    assert.equal(at(1000).xAxis.axisLabel.rotate, undefined);
    const phone = at(358);
    assert.equal(phone.series[0].label.fontSize, 9, "four digits in a cell of 23 px");
    assert.equal(at(358, undefined, { data: data.map((row) => ({ ...row, Load: 1234567 })) }).series[0].label.fontSize, 8, "the smallest size");
    assert.equal(phone.series[0].label.show, true);
    assert.equal(phone.xAxis.axisLabel.rotate, 45);
    assert.equal(phone.xAxis.axisLabel.interval, 0, "every month keeps its name");
    const own = at(358, { series: [{ label: { fontSize: 16 } }], xAxis: { axisLabel: { rotate: 90 } } });
    assert.equal(own.series[0].label.fontSize, 16);
    assert.equal(own.xAxis.axisLabel.rotate, 90);
});

test("names along the x axis: all of them where they fit, broken at their spaces, and drawn again when that changes", () => {
    const data = ["Applications", "Network", "Server", "Service Desk"].map((Team) => ({ Team, Tickets: 5 }));
    const props = { chartType: "bar", data, x: "Team", y: ["Tickets"] };
    const label = (width, options) => atSize({ ...props, options }, { width, height: 300 }).xAxis.axisLabel;
    assert.equal(label(1000).interval, 0);
    assert.equal(label(358).interval, 0, "narrow, still all of them");
    assert.equal(label(345).formatter("Service Desk", 3), "Service\nDesk");
    assert.equal(label(345).formatter("Applications", 0), "Applications", "a word is never broken");
    assert.equal(label(200).interval, undefined, "too narrow for the longest word: ECharts leaves some out");
    assert.equal(label(358, { xAxis: { axisLabel: { interval: 1 } } }).interval, 1, "-Options wins");
    const option = buildOption(props, {});
    const key = (width) => layoutKeyOf(width, 300, option, props);
    assert.equal(key(1000), key(900), "the same lines: no redraw, a type picked in the toolbox stays");
    assert.notEqual(key(1000), key(330));
});

test("a tree keeps the room its first and its last names need", () => {
    const data = [{ Path: "vCenter/Infrastructure/vm-mgmt (2 vCPU)" }, { Path: "vCenter/Test/vm-a" }];
    const props = { chartType: "tree", data, path: ["Path"], depth: 1 };
    const tree = (width, options) => atSize({ ...props, options }, { width, height: 300 }).series[0];
    assert.ok(tree(358).right > 100 && tree(358).right < 150, `right ${tree(358).right}`);
    assert.ok(tree(1000).left < 100, `left ${tree(1000).left}`);
    assert.equal(tree(358, { series: { right: 20 } }).right, 20, "-Options wins");
    const plain = { ...props, data: [{ Path: "a/vm", Cpu: 4 }] };
    const templated = { ...plain, labelTemplate: "{Path} with {Cpu} vCPU" };
    const rightOf = (p) => atSize(p, { width: 1000, height: 300 }).series[0].right;
    assert.ok(rightOf(templated) > rightOf(plain) + 60, "the text of -LabelTemplate counts, not the name");
    const long = { ...props, data: [{ Path: `a/${"long name ".repeat(12)}` }] };
    assert.equal(atSize(long, { width: 358, height: 300 }).series[0].right, 143, "at most 40 % of the width");
});

test("a layered graph is placed in px, so the labels on its lines keep their text size", () => {
    const links = [["fw", "core"], ["core", "a"], ["core", "b"], ["a", "host"], ["b", "host"]].map(([From, To]) => ({ From, To, Port: "443" }));
    const props = { chartType: "graph", layout: "layered", data: links, source: "From", target: "To", edgeLabel: "Port" };
    for (const width of [358, 1000]) {
        const s = atSize(props, { width, height: 400 }).series[0];
        // the names give way to each other, never to a text on a line
        assert.deepEqual(["node", "edge"].map((dataType) => s.labelLayout({ dataType }).hideOverlap), [true, false]);
        const span = (key) => Math.max(...s.data.map((d) => d[key])) - Math.min(...s.data.map((d) => d[key]));
        assert.ok(Math.abs(span("x") - (width - s.left - s.right)) < 0.01);
        assert.ok(Math.abs(span("y") - (400 - s.top - s.bottom)) < 0.01);
        assert.ok(s.links.every((l) => l.label.show), "a short text fits every line");
    }
    const long = { ...props, data: links.map((l) => ({ ...l, Port: "port9 > Te1/0/1" })) };
    const shown = (width) => atSize(long, { width, height: 400 }).series[0].links.map((l) => l.label.show);
    assert.equal(shown(358)[0], false, "longer than its line: left out");
    assert.ok(shown(1000).every(Boolean));
    const narrow = atSize(long, { width: 358, height: 400 });
    assert.match(String(narrow.tooltip.formatter({ dataType: "edge", data: narrow.series[0].links[0] })), /port9 &gt; Te1\/0\/1/, "the tooltip shows what is left out");
});

test("a funnel keeps a text inside its last stage when each line fits there", () => {
    const data = [["Created", 2000], ["Closed", 1810], ["Answered", 1640], ["Closed within SLA", 1525]].map(([Stage, Tickets]) => ({ Stage, Tickets }));
    const props = { chartType: "funnel", data, x: "Stage", y: ["Tickets"] };
    const outside = (width) => atSize(props, { width, height: 300 }).series[0].data.filter((d) => d.label?.position === "right").map((d) => d.name);
    assert.deepEqual(outside(1000), []);
    assert.deepEqual(outside(600), ["Closed within SLA"]);
});

test("the values of a heatmap get smaller in a wide font, so they do not touch", () => {
    const data = Array.from({ length: 24 }, (_, i) => ({ Month: `M${i % 12}`, City: i < 12 ? "A" : "B", Value: 800 + i }));
    const sizeIn = (family) => inFont(family, () => atSize({ chartType: "heatmap", data, x: "Month", y: ["City"], value: "Value", dataLabels: true }, { width: 342, height: 320 }).series[0].label.fontSize);
    const estimated = sizeIn("Wide");
    // each character of the font "Wide" is 0.7 em wide, of any other 0.5 em; "System" sets small text wider, as Apple's font does
    const widthOf = (font) => (font.endsWith("Wide") ? 0.7 : font.endsWith("System") && parseFloat(font) < 20 ? 0.6 : 0.5);
    const context = { font: "", measureText(text) { return { width: parseFloat(this.font) * text.length * widthOf(this.font) }; } };
    globalThis.document = { createElement: () => ({ getContext: () => context }) };
    try {
        assert.ok(sizeIn("Wide") < estimated && sizeIn("Wide") >= 8);
        const widthAt = (size) => inFont("System", () => textWidth("0123456789", size)).toFixed(1);
        assert.deepEqual([1, 11, 30].map(widthAt), ["6.0", "66.0", "150.0"], "measured in the size it is drawn in");
        assert.ok(sizeIn("Narrow") > sizeIn("Wide"));
    } finally {
        delete globalThis.document;
    }
});

// ---- text and drawings with little room ------------------------------------------------------------

test("treemap: an amount stands in its tile whole or not at all, a name is shortened", () => {
    const text = "Block storage\n\u20ac19,312.00";
    const lines = (shown, width) => tileText(shown, shown.split("\n")[0], width, 11);
    assert.equal(lines(text, 200), text);
    assert.equal(lines(text, 80), text, "the amount fits, the name is cut by ECharts");
    assert.equal(lines(text, 50), "Block storage", "no part of the amount");
    assert.equal(lines("Backup\n\u20ac7", 30), "\u20ac7", "no room for the name, but for the amount");
    assert.equal(lines(text, 24), "", "no room for either");
    assert.equal(tileText("Acme Corporation: 19,312", "Acme Corporation", 70, 11), "", "-LabelTemplate: a line with a number is not cut");
    assert.equal(tileText(new Intl.NumberFormat("fa-IR", { style: "currency", currency: "EUR" }).format(19312), "Acme", 45, 11), "", "an amount in other digits is one too");
    assert.equal(tileText("Server in the big rack", "srv01", 80, 11), "Server in the big rack", "-LabelColumn: a text without a number is");
    assert.equal(tileText("Acme\n123,456,789\n12", "Acme", 60, 11), "Acme\n12", "each line for itself");
    const tile = { width: 50, borderWidth: 0 };
    const chart = { getModel: () => ({ getSeriesByIndex: () => ({ getData: () => ({ getItemLayout: () => tile }) }) }) };
    const base = buildOption({ chartType: "treemap", data: [{ a: "Block storage", n: 19312 }], path: ["a"], y: ["n"] }, { locale: "en-US" });
    const { formatter } = fitTiles(base, chart, "Arial").series[0].label;
    assert.equal(formatter({ name: "Block storage", value: 1931200, seriesIndex: 0, dataIndex: 1 }), "Block storage", "for the width of the drawn tile");
});

test("calendar: two years stay above the colour scale in a low and narrow chart", () => {
    const data = ["2025-01-01", "2025-06-30", "2025-12-31", "2026-01-01", "2026-12-31"].map((day, n) => ({ day, n }));
    const props = { chartType: "calendar", data, x: "day", y: ["n"] };
    for (const [width, height] of [[326, 420], [326, 240], [1000, 420], [1000, 240]]) {
        const { calendar } = atSize(props, { width, height });
        const ends = calendar.map((c) => c.top + 7 * c.cellSize[1]);
        assert.ok(ends[0] + 20 <= calendar[1].top, `${width}x${height}: room for the months of the second year`);
        assert.ok(ends[1] <= height - 50, `${width}x${height}: the second year ends at ${ends[1]}`);
        const { formatter } = calendar[0].monthLabel ?? {};
        assert.equal(formatter ? formatter({ nameMap: "Jan" }) : "Jan", width < 500 ? "J" : "Jan");
    }
    const own = atSize({ ...props, options: { calendar: [{ cellSize: ["auto", 20] }] } }, { width: 326, height: 240 });
    assert.equal(own.calendar[0].top, 56, "an own cell size keeps the places");
});

test("matrix: the names above the columns get smaller before a word breaks, not below 11 px; an own size stays", () => {
    const data = Array.from({ length: 8 }, (_, i) => `Availability ${i}`).flatMap((kpi) => ["A", "B"].map((customer) => ({ kpi, customer, week: 1, value: 2 })));
    const props = { chartType: "matrix", data, y: ["customer"], groupBy: "kpi", x: "week", value: "value" };
    const size = (width, options) => atSize({ ...props, options }, { width, height: 400 }).matrix.x.label.fontSize;
    assert.equal(size(1000), 13);
    assert.ok(size(600) > 11 && size(600) < 13, `as large as its column allows: ${size(600)}`);
    assert.equal(size(530), 11);
    assert.equal(size(530, { matrix: { x: { label: { fontSize: 16 } } } }), 16);
    assert.equal(size(530, { matrix: { left: "5%" } }), 13, "a place in per cent leaves the size alone");
});

test("candlestick: price and volume start at the same place", () => {
    const data = [{ date: "2026-01-01", open: 90, close: 100, low: 80, high: 108, volume: 4 }];
    const { yAxis } = atSize({ chartType: "candlestick", data, x: "date", volume: "volume", format: "currency", currency: "EUR" }, { width: 326, height: 420 });
    assert.ok(yAxis[1].axisLabel.margin > yAxis[0].axisLabel.margin, "the shorter numbers of the volume get the missing room");
});

test("horizontal bars in a narrow chart have fewer numbers, none over another", () => {
    const { xAxis } = drawn({ chartType: "bar", horizontal: true, data: months, x: "Month", y: ["Opened"] }, 326);
    const axis = Array.isArray(xAxis) ? xAxis[0] : xAxis;
    assert.equal(axis.splitNumber, 2);
    assert.equal(axis.axisLabel.hideOverlap, true);
});

test("-Options or a theme with one text size for the whole chart: every text but the title has it, at every width", () => {
    const textStyle = { fontSize: 20 };
    const base = { chartType: "bar", data: months, x: "Month", y: ["Opened"], title: "Tickets", legend: "top", dataLabels: true };
    const sizes = (o) => [[o.xAxis].flat()[0].axisLabel.fontSize, o.legend.textStyle.fontSize, o.series[0].label.fontSize, [o.title].flat()[0].textStyle.fontSize];
    for (const [width, title] of [[1000, 18], [500, 16]]) {
        assert.deepEqual(sizes(atSize({ ...base, options: { textStyle } }, { width, height: 300 })), [20, 20, 20, title]);
        const built = buildOption(base, { locale: "en-US" });
        assert.deepEqual(sizes(sizedOption(built, responsive(built, base, {}), { width, height: 300 }, { tokens: {}, theme: { textStyle } })), [20, 20, 20, title]);
    }
});

test("very many names or candles are drawn, not measured one by one", () => {
    const data = Array.from({ length: 200000 }, (_, i) => ({ at: `Run ${i}`, n: i % 100, open: 1, close: 2, low: 0, high: 3, volume: 5 }));
    for (const props of [{ chartType: "line", y: ["n"] }, { chartType: "candlestick", volume: "volume" }]) {
        const all = { ...props, data, x: "at" };
        const base = buildOption(all, { locale: "en-US" });
        assert.doesNotThrow(() => layoutKeyOf(800, 400, base, all));
        assert.equal(atSize(all, { width: 800, height: 400 }).xAxis?.length ?? 1, props.volume ? 2 : 1);
    }
});

test("tree: names between two levels get smaller before they cover each other; an own size stays", () => {
    const data = [["Customer B", "Production", "vm-b1 (4 vCPU)"], ["Infrastructure", "Management", "vm-mgmt (2 vCPU)"]].map(([a, b, c]) => ({ root: "vCenter", a, b, c, n: 1 }));
    const props = { chartType: "tree", data, path: ["root", "a", "b", "c"], y: ["n"] };
    const size = (width, more) => atSize({ ...props, ...more }, { width, height: 400 }).series[0].label.fontSize;
    assert.equal(size(1000), 13);
    assert.ok(size(358) >= 8 && size(358) < 11, `358 px: ${size(358)}`);
    assert.equal(size(358, { options: { series: [{ label: { fontSize: 12 } }] } }), 12);
    const option = buildOption(props, {});
    const key = (width) => layoutKeyOf(width, 400, option, props);
    assert.notEqual(key(0), key(1000), "drawn again when a hidden tab opens");
    assert.notEqual(key(420), key(1000), "and when the names need another size");
    assert.equal(key(1000), key(1100), "not when nothing changes: opened branches stay open");
    for (let width = 370; width < 520; width += 5) {
        const drawnAs = (w) => { const [s] = atSize(props, { width: w, height: 400 }).series; return [s.label.fontSize, s.left, s.right].join(); };
        if (drawnAs(width) === drawnAs(width + 5)) assert.equal(key(width), key(width + 5), `${width} px: no redraw for nothing`);
    }
    const leaves = Array.from({ length: 200000 }, (_, i) => ({ name: `Leaf ${i}` }));
    const wide = { type: "tree", orient: "LR", symbolSize: 10, initialTreeDepth: 2, data: [{ name: "r", children: [{ name: "a", children: leaves }] }] };
    assert.doesNotThrow(() => fitTree({ series: [wide] }, { width: 800 }));
});

test("names on the x axis that take two lines keep the text -Options sets around them, and numbers their no-break spaces", () => {
    const data = ["Very long department name", "Another long department"].map((team) => ({ team, n: 1 }));
    const label = (formatter) => atSize({ chartType: "bar", data, x: "team", y: ["n"], options: { xAxis: { axisLabel: { formatter } } } }, { width: 300, height: 300 }).xAxis.axisLabel;
    assert.match(label("{value} (kg)").formatter("Very long department name", 0), /\n[^]*\(kg\)$/);
    assert.deepEqual(linesIn("Very long\nkg", 500, 11), ["Very long", "kg"], "a line break of the app stays");
    const large = { chartType: "bar", data, x: "team", y: ["n"], options: { textStyle: { fontSize: 22 } } };
    const plain = { ...large, options: undefined };
    const key = (props) => layoutKeyOf(560, 300, buildOption(props, {}), props);
    assert.notEqual(key(large), key(plain), "a chart with larger text is drawn again where its own names need it");
    assert.deepEqual(linesIn("12\u202f500\u00a0\u20ac of it", 5, 11), ["12\u202f500\u00a0\u20ac", "of", "it"]);
});

test("calendar: years never cover each other, also in a chart too low for them", () => {
    const data = [2022, 2023, 2024, 2025, 2026].map((year) => ({ day: `${year}-06-01`, n: 1 }));
    const { calendar } = atSize({ chartType: "calendar", data, x: "day", y: ["n"] }, { width: 800, height: 300 });
    calendar.slice(1).forEach((c, i) => assert.ok(c.top >= calendar[i].top + 7 * calendar[i].cellSize[1] + 13, `year ${i + 2}`));
});

const echartsUrl = new URL("../../modules/PowerShellUniversal.Component.ECharts/node_modules/echarts/index.js", import.meta.url);
test("calendar: every year has weeks of the same width, also one with a single day", { skip: !existsSync(echartsUrl) && "the ECharts module's packages are not installed" }, async () => {
    const data = ["2025-03-01", "2026-06-01", "2026-12-31", "2027-01-01"].map((day, n) => ({ day, n }));
    const echarts = await import(echartsUrl);
    const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 1000, height: 420 });
    chart.setOption(atSize({ chartType: "calendar", data, x: "day", y: ["n"] }, { width: 1000, height: 420 }));
    const widths = () => [0, 1, 2].map((i) => chart.getModel().getComponent("calendar", i).coordinateSystem.getCellWidth());
    const weeks = widths();
    for (const own of [{ right: "5%" }, { left: "center", right: 20 }, { right: 300 }]) {
        chart.setOption(atSize({ chartType: "calendar", data, x: "day", y: ["n"], options: { calendar: own } }, { width: 1000, height: 420 }), true);
        assert.ok(widths().every((week) => week > 0), `drawn with the app's own place ${JSON.stringify(own)}`);
    }
    chart.setOption(atSize({ chartType: "calendar", data, x: "day", y: ["n"], options: { calendar: { left: 80 } } }, { width: 1000, height: 420 }), true);
    assert.ok(widths().every((week) => Math.abs(week - widths()[0]) < 0.1), "also with the app's own place in px");
    chart.dispose();
    assert.ok(weeks.every((week) => Math.abs(week - weeks[0]) < 0.1), `width of a week per year: ${weeks}`);
});

test("matrix: the last value goes above its line where the cell is too narrow for both", () => {
    const data = Array.from({ length: 6 }, (_, i) => `K${i}`).flatMap((kpi) => ["A", "B"].flatMap((customer) => [1, 2].map((week) => ({ kpi, customer, week, value: 90 + week }))));
    const props = { chartType: "matrix", data, y: ["customer"], groupBy: "kpi", x: "week", value: "value" };
    const at = (width, extra, height = 400) => atSize({ ...props, ...extra }, { width, height });
    const wide = at(1100);
    assert.equal(wide.matrix.body, undefined);
    assert.equal(wide.series[0].endLabel.show, true);
    const narrow = at(330);
    assert.deepEqual(narrow.matrix.body.data[0], { coord: ["K0", "A"], value: "92" });
    assert.ok(narrow.series.every((s) => !s.endLabel.show), "the value stands there once");
    assert.ok(narrow.grid[0].right < wide.grid[0].right, "the line takes the room");
    assert.equal(at(330, {}, 130).series[0].endLabel.show, true, "rows too low for a value above the line");
    assert.equal(at(330, { cellType: "bar" }).matrix.body, undefined, "bars have no last value");
    const long = (value, format = "currency:EUR") => at(330, { data: data.map((d) => ({ ...d, value })), format }).matrix.body;
    assert.ok(long(127.5).data.every((cell) => textWidth(cell.value, long(127.5).label.fontSize) <= 330 / 6), "a long value is whole");
    assert.equal(long(123456789, "percent").data.length, 0, "one that cannot be whole is left out");
    const themed = (theme) => sizedOption(buildOption(props, {}), [], { width: 330, height: 400 }, { tokens: {}, theme }).matrix.body;
    assert.equal(themed({ line: { endLabel: { color: "#123456" } } }).label.color, "#123456", "the theme's colour goes with the value");
    assert.equal(themed({ matrix: { body: { itemStyle: { borderColor: "#123456" } } } }).data.length, 12);
    const mixed = at(330, { data: data.map((d) => ({ ...d, value: d.kpi === "K0" ? 123456789 : 0.5 })), format: "percent" }).matrix.body;
    assert.deepEqual([mixed.data.length, mixed.label.fontSize], [10, at(330, { data: data.map((d) => ({ ...d, value: 0.5 })), format: "percent" }).matrix.body.label.fontSize], "a value left out does not shrink the others");
    for (const options of [{ grid: { right: 30 } }, { series: [{ endLabel: { show: true } }] }, { matrix: { body: { data: [] } } }]) {
        assert.equal(at(330, { options }).series[0].endLabel.show, true, `the app's own ${Object.keys(options)} stays`);
    }
});

test("the first name along the x axis starts at its bar when half of it would reach over the edge", () => {
    const label = (first) => {
        const data = [first, ...Array.from({ length: 19 }, (_, i) => `N${i}`)].map((name) => ({ name, n: 1 }));
        return atSize({ chartType: "bar", data, x: "name", y: ["n"] }, { width: 340, height: 300 }).xAxis.axisLabel;
    };
    assert.deepEqual([label("Infrastructure-and-Platform-Services").alignMinLabel, label("Infrastructure-and-Platform-Services").showMinLabel], ["left", true]);
    assert.equal(label("N").alignMinLabel, undefined);
});
