// Tests for -Type pareto (Components/pareto.js). Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOption, rowOf, dataRows } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";
import { paretoOrder, cumulativeShares, thresholdIndex, PARETO_ID } from "../../modules/PowerShellUniversal.Component.ECharts/Components/pareto.js";
import { isHelperSeries } from "../../modules/PowerShellUniversal.Component.ECharts/Components/optionParts.js";
import { chartStyle } from "../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js";
import { textsFor } from "../../modules/PowerShellUniversal.Component.ECharts/Components/texts.js";

// the tickets of the agreed mockup, in an unsorted order
const causes = [["Printer", 22], ["Network", 48], ["VPN", 6], ["Password", 35], ["Disk", 9], ["Licence", 12], ["Other", 4]].map(([Cause, Tickets]) => ({ Cause, Tickets }));
const pareto = (props, ctx = {}) => buildOption({ chartType: "pareto", x: "Cause", y: ["Tickets"], ...props }, ctx);
const line = (o) => o.series.find((s) => s.id === PARETO_ID);
const bars = (o) => o.series.filter((s) => s.id !== PARETO_ID);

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

test("pareto: the bars after the threshold keep their colour at the dim opacity of the theme", () => {
    const o = pareto({ data: causes });
    const opacity = bars(o)[0].data.map((d) => (d.itemStyle ? d.itemStyle.opacity : 1));
    assert.deepEqual(opacity, [1, 1, 1, 1, 0.35, 0.35, 0.35]);
    assert.ok(bars(o)[0].data.every((d) => !d.itemStyle || d.itemStyle.color === undefined));
    // -ParetoThreshold moves the cut; a token sets the opacity
    const style = chartStyle("light", { paretoDim: "0.5" });
    const o50 = pareto({ data: causes, paretoThreshold: 50 }, { style });
    assert.deepEqual(bars(o50)[0].data.map((d) => (d.itemStyle ? d.itemStyle.opacity : 1)), [1, 1, 0.5, 0.5, 0.5, 0.5, 0.5]);
    assert.deepEqual(line(o50).markLine.data, [{ yAxis: 50 }]);
});

test("pareto: the share line sits on a right axis from 0 to 100 % with the reference line in the token styles", () => {
    const o = pareto({ data: causes }, { locale: "en-US" });
    assert.equal(line(o).yAxisIndex, 1);
    assert.equal(o.yAxis.length, 2);
    assert.deepEqual([o.yAxis[1].min, o.yAxis[1].max, o.yAxis[1].position], [0, 100, "right"]);
    assert.equal(o.yAxis[1].axisLabel.formatter(80), "80%");
    assert.deepEqual(line(o).markLine.data, [{ yAxis: 80 }]);
    assert.equal(line(o).markLine.label.formatter(), "80%");
    const style = chartStyle("dark", { paretoLine: "#123456", paretoThresholdDash: "dotted", paretoThresholdWidth: "2px", paretoLineWidth: "nonsense" });
    const themed = line(pareto({ data: causes }, { style }));
    assert.equal(themed.lineStyle.color, "#123456");
    assert.equal(themed.lineStyle.width, 2, "an unreadable token keeps the default");
    assert.deepEqual(themed.markLine.lineStyle, { color: "#123456", width: 2, type: "dotted" });
    // the line's data carry no rows: no click row, no label template
    assert.ok(line(o).data.every((v) => typeof v === "number"));
});

test("pareto: bars keep the first row of their category for click events; dataIndex is the rank", () => {
    const rows = [{ Cause: "A", Tickets: 1 }, { Cause: "B", Tickets: 1 }, { Cause: "B", Tickets: 1 }, { Cause: "A", Tickets: 1 }, { Cause: "B", Tickets: 1 }];
    const o = pareto({ data: rows, y: undefined, aggregate: "count" });
    assert.deepEqual(o.xAxis.data, ["B", "A"]);
    assert.deepEqual(bars(o)[0].data.map((d) => [d.value, d.rowIndex]), [[3, 1], [2, 0]]);
    assert.equal(rowOf(dataRows(rows), { data: bars(o)[0].data[0] }), rows[1]);
    // without a value column the bars are named for what they show
    const counted = buildOption({ chartType: "pareto", data: [{ Cause: "A" }, { Cause: "B" }, { Cause: "A" }], x: "Cause", aggregate: "count" }, { locale: "de-DE" });
    assert.equal(bars(counted)[0].name, textsFor("de-DE").count);
    assert.deepEqual(bars(counted)[0].data.map((d) => d.value), [2, 1]);
});

test("pareto: the share line is a helper series: no legend and no -MarkLine statistics of its own", () => {
    const o = pareto({ data: causes, markLine: ["average"] });
    assert.ok(isHelperSeries(line(o)));
    assert.equal(o.legend.show, false, "one bar series has no legend");
    assert.deepEqual(bars(o)[0].markLine.data.map((d) => d.type), ["average"]);
    assert.deepEqual(line(o).markLine.data, [{ yAxis: 80 }]);
});

test("pareto: the toolbox has no line, bar or stack switch", () => {
    const o = pareto({ data: causes, toolbox: true });
    assert.equal(o.toolbox.feature.magicType, undefined);
    assert.ok(o.toolbox.feature.saveAsImage);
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
    assert.equal(o.legend.show, true);
    const tip = o.tooltip.formatter([
        { dataIndex: 0, seriesId: "a", seriesName: "A", value: 4, marker: "" },
        { dataIndex: 0, seriesId: "b", seriesName: "B", value: 3, marker: "" },
        { dataIndex: 0, seriesId: PARETO_ID, seriesName: "Cumulative share", value: 46.7, marker: "" }
    ]);
    assert.equal(tip, "<b>Net</b><br/>A: 4<br/>B: 3<br/>Total: 7<br/>Share: 46.7%<br/>Cumulative share: 46.7%");
});

test("pareto -Horizontal: categories top-down, the share on an axis above the bars", () => {
    const o = pareto({ data: causes, horizontal: true });
    assert.equal(o.yAxis.type, "category");
    assert.equal(o.yAxis.inverse, true);
    assert.equal(o.yAxis.data[0], "Network");
    assert.deepEqual([o.xAxis[1].min, o.xAxis[1].max, o.xAxis[1].position], [0, 100, "top"]);
    assert.equal(line(o).xAxisIndex, 1);
    assert.deepEqual(line(o).markLine.data, [{ xAxis: 80 }]);
});

test("pareto: negative categories are left out and counted, in the language of -Locale", () => {
    const rows = [...causes, { Cause: "Refund", Tickets: -3 }, { Cause: "Credit", Tickets: -1 }];
    const o = pareto({ data: rows, locale: "de-DE" }, { locale: "de-DE" });
    assert.ok(!o.xAxis.data.includes("Refund"));
    assert.equal(o.graphic.style.text, textsFor("de-DE").negativeLeftOut.replace("{n}", "2"));
    assert.equal(o.graphic.style.fill, chartStyle("light", {}).muted);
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

test("pareto: every language has the texts of the type", async () => {
    const { TEXT_LANGUAGES } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/texts.js");
    for (const lang of TEXT_LANGUAGES) {
        const t = textsFor(lang === "EN" ? "en" : lang);
        assert.ok(t.share && t.cumulativeShare && t.negativeLeftOut.includes("{n}"), lang);
    }
});
