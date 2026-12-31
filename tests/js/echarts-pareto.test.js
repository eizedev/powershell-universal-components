// Tests for -Type pareto (Components/pareto.js). Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOption, rowOf, dataRows, responsive } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";
import { paretoOrder, cumulativeShares, thresholdIndex, stylePareto, PARETO_ID } from "../../modules/PowerShellUniversal.Component.ECharts/Components/pareto.js";
import { isHelperSeries, NAME_ROW } from "../../modules/PowerShellUniversal.Component.ECharts/Components/optionParts.js";
import { themeObject, readCssTokens, paretoStyle, styleValues, drawnTheme, STYLE_PARSERS, PARETO_STYLE } from "../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js";
import { textsFor, TEXT_LANGUAGES } from "../../modules/PowerShellUniversal.Component.ECharts/Components/texts.js";
import { insideLabelColors } from "../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js";
import { blend, textOn } from "../../modules/PowerShellUniversal.Component.ECharts/Components/contrast.js";
import { sizeText } from "../../modules/PowerShellUniversal.Component.ECharts/Components/fonts.js";
import { STYLE_TOKENS } from "../../shared/js/chartTokens.js";

// the tickets of the agreed mockup, in an unsorted order
const causes = [["Printer", 22], ["Network", 48], ["VPN", 6], ["Password", 35], ["Disk", 9], ["Licence", 12], ["Other", 4]].map(([Cause, Tickets]) => ({ Cause, Tickets }));
const pareto = (props, ctx = {}) => buildOption({ chartType: "pareto", x: "Cause", y: ["Tickets"], ...props }, ctx);
const line = (o) => o.series.find((s) => s.id === PARETO_ID);
const bars = (o) => o.series.filter((s) => s.id !== PARETO_ID);
const opacities = (o) => bars(o)[0].data.map((d) => (d.itemStyle ? d.itemStyle.opacity : 1));
const light = themeObject("light", undefined, undefined, {});
const tokens = (css) => paretoStyle(readCssTokens((n) => css[n] || ""));

test("pareto: bars largest first, equal values in the order of their first row", () => {
    assert.deepEqual(paretoOrder([3, 5, 3, 5, 1]), [1, 3, 0, 2, 4]);
    const o = pareto({ data: causes });
    assert.deepEqual(o.xAxis.data, ["Network", "Password", "Printer", "Licence", "Disk", "VPN", "Other"]);
    const tie = pareto({ data: [{ Cause: "B", Tickets: 2 }, { Cause: "A", Tickets: 2 }, { Cause: "C", Tickets: 3 }] });
    assert.deepEqual(tie.xAxis.data, ["C", "B", "A"]);
});

test("pareto: the cumulative share ends at 100 and the threshold index is the first to reach it", () => {
    const shares = cumulativeShares([48, 35, 22, 12, 9, 6, 4]);
    assert.equal(shares[shares.length - 1], 100);
    assert.deepEqual(shares.map((s) => Math.round(s)), [35, 61, 77, 86, 93, 97, 100]);
    assert.equal(thresholdIndex(shares, 80), 3);
    // exactly on the threshold counts as reaching it, also when float sums land a hair below
    assert.equal(thresholdIndex(cumulativeShares([0.7, 0.1, 0.2]), 80), 1);
    assert.equal(thresholdIndex(null, 80), -1);
    assert.equal(cumulativeShares([0, 0]), null);
});

test("pareto: the bars after the threshold keep their colour; only the fill is dimmed, labels keep full contrast", () => {
    const o = pareto({ data: causes, dataLabels: true });
    assert.deepEqual(opacities(o), [1, 1, 1, 1, PARETO_STYLE.dimOpacity, PARETO_STYLE.dimOpacity, PARETO_STYLE.dimOpacity]);
    assert.equal(PARETO_STYLE.dimOpacity, 0.5);
    const dimmed = bars(o)[0].data[4];
    assert.equal(dimmed.itemStyle.color, undefined);
    assert.equal(dimmed.label.opacity, 1);
    // -ParetoThreshold moves the cut, the token sets the opacity
    const o50 = pareto({ data: causes, paretoThreshold: 50 });
    assert.deepEqual(line(o50).markLine.data, [{ yAxis: 50 }]);
    const styled = stylePareto(o50, light, tokens({ "--psu-chart-pareto-dim-opacity": "0.3" }));
    assert.deepEqual(opacities(styled), [1, 1, 0.3, 0.3, 0.3, 0.3, 0.3]);
});

