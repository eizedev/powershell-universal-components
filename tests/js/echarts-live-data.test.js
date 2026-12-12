// Tests for the rows of Set-UDEChartData -Append and -MaxRows and their hand-over over PSU's remount
// (modules/PowerShellUniversal.Component.ECharts/Components/liveData.js). Run: node --test tests/js/
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { NO_LIVE_DATA, nextLiveData, handOverLiveData, takeLiveData } from "../../modules/PowerShellUniversal.Component.ECharts/Components/liveData.js";
import { handOverView, takeHandedOverView, setOptionForWidth, readView } from "../../modules/PowerShellUniversal.Component.ECharts/Components/viewState.js";
import { buildOption, responsive, optionForWidth } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";
import { withSeriesIds } from "../../modules/PowerShellUniversal.Component.ECharts/Components/seriesIds.js";
import { stylePareto, PARETO_ID } from "../../modules/PowerShellUniversal.Component.ECharts/Components/pareto.js";
import { themeObject } from "../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js";
import { existsSync } from "node:fs";

const row = (minute, team, load) => ({ time: `2026-12-01T10:${String(minute).padStart(2, "0")}:00`, team, load });
const initial = [row(0, "OPS", 10), row(0, "DEV", 20)];

// the state after a sequence of props as PSU merges them: each Set-UDElement changes one key
function afterProps(...steps) {
    let props = {};
    let state = NO_LIVE_DATA;
    for (const step of steps) {
        props = { ...props, ...step };
        state = nextLiveData(state, props.data, props.append);
    }
    return state;
}

test("append: the batch's rows after the rows shown, in the order they arrive", () => {
    const state = afterProps({ data: initial }, { append: { id: "a", rows: [row(1, "OPS", 11)] } }, { append: { id: "b", rows: [row(2, "OPS", 12), row(2, "DEV", 22)] } });
    assert.deepEqual(state.rows, [...initial, row(1, "OPS", 11), row(2, "OPS", 12), row(2, "DEV", 22)]);
    // the props' data stays as PowerShell sent it
    assert.equal(state.data, initial);
});

test("append to a chart without data (New-UDEChart -Data @() or none at all)", () => {
    assert.deepEqual(afterProps({ data: [] }, { append: { id: "a", rows: [row(1, "OPS", 1)] } }).rows, [row(1, "OPS", 1)]);
    assert.deepEqual(afterProps({ append: { id: "a", rows: [row(1, "OPS", 1)] } }).rows, [row(1, "OPS", 1)]);
});

test("maxRows keeps the newest rows, the initial ones included", () => {
    const state = afterProps({ data: initial }, { append: { id: "a", rows: [row(1, "OPS", 11), row(1, "DEV", 21)], maxRows: 3 } });
    assert.deepEqual(state.rows, [row(0, "DEV", 20), row(1, "OPS", 11), row(1, "DEV", 21)]);
    // a batch larger than maxRows: only its newest rows
    assert.deepEqual(afterProps({ data: [] }, { append: { id: "a", rows: [row(1, "A", 1), row(2, "A", 2), row(3, "A", 3)], maxRows: 2 } }).rows, [row(2, "A", 2), row(3, "A", 3)]);
});

test("a render with the same batch does not apply it twice; the state object stays the same", () => {
    const append = { id: "a", rows: [row(1, "OPS", 11)] };
    const once = nextLiveData(nextLiveData(NO_LIVE_DATA, initial, undefined), initial, append);
    assert.equal(nextLiveData(once, initial, append), once);
    // PSU sends the props as a new object on every Set-UDElement: the id, not the object, counts
    assert.equal(nextLiveData(once, initial, { ...append, rows: [...append.rows] }), once);
    assert.equal(once.rows.length, 3);
});

