import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { buildOption } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";
import { eventsForHeight } from "../../modules/PowerShellUniversal.Component.ECharts/Components/events.js";
import { clickValue, rangeValue, shownLines } from "../../modules/PowerShellUniversal.Component.ECharts/Components/eventValue.js";

const echartsUrl = new URL("../../modules/PowerShellUniversal.Component.ECharts/node_modules/echarts/dist/echarts.esm.min.mjs", import.meta.url);
const skip = existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed";
const echarts = skip ? undefined : await import(echartsUrl);

const [from, to] = ["2026-05-01T08:00:00.000Z", "2026-05-01T10:00:00.000Z"];
const ms = (iso) => Date.parse(iso);
const rows = [{ Server: "srv-a", Start: from, End: to, Job: "Backup" }, { Server: "srv-b", Start: from, End: to, Job: "Patch" }];

// what a click on an item sends as `value`, read from the chart as ECharts holds it
function clicked(props, { series = 0, item = 0, height = 300 } = {}) {
    const chart = echarts.init(null, undefined, { renderer: "svg", ssr: true, width: 700, height });
    chart.setOption(eventsForHeight(buildOption(props, {}), height));
    const option = chart.getOption();
    chart.dispose();
    const data = option.series[series].data[item];
    return clickValue(option, series, data?.value ?? data);
}

test("a click on a gantt bar sends the lane's name; start and end stay milliseconds", { skip }, () => {
    const gantt = { chartType: "gantt", data: rows, x: "Server", start: "Start", end: "End", value: "Job" };
    assert.deepEqual(clicked(gantt), ["srv-a", ms(from), ms(to), "Backup"]);
    assert.deepEqual(clicked(gantt, { item: 1 }), ["srv-b", ms(from), ms(to), "Patch"]);
});

test("a click in an events chart: ISO text in the grid, milliseconds on the line of a lane", { skip }, () => {
    const events = { chartType: "events", data: rows, x: "Server", start: "Start" };
    assert.deepEqual(clicked({ ...events, eventStyle: "Grid" }), [from, 0]);
    assert.deepEqual(clicked({ ...events, eventStyle: "Lanes" }), [ms(from)]);
});

test("a click in other charts sends what it sent before", { skip }, () => {
    const option = { xAxis: [{ type: "category", data: ["Mon", { value: "Tue" }] }], yAxis: [{ type: "value" }], series: [{}] };
    assert.deepEqual(clickValue(option, 0, [1, 5]), ["Tue", 5]);
    assert.deepEqual(clickValue(option, 0, ["Mon", 5]), ["Mon", 5]);
    assert.equal(clickValue(option, 0, 5), 5);
    assert.deepEqual(clickValue({ series: [{}] }, 0, [3, 4]), [3, 4]);
});

test("a selected or zoomed range is ISO text on a time axis and names on a category axis", () => {
    assert.deepEqual(rangeValue({ xAxis: [{ type: "time" }] }, ms(from), ms(to)), { from, to });
    assert.deepEqual(rangeValue({ xAxis: [{ type: "category", data: ["Mon", "Tue"] }] }, -0.4, 7), { from: "Mon", to: "Tue" });
    assert.deepEqual(rangeValue({}, 1, 2), { from: 1, to: 2 });
});

test("dragging along an axis of a parallel chart sends the rows of the lines still shown, in their columns", { skip }, () => {
    const data = [{ Host: "a", Cpu: 10, Ram: 20 }, { Host: "b", Cpu: 50, Ram: 60 }, { Host: "c", Cpu: 90, Ram: 30 }];
    const chart = echarts.init(null, undefined, { renderer: "svg", ssr: true, width: 700, height: 300 });
    chart.setOption(buildOption({ chartType: "parallel", data, x: "Host", y: ["Cpu", "Ram"] }, {}));
    assert.equal(shownLines(chart, data).filtered, false);
    chart.dispatchAction({ type: "axisAreaSelect", parallelAxisId: chart.getModel().getComponent("parallelAxis", 0).id, intervals: [[40, 100]] });
    chart.renderToSVGString();
    assert.deepEqual(shownLines(chart, data, ["Host"]), { filtered: true, rows: [{ Host: "b" }, { Host: "c" }] });
    chart.dispose();
});