test("pareto: the share line sits on a right axis from 0 to 100 %, named by -SecondaryTitle", () => {
    const o = pareto({ data: causes, secondaryTitle: "Share" }, { locale: "en-US" });
    assert.equal(line(o).yAxisIndex, 1);
    assert.deepEqual([o.yAxis[1].min, o.yAxis[1].max, o.yAxis[1].position, o.yAxis[1].name], [0, 100, "right", "Share"]);
    assert.equal(o.yAxis[1].axisLabel.formatter(80), "80%");
    assert.deepEqual(line(o).markLine.data, [{ yAxis: 80 }]);
    assert.equal(line(o).markLine.label.formatter(), "80%");
    // the line's data carry no rows: no click row, no label template
    assert.ok(line(o).data.every((v) => typeof v === "number"));
});

test("stylePareto: line and reference line in the theme's text and muted colours, never a series colour", () => {
    const o = stylePareto(pareto({ data: causes }), light, {});
    const text = light.textStyle.color;
    const muted = light.categoryAxis.axisLabel.color;
    assert.equal(line(o).lineStyle.color, text);
    assert.equal(line(o).itemStyle.color, text);
    assert.equal(line(o).markLine.lineStyle.color, muted);
    assert.ok(!light.color.includes(text) && !light.color.includes(muted));
    assert.deepEqual([line(o).lineStyle.width, line(o).lineStyle.type, line(o).symbolSize], [PARETO_STYLE.lineWidth, PARETO_STYLE.lineDash, PARETO_STYLE.symbolSize]);
    // dark mode follows the dark theme
    const dark = themeObject("dark", undefined, undefined, {});
    assert.equal(line(stylePareto(pareto({ data: causes }), dark, {})).lineStyle.color, dark.textStyle.color);
});

test("stylePareto: the --psu-chart-pareto-* tokens; values that cannot be read keep the defaults", () => {
    const style = tokens({
        "--psu-chart-pareto-line-color": "#123456",
        "--psu-chart-pareto-line-width": "3px",
        "--psu-chart-pareto-symbol-size": "10",
        "--psu-chart-pareto-threshold-color": "#c62828",
        "--psu-chart-pareto-threshold-dash": "6 3",
        "--psu-chart-pareto-threshold-width": "nonsense",
        "--psu-chart-pareto-dim-opacity": "2"
    });
    assert.deepEqual(style, { lineColor: "#123456", lineWidth: 3, symbolSize: 10, thresholdColor: "#c62828", thresholdDash: [6, 3] });
    const o = stylePareto(pareto({ data: causes }), light, style);
    assert.deepEqual(line(o).lineStyle, { width: 3, type: "solid", color: "#123456" });
    assert.equal(line(o).symbolSize, 10);
    assert.deepEqual(line(o).markLine.lineStyle, { width: PARETO_STYLE.thresholdWidth, type: [6, 3], color: "#c62828" });
    assert.deepEqual(opacities(o)[6], PARETO_STYLE.dimOpacity);
    // a colour -Options gave the line wins over the token; its points follow it
    const options = { series: [{}, { lineStyle: { color: "#00aa00" } }] };
    const own = line(stylePareto(pareto({ data: causes, options }), light, style, options));
    assert.deepEqual([own.lineStyle.color, own.itemStyle.color, own.lineStyle.width], ["#00aa00", "#00aa00", 3]);
    // other charts pass unchanged
    const bar = buildOption({ chartType: "bar", data: causes, x: "Cause", y: ["Tickets"] }, {});
    assert.equal(stylePareto(bar, light, style), bar);
});

test("one token reader reads the trend and pareto groups; the theme stays as without them", () => {
    const tokens = readCssTokens((n) => ({ "--psu-chart-pareto-line-color": "#123456", "--psu-chart-trend-color": "#654321" })[n] || "");
    assert.deepEqual([tokens.pareto, tokens.trend], [{ lineColor: "#123456" }, { color: "#654321" }]);
    assert.deepEqual(themeObject("light", undefined, undefined, tokens), light);
});