test("a replace resets the rows; the last batch, still in the props next to it, does not come back", () => {
    const replaced = [row(5, "OPS", 50)];
    // PSU merges shallowly: after the replace the props hold the new data and the old append
    const state = afterProps({ data: initial }, { append: { id: "a", rows: [row(1, "OPS", 11)] } }, { data: replaced });
    assert.deepEqual(state.rows, replaced);
    // the next batch goes after the replaced rows
    const later = nextLiveData(state, replaced, { id: "b", rows: [row(6, "OPS", 60)] });
    assert.deepEqual(later.rows, [row(5, "OPS", 50), row(6, "OPS", 60)]);
});

test("an append and the replace after it in one render: the replace's append: null drops the older batch", () => {
    const replaced = [row(5, "OPS", 50)];
    // the batch was not drawn yet when the replace (Set-UDEChartData without -Append) arrived
    const appendThenReplace = { ...{ append: { id: "a", rows: [row(4, "OPS", 40)] } }, ...{ data: replaced, append: null } };
    const state = afterProps({ data: initial }, appendThenReplace);
    assert.deepEqual(state.rows, replaced);
    // a replace and an append after it in one render: the newer batch took the place of the null
    // and goes after the rows
    const later = afterProps({ data: initial }, { data: replaced, append: { id: "b", rows: [row(6, "OPS", 60)] } });
    assert.deepEqual(later.rows, [row(5, "OPS", 50), row(6, "OPS", 60)]);
});

test("a chart that is never appended to gets its data as it is", () => {
    const state = afterProps({ data: initial });
    assert.equal(state.rows, initial);
    assert.equal(afterProps({ data: null }).rows, null);
    assert.equal(nextLiveData(NO_LIVE_DATA, undefined, undefined), NO_LIVE_DATA);
});

test("-GroupBy on the merged rows: the appended rows land in their group's series", () => {
    const state = afterProps({ data: initial }, { append: { id: "a", rows: [row(1, "OPS", 11), row(1, "DEV", 21)] } }, { append: { id: "b", rows: [row(2, "OPS", 12)] } });
    const option = buildOption({ chartType: "line", data: state.rows, x: "Time", y: ["Load"], groupBy: "Team" }, { locale: "en-US" });
    const series = Object.fromEntries(option.series.map((s) => [s.name, s.data.map((d) => d.value[1])]));
    assert.deepEqual(series, { DEV: [20, 21], OPS: [10, 11, 12] });
});

test("PSU's remount: the new chart mounted with the same data continues with the rows", () => {
    const replaced = [row(5, "OPS", 50)];
    // a replace, then a batch; PSU then mounts the chart again with the props of New-UDEChart
    const state = afterProps({ data: initial }, { data: replaced }, { append: { id: "a", rows: [row(6, "OPS", 60)] } });
    handOverLiveData("cpu", initial, state);
    const taken = takeLiveData("cpu", initial);
    assert.deepEqual(taken.rows, [row(5, "OPS", 50), row(6, "OPS", 60)]);
    // the mount's data counts as seen: rendering with it keeps the rows
    assert.equal(nextLiveData(taken, initial, undefined), taken);
    // a later replace still replaces, a later batch still goes after the rows
    assert.deepEqual(nextLiveData(taken, [row(9, "OPS", 90)], undefined).rows, [row(9, "OPS", 90)]);
    assert.equal(nextLiveData(taken, initial, { id: "b", rows: [row(7, "OPS", 70)] }).rows.length, 3);
    // taken once
    assert.equal(takeLiveData("cpu", initial), null);
});

test("hand-over: a chart built anew with other data, a later mount or another id starts from its own props", async () => {
    const state = afterProps({ data: initial }, { append: { id: "a", rows: [row(1, "OPS", 11)] } });
    // New-UDDynamic ran again and New-UDEChart brought new data
    handOverLiveData("cpu", initial, state);
    assert.equal(takeLiveData("cpu", [row(0, "OPS", 10)]), null);
    // the page was left: nobody takes the rows in the same task
    handOverLiveData("cpu", initial, state);
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal(takeLiveData("cpu", initial), null);
    handOverLiveData("cpu", initial, state);
    assert.equal(takeLiveData("other", initial), null);
    takeLiveData("cpu", initial);
});

