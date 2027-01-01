// What Get-UDElement answers for a chart (modules/PowerShellUniversal.Component.ECharts/Components/elementAnswer.js).
// Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { answerFor, forgetOnRestore } from "../../modules/PowerShellUniversal.Component.ECharts/Components/elementAnswer.js";

// PSU's hub: one subscriber per id, asked in the same call
function hub() {
    const topics = new Map();
    return {
        subscribe: (id, fn) => (topics.set(id, fn), id),
        unsubscribe: (id) => topics.delete(id),
        ask(id) {
            let answer = "nobody";
            topics.get(id)?.(id, { type: "requestState", callback: (value) => { answer = value; } });
            return answer;
        },
    };
}
const empty = { id: "c", selected: undefined, range: undefined, zoom: undefined };

test("Get-UDElement gets the id and the last click, range and zoom, nothing else", () => {
    const psu = hub();
    const state = {};
    const end = answerFor(psu, "c", state);
    assert.deepEqual(psu.ask("c"), empty);
    state.current = { zoom: { start: 20, end: 80 }, selected: { name: "Wed" }, data: ["every row"] };
    assert.deepEqual(psu.ask("c"), { ...empty, zoom: { start: 20, end: 80 }, selected: { name: "Wed" } });
    end();
    assert.equal(psu.ask("c"), "nobody", "a chart that is gone answers no more");
});

test("the chart PSU mounts in place of another one goes on with its answer, a later one starts fresh", async () => {
    const psu = hub();
    const zoom = { start: 20, end: 80 };
    const first = {};
    const end = answerFor(psu, "c", first);
    first.current = { zoom };
    end();
    const second = {};
    const endSecond = answerFor(psu, "c", second);
    assert.deepEqual(psu.ask("c").zoom, zoom);
    endSecond();
    await new Promise((resolve) => setTimeout(resolve, 5));
    answerFor(psu, "c", {});
    assert.deepEqual(psu.ask("c"), empty);
});

const echartsUrl = new URL("../../modules/PowerShellUniversal.Component.ECharts/node_modules/echarts/dist/echarts.esm.min.mjs", import.meta.url);
test("the lines a parallel chart left out are shown again after a remount, so the range goes", () => {
    const psu = hub();
    for (const [range, kept] of [[{ filtered: true, count: 2 }, undefined], [{ from: "a", to: "b" }, { from: "a", to: "b" }], [null, null]]) {
        const first = {};
        const end = answerFor(psu, "p", first);
        first.current = { range, selected: { name: "x" } };
        end();
        const endSecond = answerFor(psu, "p", {});
        assert.deepEqual(psu.ask("p").range, kept);
        assert.deepEqual(psu.ask("p").selected, { name: "x" });
        endSecond();
    }
});

test("Restore in the toolbox empties range and zoom, and keeps the last click", { skip: !existsSync(echartsUrl) && "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    const chart = echarts.init(null, undefined, { renderer: "svg", ssr: true, width: 400, height: 300 });
    chart.setOption({ xAxis: { type: "category", data: ["a", "b"] }, yAxis: {}, toolbox: { feature: { restore: {} } }, series: [{ type: "bar", data: [1, 2] }] });
    let state = { selected: { name: "a" }, range: { from: "a" }, zoom: { start: 20 } };
    const stop = forgetOnRestore(chart, (part) => { state = { ...state, ...part }; });
    chart.dispatchAction({ type: "restore" });
    assert.deepEqual(state, { selected: { name: "a" }, range: null, zoom: null });
    state.zoom = { start: 30 };
    stop();
    chart.dispatchAction({ type: "restore" });
    assert.deepEqual(state.zoom, { start: 30 });
    chart.dispose();
});