test("-ParetoStyle wins over -Options, the token and the default; every key is read as its token", () => {
    const options = { series: [{}, { lineStyle: { color: "#00aa00", width: 5 } }] };
    const page = tokens({ "--psu-chart-pareto-line-color": "#123456", "--psu-chart-pareto-dim-opacity": "0.3", "--psu-chart-pareto-threshold-width": "2" });
    const chart = styleValues("pareto", { lineColor: "#c62828", dimOpacity: 0.2, symbolSize: "nonsense", unknown: 1 });
    assert.deepEqual(chart, { lineColor: "#c62828", dimOpacity: 0.2 });
    const o = stylePareto(pareto({ data: causes, options }), light, page, options, chart);
    // the chart's colour over -Options' colour; -Options' width over the default; the token's threshold width
    assert.deepEqual([line(o).lineStyle.color, line(o).lineStyle.width, line(o).markLine.lineStyle.width], ["#c62828", 5, 2]);
    assert.equal(opacities(o)[6], 0.2);
    // rem and em against the page's root font size
    assert.deepEqual(styleValues("pareto", { lineWidth: "0.25rem" }, 20), { lineWidth: 5 });
});

// the cases of tests/fixtures/style-values.json (pareto among them) run in echarts-trend.test.js
test("every style token has its parser", () => {
    for (const [group, names] of Object.entries(STYLE_TOKENS)) {
        assert.deepEqual(Object.keys(STYLE_PARSERS[group]).sort(), Object.keys(names).sort(), group);
    }
});

test("pareto -GroupBy -DataLabels: labels on dimmed bars are read on the fill as drawn over the page", () => {
    const rows = causes.flatMap((c) => ["A", "B"].map((Site) => ({ ...c, Site, Tickets: c.Tickets / 2 })));
    const palette = ["#ffd10a", "#5070dd"];
    const o = insideLabelColors(stylePareto(pareto({ data: rows, groupBy: "Site", dataLabels: true }), light, {}), palette, "#303133", "#000000");
    const first = bars(o)[0];
    // undimmed: dark text on the yellow; dimmed at 0.5 over black: the darker blend wants white text
    assert.equal(first.label.color, textOn("#ffd10a"));
    assert.equal(textOn(blend("#ffd10a", "#000000", 0.5)), "#ffffff");
    assert.equal(first.data[6].label.color, "#ffffff");
    assert.equal(first.data[6].label.opacity, 1);
    assert.equal(first.data[0].label, undefined);
});

test("pareto -Horizontal with all three titles: each name beyond its axis' labels, a row of room for it", () => {
    const titles = { xTitle: "Cause", yTitle: "Tickets", secondaryTitle: "Share" };
    const plain = pareto({ data: causes, horizontal: true });
    const o = pareto({ data: causes, horizontal: true, ...titles });
    // value axis below, share axis above: centred, past their labels
    assert.deepEqual([o.xAxis[0].name, o.xAxis[0].nameLocation, o.xAxis[0].nameGap], ["Tickets", "middle", o.xAxis[1].nameGap]);
    assert.deepEqual([o.xAxis[1].name, o.xAxis[1].nameLocation], ["Share", "middle"]);
    assert.equal(o.xAxis[1].axisLabel.alignMaxLabel, "right", "100 % inside the narrow right margin");
    // the category axis: at its top (inverse: start), beginning at the axis, a row above the share axis'
    // name, so long names cannot overlap on a narrow chart
    assert.deepEqual([o.yAxis.name, o.yAxis.nameLocation, o.yAxis.nameTextStyle.align, o.yAxis.nameGap], ["Cause", "start", "left", o.xAxis[1].nameGap + NAME_ROW]);
    assert.equal(o.grid.bottom, plain.grid.bottom + NAME_ROW);
    assert.equal(o.grid.top, plain.grid.top + 2 * NAME_ROW);
    assert.equal(o.grid.right, plain.grid.right, "no room right of an axis end");
    // one title alone takes only its own row
    assert.equal(pareto({ data: causes, horizontal: true, yTitle: "Tickets" }).grid.top, plain.grid.top);
    const xOnly = pareto({ data: causes, horizontal: true, xTitle: "Cause" });
    assert.deepEqual([xOnly.grid.top, xOnly.yAxis.nameGap], [plain.grid.top + NAME_ROW, o.xAxis[1].nameGap]);
    // the narrow width rules keep the rows (they set left and right only)
    const narrow = responsive(o, { chartType: "pareto", horizontal: true, ...titles }).find((r) => r.maxWidth < 600);
    assert.equal(narrow.option.grid.top, undefined);
    assert.equal(narrow.option.grid.bottom, undefined);
});

test("labels on translucent fills are read on the card, on the page in full screen", () => {
    const psu = { background: "#000000", surface: "#1e1e1e" };
    assert.equal(drawnTheme("dark", psu, undefined).background, "#1e1e1e");
    assert.equal(drawnTheme("dark", psu, undefined, {}, true).background, "#000000");
    assert.equal(drawnTheme("light", {}, undefined).background, "#fff");
});