test("hand-over: the view and the rows of the same chart do not overwrite each other", () => {
    const chart = { isDisposed: () => false, getModel: () => ({ getComponent: () => undefined }), getOption: () => ({ dataZoom: [{ start: 40, end: 60 }] }) };
    handOverView("both", chart);
    handOverLiveData("both", initial, afterProps({ data: initial }));
    assert.deepEqual(takeLiveData("both", initial).rows, initial);
    assert.deepEqual(takeHandedOverView("both").zoom, [{ dataZoomIndex: 0, start: 40, end: 60 }]);
});

test("hand-over with props as PSU sends them: a rebuild brings a fresh object, a remount the same one", () => {
    const state = afterProps({ data: initial }, { append: { id: "a", rows: [row(1, "OPS", 11)] } });
    // New-UDDynamic ran New-UDEChart -Data @() again: an equal but fresh array
    const empty = [];
    handOverLiveData("cpu", empty, afterProps({ data: empty }, { append: { id: "a", rows: [row(1, "OPS", 11)] } }));
    assert.equal(takeLiveData("cpu", []), null);
    // PSU's remount passes the props object it mounted with, so the same array
    handOverLiveData("cpu", initial, state);
    assert.equal(takeLiveData("cpu", initial).rows.length, 3);
    // without data a remount and a rebuild cannot be told apart: nothing is handed over
    for (const none of [null, undefined]) {
        handOverLiveData("cpu", none, afterProps({ data: none }, { append: { id: "a", rows: [row(1, "OPS", 11)] } }));
        assert.equal(takeLiveData("cpu", none), null);
    }
});

// #385: an update keeps the series it can, so a live line is not drawn in again with every update
const ids = (o) => withSeriesIds(o).series.map((s) => s.id);
const minute = (n, off = 0, teams = ["OPS", "DEV", "QA"]) => Array.from({ length: n }, (_, i) => ({ ...row(i + off, teams[i % teams.length], ((i + off) * 37) % 90 + 5), week: `W${(i + off) % 6}` }));

test("series ids: the same for the same series on new rows, new when its place, name or keys change", () => {
    const line = { chartType: "line", x: "time", y: ["load"] };
    const first = ids(buildOption({ ...line, data: minute(6) }, {}));
    assert.deepEqual(ids(buildOption({ ...line, data: minute(6, 1) }, {})), first);
    // a key the series loses (the area) would stay on a kept series: it is built anew
    assert.notDeepEqual(ids(buildOption({ ...line, chartType: "area", data: minute(6) }, {})), first);
    // -GroupBy (groups DEV, OPS, QA in that order): a group that goes draws the later ones anew, those
    // before it keep theirs
    const grouped = { ...line, groupBy: "team" };
    const all = ids(buildOption({ ...grouped, data: minute(9) }, {}));
    assert.equal(new Set(all).size, 3);
    assert.deepEqual(ids(buildOption({ ...grouped, data: minute(9, 0, ["DEV", "QA"]) }, {})).map((id) => all.includes(id)), [true, false]);
    assert.deepEqual(ids(buildOption({ ...grouped, data: minute(9, 0, ["DEV", "OPS"]) }, {})), all.slice(0, 2));
    // ids of their own start the id, with the place after them: the trend helper's, one from -Options
    const trend = withSeriesIds(buildOption({ ...line, data: minute(6), trend: "linear" }, {})).series;
    assert.ok(trend[1].id.startsWith("__trend") && trend[1].id.includes("-1-"));
    const own = withSeriesIds(buildOption({ ...line, data: minute(6), options: { series: [{ id: "mine" }] } }, {})).series;
    assert.ok(own[0].id.startsWith("mine-0-"));
});

