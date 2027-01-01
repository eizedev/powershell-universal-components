// The reader's switch to line, bar or stack stays (modules/PowerShellUniversal.Component.ECharts/Components/typeSwitch.js),
// against the real ECharts of the module (server-side rendering, no DOM). Run: node --test tests/js/
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { buildOption } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";
import { keepSwitch } from "../../modules/PowerShellUniversal.Component.ECharts/Components/typeSwitch.js";
import { applyView, handOverView, setOptionForWidth, setThemeKeepingView, takeHandedOverView } from "../../modules/PowerShellUniversal.Component.ECharts/Components/viewState.js";

const echartsUrl = new URL("../../modules/PowerShellUniversal.Component.ECharts/node_modules/echarts/index.js", import.meta.url);
const skip = existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed";
const echarts = skip ? undefined : await import(echartsUrl);

const charts = [];
afterEach(() => charts.splice(0).forEach((c) => c.dispose()));

// a chart that keeps the switch as EChart.jsx does
function chartOf() {
    const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 600, height: 400 });
    charts.push(chart);
    for (const event of ["magictypechanged", "restore"]) chart.on(event, (e) => keepSwitch(chart, e));
    return chart;
}
const rows = (off = 0) => ["Mon", "Tue", "Wed"].flatMap((Day, i) => ["OPS", "DEV"].map((Team, k) => ({ Day, Team, Tickets: 5 + i + 3 * k + off })));
const bars = { chartType: "bar", x: "Day", y: ["Tickets"], groupBy: "Team" };
const draw = (chart, props = bars, data = rows()) => setOptionForWidth(chart, buildOption({ ...props, data }, {}), { width: 600 });
const features = (chart) => chart.getViewOfComponentModel(chart.getModel().getComponent("toolbox"))._features;
// a click on a button of the toolbox, in ECharts' own code
function click(chart, name, type) {
    const feature = features(chart).get(name);
    feature.onclick(chart.getModel(), feature.api, type);
}
const types = (chart) => chart.getOption().series.map((s) => s.type).join();
const stacked = (chart) => chart.getOption().series.every((s) => s.stack);
const icon = (chart, name) => features(chart).get("magicType").model.get(["iconStatus", name]);
const title = (chart) => features(chart).get("magicType").model.get(["title", "stack"]);

// what PSU and the app do to a chart the reader has switched; each returns the chart that is drawn then
const later = {
    "new rows": (chart) => (draw(chart, bars, rows(4)), chart),
    "no rows, then rows": (chart) => (draw(chart, bars, []), draw(chart, bars, rows(4)), chart),
    "another theme": (chart) => (setThemeKeepingView(chart, { color: ["#123456"] }), chart),
    "a remount, then new rows": (chart) => {
        handOverView("c", chart);
        const next = chartOf();
        draw(next);
        applyView(next, takeHandedOverView("c"));
        draw(next, bars, rows(4));
        return next;
    }
};

for (const [name, change] of Object.entries(later)) {
    test(`the switch to lines and to a stack stays over ${name}`, { skip }, () => {
        const first = chartOf();
        draw(first);
        const unstacked = title(first);
        click(first, "magicType", "line");
        click(first, "magicType", "stack");
        const chart = change(first);
        assert.equal(types(chart), "line,line");
        assert.ok(stacked(chart));
        assert.equal(chart.getOption().xAxis[0].boundaryGap, false, "lines start at the axis, as after the click");
        assert.deepEqual([icon(chart, "line"), icon(chart, "stack")], ["emphasis", "emphasis"]);
        assert.notEqual(title(chart), unstacked, "the button names what it does next");
        // the buttons go on from what is drawn
        click(chart, "magicType", "stack");
        click(chart, "magicType", "bar");
        assert.equal(types(chart), "bar,bar");
        assert.ok(!stacked(chart));
        assert.equal(title(chart), unstacked);
        assert.equal(types(change(chart)), "bar,bar");
    });
}

test("the rows drawn after a switch are the new ones", { skip }, () => {
    const chart = chartOf();
    draw(chart);
    click(chart, "magicType", "line");
    draw(chart, bars, rows(100));
    assert.deepEqual(chart.getModel().getSeriesByIndex(0).getData().mapArray("y", (v) => v).every((v) => v > 100), true);
});

test("Restore brings the chart of the app back, also after new rows and a remount", { skip }, () => {
    for (const change of Object.values(later)) {
        const first = chartOf();
        draw(first);
        click(first, "magicType", "line");
        const chart = change(first);
        click(chart, "restore");
        assert.equal(types(chart), "bar,bar");
        draw(chart, bars, rows(8));
        assert.equal(types(chart), "bar,bar");
    }
});

test("an app that draws another type itself ends the switch", { skip }, () => {
    const chart = chartOf();
    draw(chart);
    click(chart, "magicType", "stack");
    draw(chart, { ...bars, chartType: "line" });
    assert.equal(types(chart), "line,line");
    assert.ok(!stacked(chart));
});

test("a chart of another kind with the same id does not take the switch", { skip }, () => {
    for (const other of [{ ...bars, chartType: "line" }, { ...bars, stacked: true }]) {
        const first = chartOf();
        draw(first);
        click(first, "magicType", "stack");
        click(first, "magicType", "line");
        handOverView("c", first);
        const next = chartOf();
        draw(next, other);
        const built = JSON.stringify(next.getOption().series.map((s) => [s.type, s.stack]));
        applyView(next, takeHandedOverView("c"));
        assert.equal(JSON.stringify(next.getOption().series.map((s) => [s.type, s.stack])), built);
    }
});

test("a stack of the app that the reader took apart stays apart", { skip }, () => {
    const chart = chartOf();
    draw(chart, { ...bars, stacked: true });
    click(chart, "magicType", "stack");
    click(chart, "magicType", "stack");
    assert.ok(!stacked(chart));
    draw(chart, { ...bars, stacked: true }, rows(3));
    assert.ok(!stacked(chart));
});

test("trend lines are left as they are", { skip }, () => {
    const chart = chartOf();
    const props = { chartType: "bar", x: "Day", y: ["Tickets"], trend: "linear" };
    const data = rows().filter((r) => r.Team === "OPS");
    draw(chart, props, data);
    const before = types(chart);
    click(chart, "magicType", "line");
    const switched = types(chart);
    assert.notEqual(switched, before);
    draw(chart, props, data);
    assert.equal(types(chart), switched);
});

test("a live chart does not draw its switched lines in again with every update", { skip }, () => {
    const chart = chartOf();
    draw(chart);
    click(chart, "magicType", "line");
    draw(chart, bars, rows(1));
    const view = chart.getViewOfSeriesModel(chart.getModel().getSeriesByIndex(0));
    draw(chart, bars, rows(2));
    assert.ok(chart.getViewOfSeriesModel(chart.getModel().getSeriesByIndex(0)) === view);
});
