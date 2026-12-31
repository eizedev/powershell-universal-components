// Tests for what a chart keeps over PSU's light/dark switch: zoom, legend selection and brush
// (modules/PowerShellUniversal.Component.ECharts/Components/viewState.js). Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readView, applyView, setThemeKeepingView, handOverView, takeHandedOverView, setOptionForWidth } from "../../modules/PowerShellUniversal.Component.ECharts/Components/viewState.js";
import { buildOption, responsive, optionForWidth } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";

// a chart that answers getOption and the brush model and records the actions it is sent
function fakeChart(option, brushAreas) {
    const actions = [];
    return {
        actions,
        isDisposed: () => false,
        getOption: () => option,
        getModel: () => ({ getComponent: (type) => (type === "brush" && brushAreas ? { areas: brushAreas } : undefined) }),
        dispatchAction: (payload, opt) => actions.push({ payload, opt })
    };
}

test("readView: the zoom of each dataZoom, the legend selection of all legends and the brush areas", () => {
    const chart = fakeChart(
        { dataZoom: [{ start: 40, end: 60 }, { start: 40, end: 60 }], legend: [{ selected: { a: true, b: false } }, { selected: { c: false } }] },
        [{ brushType: "lineX", coordRange: [5, 8], panelId: "grid--0", range: [100, 200], brushStyle: {} }]
    );
    assert.deepEqual(readView(chart), {
        zoom: [{ dataZoomIndex: 0, start: 40, end: 60 }, { dataZoomIndex: 1, start: 40, end: 60 }],
        legend: { a: true, b: false, c: false },
        brush: [{ brushType: "lineX", coordRange: [5, 8], panelId: "grid--0" }]
    });
    // a chart without zoom, legend and brush has nothing to keep; nor has one not drawn yet
    assert.equal(readView(fakeChart({})), null);
    assert.equal(readView(fakeChart({ legend: [{ selected: {} }] })), null);
    assert.equal(readView(null), null);
    // before its first setOption a chart has no model (the theme effect runs before the option effect)
    assert.equal(readView({ isDisposed: () => false, getModel: () => undefined, getOption: () => undefined }), null);
});

test("applyView: the kept state as silent actions, so no -OnZoom, -OnSelect or -OnLegendChange fires", () => {
    const chart = fakeChart({});
    applyView(chart, { zoom: [{ dataZoomIndex: 0, start: 40, end: 60 }], legend: { a: true, b: false }, brush: [{ brushType: "lineX", coordRange: [5, 8], panelId: "grid--0" }] });
    assert.deepEqual(chart.actions, [
        { payload: { type: "dataZoom", batch: [{ dataZoomIndex: 0, start: 40, end: 60 }] }, opt: { silent: true } },
        { payload: { type: "legendSelect", name: "a" }, opt: { silent: true } },
        { payload: { type: "legendUnSelect", name: "b" }, opt: { silent: true } },
        { payload: { type: "brush", areas: [{ brushType: "lineX", coordRange: [5, 8], panelId: "grid--0" }] }, opt: { silent: true } }
    ]);
    const empty = fakeChart({});
    applyView(empty, null);
    applyView(empty, { zoom: [], legend: {}, brush: [] });
    assert.deepEqual(empty.actions, []);
});

test("handOverView: a chart mounted with the same id in the same task gets the view; later gets nothing", async () => {
    const zoomed = () => fakeChart({ dataZoom: [{ start: 40, end: 60 }] });
    handOverView("chart1", zoomed());
    assert.deepEqual(takeHandedOverView("chart1"), { zoom: [{ dataZoomIndex: 0, start: 40, end: 60 }], legend: {}, brush: [] });
    // taken once
    assert.equal(takeHandedOverView("chart1"), null);
    // an id nobody mounts at once (the page was left) is forgotten
    handOverView("chart2", zoomed());
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(takeHandedOverView("chart2"), null);
    // no id: nothing to match
    handOverView(undefined, zoomed());
    assert.equal(takeHandedOverView(undefined), null);
});

