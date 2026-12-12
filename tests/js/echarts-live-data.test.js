// Tests for the rows of Set-UDEChartData -Append and -MaxRows and their hand-over over PSU's remount
// (modules/PowerShellUniversal.Component.ECharts/Components/liveData.js). Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { NO_LIVE_DATA, nextLiveData, handOverLiveData, takeLiveData } from "../../modules/PowerShellUniversal.Component.ECharts/Components/liveData.js";
import { handOverView, takeHandedOverView } from "../../modules/PowerShellUniversal.Component.ECharts/Components/viewState.js";
import { buildOption } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";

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