test("pareto -XTitle: centred below the category labels, clear of the share axis' 0 %", () => {
    const plain = pareto({ data: causes });
    const o = pareto({ data: causes, xTitle: "Cause" });
    assert.deepEqual([o.xAxis.name, o.xAxis.nameLocation], ["Cause", "middle"]);
    assert.ok(o.xAxis.nameGap > 0);
    assert.equal(o.grid.bottom, plain.grid.bottom + NAME_ROW);
    assert.equal(o.grid.right, plain.grid.right, "no room right of the axis end");
});

test("pareto: the left-out note and its room grow with --psu-chart-font-size", () => {
    const rows = [...causes, { Cause: "Refund", Tickets: -3 }];
    const o = pareto({ data: rows });
    const drawn = stylePareto(sizeText(o, { size: 28 }), light, {});
    assert.equal(drawn.graphic.style.fontSize, 26);
    assert.equal(drawn.grid.bottom, o.grid.bottom + 26);
    assert.equal(stylePareto(o, light, {}).grid.bottom, o.grid.bottom);
});

test("pareto: bars keep the first row of their category for click events; dataIndex is the rank", () => {
    const rows = [{ Cause: "A", Tickets: 1 }, { Cause: "B", Tickets: 1 }, { Cause: "B", Tickets: 1 }, { Cause: "A", Tickets: 1 }, { Cause: "B", Tickets: 1 }];
    const o = pareto({ data: rows, y: undefined, aggregate: "count" });
    assert.deepEqual(o.xAxis.data, ["B", "A"]);
    assert.deepEqual(bars(o)[0].data.map((d) => [d.value, d.rowIndex]), [[3, 1], [2, 0]]);
    assert.equal(rowOf(dataRows(rows), { data: bars(o)[0].data[0] }), rows[1]);
});

test("pareto without a value column counts the rows, also without -Aggregate", () => {
    const rows = [{ Cause: "A" }, { Cause: "B" }, { Cause: "A" }];
    for (const aggregate of ["count", undefined]) {
        const o = buildOption({ chartType: "pareto", data: rows, x: "Cause", aggregate }, { locale: "de-DE" });
        assert.equal(bars(o)[0].name, textsFor("de-DE").count);
        assert.deepEqual(bars(o)[0].data.map((d) => d.value), [2, 1], String(aggregate));
    }
});

test("pareto: the legend names the bars and the line; the line is a helper series for -MarkLine statistics", () => {
    const o = pareto({ data: causes, markLine: ["average"] });
    assert.ok(isHelperSeries(line(o)));
    assert.equal(o.legend.show, true, "also for a single bar series");
    assert.deepEqual(bars(o)[0].markLine.data.map((d) => d.type), ["average"]);
    assert.deepEqual(line(o).markLine.data, [{ yAxis: 80 }]);
});

test("pareto: the toolbox has no line, bar or stack switch, and stays clear of the share axis below a title", () => {
    const o = pareto({ data: causes, toolbox: true });
    assert.equal(o.toolbox.feature.magicType, undefined);
    assert.ok(o.toolbox.feature.saveAsImage);
    // the line ends at the top right, where the toolbox sits below a title: as every plot, it starts below
    // it, and a name of the share axis has a row of its own there
    const titled = { data: causes, title: "Tickets" };
    const bar = buildOption({ chartType: "bar", x: "Cause", y: ["Tickets"], ...titled }, {});
    assert.equal(pareto(titled).grid.top, bar.grid.top);
    const named = { ...titled, secondaryTitle: "Share" };
    assert.equal(pareto(named).grid.top, pareto({ ...named, toolbox: false }).grid.top + NAME_ROW);
    assert.equal(pareto({ data: causes }).grid.top, buildOption({ chartType: "bar", data: causes, x: "Cause", y: ["Tickets"] }, {}).grid.top);
});