// the same against the real ECharts of the module (server-side rendering, no DOM)
const echartsUrl = new URL("../../modules/PowerShellUniversal.Component.ECharts/node_modules/echarts/index.js", import.meta.url);
test("ECharts: zoom, legend selection and brush survive setTheme and a new instance", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    const option = {
        animation: false,
        legend: {},
        brush: { xAxisIndex: 0 },
        xAxis: { type: "category", data: Array.from({ length: 20 }, (_, i) => String(i)) },
        yAxis: { type: "value" },
        dataZoom: [{ type: "inside", xAxisIndex: [0], filterMode: "none" }, { type: "slider", xAxisIndex: [0] }],
        series: [{ name: "a", type: "line", data: Array.from({ length: 20 }, (_, i) => i) }, { name: "b", type: "line", data: Array.from({ length: 20 }, (_, i) => 20 - i) }]
    };
    // nothing to keep before the first option
    const blank = echarts.init(null, null, { renderer: "svg", ssr: true, width: 600, height: 400 });
    setThemeKeepingView(blank, { color: ["#ff0000"] });
    assert.equal(readView(blank), null);
    blank.dispose();
    const make = () => {
        const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 600, height: 400 });
        chart.setOption(option);
        return chart;
    };
    const state = (chart) => {
        const o = chart.getOption();
        return { zoom: o.dataZoom.map((d) => [d.start, d.end]), selected: o.legend[0].selected, brush: chart.getModel().getComponent("brush").areas.map((a) => a.coordRange) };
    };
    const chart = make();
    chart.dispatchAction({ type: "dataZoom", start: 40, end: 60 });
    chart.dispatchAction({ type: "legendUnSelect", name: "b" });
    chart.dispatchAction({ type: "brush", areas: [{ brushType: "lineX", xAxisIndex: 0, coordRange: [5, 8] }] });
    const expected = { zoom: [[40, 60], [40, 60]], selected: { a: true, b: false }, brush: [[5, 8]] };
    assert.deepEqual(state(chart), expected);
    const events = [];
    ["datazoom", "legendselectchanged"].forEach((name) => chart.on(name, () => events.push(name)));
    // setTheme alone builds the chart from its option again: zoom, legend and brush are gone
    setThemeKeepingView(chart, { color: ["#ff0000", "#00ff00"] });
    assert.deepEqual(state(chart), expected);
    assert.deepEqual(events, []);
    // PSU mounts the chart again on its first theme switch: a new instance of the same id
    handOverView("t", chart);
    chart.dispose();
    const again = make();
    applyView(again, takeHandedOverView("t"));
    assert.deepEqual(state(again), expected);
    again.dispose();
});