// against the real ECharts of the module (server-side rendering, no DOM), set as EChart.jsx sets an update
const echartsUrl = new URL("../../modules/PowerShellUniversal.Component.ECharts/node_modules/echarts/index.js", import.meta.url);
const needsEcharts = { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" };
// an option as EChart.jsx sets it (viewState.js setOptionForWidth), without width rules
const draw = (chart, option) => setOptionForWidth(chart, option, { width: 600 });
// every chart goes after its test, also after a failed assertion (its animation would keep node running)
const charts = [];
const chartOf = (echarts) => charts[charts.push(echarts.init(null, null, { renderer: "svg", ssr: true, width: 600, height: 400 })) - 1];
afterEach(() => charts.splice(0).forEach((c) => c.dispose()));

test("ECharts: a live line keeps its series and its view over updates, so it is not drawn in again", needsEcharts, async () => {
    const echarts = await import(echartsUrl);
    const chart = chartOf(echarts);
    const props = { chartType: "line", x: "time", y: ["load"] };
    draw(chart, buildOption({ ...props, data: minute(20) }, {}));
    const model = chart.getModel().getSeriesByIndex(0);
    const view = chart.getViewOfSeriesModel(model);
    for (let i = 1; i <= 3; i++) {
        draw(chart, buildOption({ ...props, data: minute(20, i) }, {}));
        // assert.ok: a failed assert.equal would print the whole ECharts model
        assert.ok(chart.getModel().getSeriesByIndex(0) === model, `update ${i}: the series was created anew`);
        assert.ok(chart.getViewOfSeriesModel(model) === view, `update ${i}: the series was drawn anew`);
    }
});

test("ECharts: an updated chart is the chart built fresh from the new rows, series indices included", needsEcharts, async () => {
    const echarts = await import(echartsUrl);
    const line = { chartType: "line", x: "time", y: ["load"] };
    const grouped = { ...line, groupBy: "team" };
    const marked = { chartType: "line", x: "week", y: ["load"], groupBy: "team", markArea: [{ from: "W1", to: "W2" }] };
    const cases = [
        ["-GroupBy, a group goes", [grouped, ["OPS", "DEV", "QA"]], [grouped, ["OPS", "QA"]]],
        ["-GroupBy, groups come", [grouped, ["OPS", "QA"]], [grouped, ["OPS", "DEV", "QA", "SEC"]]],
        ["-Facet", [{ ...line, facet: "team" }], [{ ...line, facet: "team" }]],
        ["the trend line", [{ ...line, trend: "linear" }], [{ ...line, trend: "linear" }]],
        ["the trend line removed", [{ ...line, trend: "linear" }], [line]],
        ["a stacked area with a mark line, then a plain line", [{ chartType: "area", x: "time", y: ["load"], groupBy: "team", stacked: true, markLine: ["average"] }], [{ ...line, groupBy: "team" }]],
        ["value labels, then none", [{ ...line, dataLabels: true }], [line]],
        ["pareto", [{ chartType: "pareto", x: "team", y: ["load"] }], [{ chartType: "pareto", x: "team", y: ["load"] }]],
        // the helper that carries -MarkArea has an id of its own: it must not keep its old place either
        ["-MarkArea with -GroupBy, a group goes", [marked, ["OPS", "DEV", "QA"]], [marked, ["OPS", "QA"]]],
        ["-MarkArea with -GroupBy, a group comes", [marked, ["OPS", "QA"]], [marked, ["OPS", "DEV", "QA"]]],
        // series ids from -Options become the start of the id, so they keep their place too
        ["-Options series ids, groups go", [{ ...grouped, options: { series: [{ id: "first" }, { id: "second" }] } }, ["OPS", "DEV", "QA"]], [{ ...grouped, options: { series: [{ id: "first" }, { id: "second" }] } }, ["OPS"]]],
        ["-Options entries past the built series, groups go", [{ ...grouped, options: { series: [{}, { id: "second" }] } }, ["OPS", "DEV"]], [{ ...grouped, options: { series: [{}, { id: "second" }] } }, ["OPS"]]],
        ["an -Options id, value labels then none", [{ ...line, dataLabels: true, options: { series: [{ id: "mine" }] } }], [{ ...line, options: { series: [{ id: "mine" }] } }]],
        ["pareto with -GroupBy, groups come", [{ chartType: "pareto", x: "week", y: ["load"], groupBy: "team" }, ["OPS", "QA"]], [{ chartType: "pareto", x: "week", y: ["load"], groupBy: "team" }, ["OPS", "DEV", "QA"]]]
    ];
    // the series as ECharts holds them, without the empty label and emphasis ECharts fills in itself on
    // a mark line or area and its items when it builds them
    const markItem = (item) => (Array.isArray(item) ? item.map(markItem) : { ...item, label: undefined, emphasis: undefined });
    const held = (chart) => JSON.stringify(chart.getOption().series.map((s) => {
        if (!s) return s;
        const marks = Object.fromEntries(["markLine", "markArea", "markPoint"].filter((k) => s[k] && Array.isArray(s[k].data)).map((k) => [k, { ...s[k], emphasis: undefined, data: s[k].data.map(markItem) }]));
        return { ...s, ...marks };
    }));
    for (const [name, [a, teamsA], [b, teamsB]] of cases) {
        const next = buildOption({ ...b, data: minute(12, 3, teamsB) }, {});
        const updated = chartOf(echarts);
        draw(updated, buildOption({ ...a, data: minute(12, 0, teamsA) }, {}));
        draw(updated, next);
        const fresh = chartOf(echarts);
        draw(fresh, next);
        assert.equal(held(updated), held(fresh), name);
        // no holes, and ECharts' series in the built order (toolbox, visualMap and tooltip use the index)
        assert.ok(updated.getOption().series.every(Boolean), `${name}: a hole in the series`);
        // (a series without a name gets one from ECharts; an -Options entry without a type is drawn by none)
        const built = next.series.filter((s) => s.type !== undefined);
        const nameOf = (i, own) => (built[i] && built[i].name !== undefined ? own : "");
        assert.deepEqual(updated.getModel().getSeries().map((s) => `${s.componentIndex} ${s.subType} ${nameOf(s.componentIndex, s.name)}`), built.map((s, i) => `${i} ${s.type} ${nameOf(i, s.name)}`), name);
    }
});

test("ECharts: the toolbox's line and bar switch is undone by the next update", needsEcharts, async () => {
    const echarts = await import(echartsUrl);
    const chart = chartOf(echarts);
    const props = { chartType: "line", x: "time", y: ["load"], groupBy: "team" };
    draw(chart, buildOption({ ...props, data: minute(9) }, {}));
    // what the switch sets (ECharts' toolbox/feature/MagicType.js): another type on each series, by its id
    chart.setOption({ series: chart.getModel().getSeries().map((s) => ({ id: s.id, type: "bar" })) });
    assert.ok(chart.getOption().series.every((s) => s.type === "bar"));
    draw(chart, buildOption({ ...props, data: minute(9, 1) }, {}));
    assert.ok(chart.getOption().series.every((s) => s.type === "line"));
});

test("ECharts: the toolbox's stack switch is undone by the next update, as the tooltip expects", needsEcharts, async () => {
    const echarts = await import(echartsUrl);
    const chart = chartOf(echarts);
    const props = { chartType: "line", x: "time", y: ["load"], groupBy: "team" };
    draw(chart, buildOption({ ...props, data: minute(9) }, {}));
    // what the switch sets (ECharts' toolbox/feature/MagicType.js): a stack on each series, by its id
    chart.setOption({ series: chart.getModel().getSeries().map((s) => ({ id: s.id, stack: "__ec_magicType_stack__" })) });
    assert.ok(chart.getOption().series.every((s) => s.stack));
    draw(chart, buildOption({ ...props, data: minute(9, 1) }, {}));
    assert.ok(chart.getOption().series.every((s) => !s.stack));
});

// #404 and #405: a chart that starts with -Data @() and then gets rows
test("ECharts: a chart started without rows keeps no \"No data\" text and a view the theme switch can read", needsEcharts, async () => {
    const echarts = await import(echartsUrl);
    const chart = chartOf(echarts);
    const props = { chartType: "line", x: "time", y: ["load"] };
    draw(chart, buildOption({ ...props, data: [] }, {}));
    assert.equal(chart.getOption().graphic[0].elements.length, 1);
    draw(chart, buildOption({ ...props, data: minute(9) }, {}));
    // the empty option's "No data" goes with the first rows (#405)
    assert.ok(!(chart.getOption().graphic || []).some((g) => g && (g.elements || []).length), "the No data text stays");
    // the toolbox's own dataZoom came before the slider: getOption shows it as null (#404)
    assert.ok(chart.getOption().dataZoom.includes(null));
    const view = readView(chart);
    assert.deepEqual(view.zoom.map((z) => z.dataZoomIndex), [0, 2]);
});

test("ECharts: the pareto note and a graphic from -Options stay over updates", needsEcharts, async () => {
    const echarts = await import(echartsUrl);
    const chart = chartOf(echarts);
    const own = { graphic: { type: "text", id: "mine", left: 0, top: 0, style: { text: "app" } } };
    const props = { chartType: "line", x: "time", y: ["load"], options: own };
    draw(chart, buildOption({ ...props, data: minute(9) }, {}));
    draw(chart, buildOption({ ...props, data: minute(9, 1) }, {}));
    const texts = (chart.getOption().graphic || []).flatMap((g) => (g ? g.elements : [])).map((e) => e.style && e.style.text);
    assert.deepEqual(texts, ["app"]);
    const pareto = { chartType: "pareto", x: "team", y: ["load"] };
    const negative = (off) => [...minute(6, off), { ...row(9, "NEG", -5) }];
    draw(chart, buildOption({ ...pareto, data: negative(0) }, {}));
    draw(chart, buildOption({ ...pareto, data: negative(1) }, {}));
    const notes = (chart.getOption().graphic || []).flatMap((g) => (g ? g.elements : [])).map((e) => e.id);
    assert.ok(notes.includes("__paretoNote"), JSON.stringify(notes));
});

test("the pareto line is found by the start of its id, which seriesIds.js extends", () => {
    const props = { chartType: "pareto", x: "team", y: ["load"], groupBy: "week", data: minute(12) };
    const built = buildOption(props, { locale: "en-US" });
    const drawn = withSeriesIds(built);
    const id = drawn.series.find((s) => String(s.id).startsWith(PARETO_ID)).id;
    assert.notEqual(id, PARETO_ID);
    // the tooltip leaves the line out of the bars, by the id the chart reports (seriesId)
    const items = (lineId) => [{ dataIndex: 0, seriesId: drawn.series[0].id, seriesName: drawn.series[0].name, value: 4, marker: "" }, { dataIndex: 0, seriesId: lineId, seriesName: "Cumulative share", value: 40, marker: "" }];
    assert.equal(built.tooltip.formatter(items(id)), built.tooltip.formatter(items(PARETO_ID)));
    // stylePareto finds the line by the same id and gives it the theme's text colour
    const light = themeObject("light", undefined, undefined, {});
    const styled = stylePareto(drawn, light, {}).series.find((s) => s.id === id);
    assert.equal(styled.lineStyle.color, light.textStyle.color);
});

test("ECharts: value labels the tiny width hides stay hidden on hover after an update", needsEcharts, async () => {
    const echarts = await import(echartsUrl);
    const props = { chartType: "line", x: "time", y: ["load"], groupBy: "team", dataLabels: true, narrowWidth: 600, tinyWidth: 300 };
    const drawAt = (chart, width, off) => {
        const base = buildOption({ ...props, data: minute(12, off) }, {});
        const rules = responsive(base, props, {});
        chart.resize({ width });
        setOptionForWidth(chart, optionForWidth(base, rules, width), { width, rules });
    };
    const updated = chartOf(echarts);
    drawAt(updated, 500, 0);
    drawAt(updated, 200, 1);
    const fresh = chartOf(echarts);
    drawAt(fresh, 200, 1);
    const hover = (chart) => chart.getOption().series.map((s) => s.emphasis && s.emphasis.label && s.emphasis.label.show);
    assert.deepEqual(hover(updated), hover(fresh));
});