test("pareto with -GroupBy: stacked bars ranked by the category total, the line on the totals", () => {
    const rows = [
        { Cause: "Disk", Site: "B", Tickets: 5 }, { Cause: "Disk", Site: "A", Tickets: 1 },
        { Cause: "Net", Site: "A", Tickets: 4 }, { Cause: "Net", Site: "B", Tickets: 3 },
        { Cause: "VPN", Site: "A", Tickets: 2 }
    ];
    const o = pareto({ data: rows, groupBy: "Site" }, { locale: "en-US" });
    assert.deepEqual(o.xAxis.data, ["Net", "Disk", "VPN"]);
    assert.deepEqual(bars(o).map((s) => [s.name, s.stack]), [["A", "pareto"], ["B", "pareto"]]);
    assert.deepEqual(bars(o)[1].data.map((d) => d.value), [3, 5, null]);
    assert.deepEqual(line(o).data.map((v) => Math.round(v)), [47, 87, 100]);
    const tip = o.tooltip.formatter([
        { dataIndex: 0, seriesId: "a", seriesName: "A", value: 4, marker: "" },
        { dataIndex: 0, seriesId: "b", seriesName: "B", value: 3, marker: "" },
        { dataIndex: 0, seriesId: PARETO_ID, seriesName: "Cumulative share", value: 46.7, marker: "" }
    ]);
    assert.equal(tip, "<b>Net</b><br/>A: 4<br/>B: 3<br/>Total: 7<br/>Share: 46.7%<br/>Cumulative share: 46.7%");
});

test("pareto with -TooltipTemplate: the bars' rows, then share and cumulative share; the line adds no row", () => {
    const rows = [{ C: "a", V: 5 }, { C: "b", V: 3 }];
    const o = buildOption({ chartType: "pareto", data: rows, x: "C", y: ["V"], tooltipTemplate: "{C}: {V}" }, { locale: "en-US" });
    const bar = { dataIndex: 0, seriesIndex: 0, seriesId: "v", seriesName: "V", name: "a", value: 5, marker: "", data: bars(o)[0].data[0] };
    const share = { dataIndex: 0, seriesIndex: 1, seriesId: PARETO_ID, seriesName: "Cumulative share", name: "a", value: 62.5, marker: "", data: 62.5 };
    assert.equal(String(o.tooltip.formatter([bar, share])), "<b>a</b><br/>a: 5<br/>Share: 62.5%<br/>Cumulative share: 62.5%");
});

test("pareto -Horizontal: categories top-down, the share on an axis above, the threshold label written level", () => {
    const o = pareto({ data: causes, horizontal: true });
    assert.equal(o.yAxis.type, "category");
    assert.equal(o.yAxis.inverse, true);
    assert.equal(o.yAxis.data[0], "Network");
    assert.deepEqual([o.xAxis[1].min, o.xAxis[1].max, o.xAxis[1].position], [0, 100, "top"]);
    assert.equal(line(o).xAxisIndex, 1);
    assert.deepEqual(line(o).markLine.data, [{ xAxis: 80 }]);
    assert.deepEqual([line(o).markLine.label.position, line(o).markLine.label.rotate], ["insideEndTop", 0]);
    assert.equal(pareto({ data: causes }).series.find((s) => s.id === PARETO_ID).markLine.label.rotate, undefined);
});

test("pareto: negative categories are left out and counted in the language of -Locale, in the muted colour", () => {
    const rows = [...causes, { Cause: "Refund", Tickets: -3 }, { Cause: "Credit", Tickets: -1 }];
    const o = pareto({ data: rows, locale: "de-DE" }, { locale: "de-DE" });
    assert.ok(!o.xAxis.data.includes("Refund"));
    assert.equal(o.graphic.style.text, textsFor("de-DE").negativeLeftOut.replace("{n}", "2"));
    assert.equal(stylePareto(o, light, {}).graphic.style.fill, light.categoryAxis.axisLabel.color);
    assert.equal(pareto({ data: causes }).graphic, undefined);
});

test("pareto: a total of 0 draws the bars without line and dimming; no rows say No data", () => {
    const o = pareto({ data: [{ Cause: "A", Tickets: 0 }, { Cause: "B", Tickets: 0 }] });
    assert.equal(line(o), undefined);
    assert.ok(bars(o)[0].data.every((d) => !d.itemStyle));
    assert.ok(!Array.isArray(o.yAxis) || o.yAxis.length === 1);
    const empty = pareto({ data: [] });
    assert.equal(empty.graphic.style.text, "No data");
});

test("pareto: value labels go on a tiny chart, as for bars", () => {
    const props = { chartType: "pareto", data: causes, x: "Cause", y: ["Tickets"], dataLabels: true };
    const tiny = responsive(buildOption(props, {}), props).find((r) => r.maxWidth < 400);
    assert.ok(tiny.option.series.every((s) => s.label && s.label.show === false));
});

test("pareto: every language has the texts of the type", () => {
    for (const lang of TEXT_LANGUAGES) {
        const t = textsFor(lang === "EN" ? "en" : lang);
        assert.ok(t.share && t.cumulativeShare && t.negativeLeftOut.includes("{n}"), lang);
    }
});