test("ECharts: what the width rules hid or shrank comes back when the chart widens; zoom, legend and -Options stay (#395)", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    const rows = Array.from({ length: 20 }, (_, i) => ({ Day: String(i + 1), Opened: 10 + (i % 7), Closed: 8 + (i % 5) }));
    const props = { chartType: "bar", data: rows, x: "Day", y: ["Opened", "Closed"], title: "Tickets", subtitle: "Last 20 days", brush: true, options: { legend: { itemGap: 20 } } };
    const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 800, height: 400 });
    // as EChart.jsx draws on every resize and on a change of -NarrowWidth or -TinyWidth
    const draw = (p, width) => {
        const base = buildOption(p, { locale: "en-US" });
        chart.resize({ width, height: 400 });
        const rules = responsive(base, p, { locale: "en-US" });
        setOptionForWidth(chart, { ...optionForWidth(base, rules, width), animation: false }, { width, rules });
    };
    // what the rules change outside the replaced parts: toolbox buttons and size, legend and title sizes
    const looks = () => {
        const { toolbox: [t], legend: [l], title: [h] } = chart.getOption();
        const shown = Object.fromEntries(Object.entries(t.feature).map(([name, f]) => [name, f.show !== false]));
        return { toolbox: [t.show, t.itemSize, t.itemGap, shown], legend: [l.itemGap, l.itemWidth, l.itemHeight, l.textStyle.fontSize], title: [h.textStyle.fontSize, h.subtextStyle.fontSize] };
    };
    try {
        draw(props, 800);
        const wide = looks();
        assert.equal(wide.toolbox[3].dataZoom && wide.toolbox[3].brush && wide.toolbox[3].magicType, true);
        chart.dispatchAction({ type: "dataZoom", start: 20, end: 80 });
        chart.dispatchAction({ type: "legendUnSelect", name: "Closed" });
        chart.dispatchAction({ type: "brush", areas: [{ brushType: "lineX", xAxisIndex: 0, coordRange: [5, 8] }] });
        // wide, narrow, tiny, narrow, wide: back at 800 px the chart looks as it did at the start
        for (const width of [400, 300, 400, 800]) {
            draw(props, width);
            const o = chart.getOption();
            assert.deepEqual([o.dataZoom[0].start, o.dataZoom[0].end], [20, 80], `${width}: zoom`);
            assert.equal(o.legend[0].selected.Closed, false, `${width}: legend selection`);
            assert.equal(o.legend[0].itemGap, 20, `${width}: -Options`);
            assert.deepEqual(chart.getModel().getComponent("brush").areas.map((a) => a.coordRange), [[5, 8]], `${width}: brush`);
        }
        assert.deepEqual(looks(), wide);
        // the same width, -NarrowWidth raised over it and back (the app sends new props)
        draw({ ...props, narrowWidth: 900 }, 800);
        assert.equal(looks().toolbox[3].dataZoom, false);
        draw(props, 800);
        assert.deepEqual(looks(), wide);
        // both rules turned off while the chart stays tiny: it looks wide at 300 px
        draw(props, 300);
        draw({ ...props, narrowWidth: 0, tinyWidth: 0 }, 300);
        assert.deepEqual(looks(), wide);
    } finally {
        // a failed assertion must not leave the chart running: node would not exit
        chart.dispose();
    }
});

test("ECharts: the reader's window and the slider's room below the axis survive a redraw with new rows (-Zoom Slider)", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    const rowsOf = (n) => Array.from({ length: n }, (_, i) => ({ Time: new Date(Date.UTC(2026, 10, 3, i)).toISOString(), Ms: 90 + (i % 9) }));
    const props = { chartType: "line", data: rowsOf(48), x: "Time", y: "Ms", zoom: "Slider" };
    const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 800, height: 400 });
    // as EChart.jsx draws an update
    const draw = (p) => setOptionForWidth(chart, { ...buildOption(p, { locale: "en-US" }), animation: false }, { width: 800 });
    const drawn = () => {
        const o = chart.getOption();
        return { zoom: o.dataZoom.filter(Boolean).map((z) => [z.type, z.start, z.end]), bottom: o.grid[0].bottom };
    };
    try {
        draw(props);
        assert.deepEqual(drawn(), { zoom: [["slider", 0, 100]], bottom: 42 });
        // the reader drags the slider
        chart.dispatchAction({ type: "dataZoom", start: 20, end: 60 });
        draw({ ...props, data: rowsOf(54) });
        assert.deepEqual(drawn(), { zoom: [["slider", 20, 60]], bottom: 42 });
    } finally {
        chart.dispose();
    }
});

test("ECharts: a tree drawn again at another width keeps its opened and closed branches; new data starts afresh", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 800, height: 400 });
    const source = {};
    const option = { series: [{ type: "tree", initialTreeDepth: 1, data: [{ name: "r", children: [{ name: "a", children: [{ name: "a1", children: [{ name: "x" }] }] }, { name: "b", children: [{ name: "b1" }] }] }] }] };
    const open = () => chart.getModel().getSeriesByIndex(0).getData().tree.root.children[0].children.map((node) => Boolean(node.isExpand));
    setOptionForWidth(chart, option, { width: 800, source });
    const before = open();
    const node = chart.getModel().getSeriesByIndex(0).getData().tree.root.children[0].children[0];
    chart.dispatchAction({ type: "treeExpandAndCollapse", seriesIndex: 0, dataIndex: node.dataIndex });
    const changed = open();
    assert.notDeepEqual(changed, before);
    setOptionForWidth(chart, option, { width: 400, source });
    assert.deepEqual(open(), changed);
    setOptionForWidth(chart, option, { width: 400, source: {} });
    assert.deepEqual(open(), before);
    chart.dispose();
});
