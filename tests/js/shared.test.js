// Tests for shared/js: column matching and the answer to Get-UDElement. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { camelCase, resolveColumn, columnsOf } from "../../shared/js/columns.js";

test("camelCase follows Newtonsoft's rules", () => {
    assert.equal(camelCase("Team"), "team");
    assert.equal(camelCase("ID"), "id");
    assert.equal(camelCase("XAxis"), "xAxis");
    assert.equal(camelCase("URLValue"), "urlValue");
    assert.equal(camelCase("leadTime"), "leadTime");
});

test("resolveColumn matches what PSU sent, whatever the user typed", () => {
    const keys = ["team", "leadTime", "id"];
    assert.equal(resolveColumn("Team", keys), "team");
    assert.equal(resolveColumn("LeadTime", keys), "leadTime");
    assert.equal(resolveColumn("ID", keys), "id");
    assert.equal(resolveColumn("missing", keys), undefined);
    assert.equal(resolveColumn("", keys), undefined);
});

test("columnsOf keeps first-seen order across rows", () => {
    assert.deepEqual(columnsOf([{ a: 1 }, { b: 2, a: 3 }, null]), ["a", "b"]);
});

test("pickColumns: only the named columns, case-insensitive; whole row without a list", async () => {
    const { pickColumns } = await import("../../shared/js/columns.js");
    const row = { name: "vm-01", cpu: 4, ramGB: 16, secretNote: "x" };
    assert.deepEqual(pickColumns(row, ["Name", "RAMgb", "missing"]), { name: "vm-01", ramGB: 16 });
    assert.equal(pickColumns(row, undefined), row);
    assert.equal(pickColumns(undefined, ["Name"]), undefined);
});

// Get-UDElement (#158, #159): PSU's hub takes the state only from a synchronous callback on the
// "requestState" message; it returns "null" when nobody answered in the same call
function fakePubsub() {
    const subs = new Map();
    let next = 0;
    return {
        subscribe(topic, fn) {
            const token = `uid_${++next}`;
            subs.set(token, { topic, fn });
            return token;
        },
        unsubscribe(token) {
            subs.delete(token);
        },
        publish(topic, data) {
            for (const { topic: t, fn } of [...subs.values()]) if (t === topic) fn(topic, data);
        },
        get count() {
            return subs.size;
        }
    };
}
function requestState(pubsub, id) {
    let state = "null";
    pubsub.publish(id, { type: "requestState", requestId: "r1", callback: (s) => { state = s; } });
    return JSON.stringify(state);
}

test("answerStateRequests answers Get-UDElement in the same call with the current state", async () => {
    const { answerStateRequests } = await import("../../shared/js/elementState.js");
    const pubsub = fakePubsub();
    let zoom;
    answerStateRequests(pubsub, "chart", () => ({ id: "chart", zoom }));
    assert.equal(requestState(pubsub, "chart"), '{"id":"chart"}');
    zoom = { start: 10, end: 60 };
    assert.equal(requestState(pubsub, "chart"), '{"id":"chart","zoom":{"start":10,"end":60}}');
    // another element's request is not answered
    assert.equal(requestState(pubsub, "other"), '"null"');
});

test("answerStateRequests ignores other messages; its result ends the subscription; no id or pubsub does nothing", async () => {
    const { answerStateRequests } = await import("../../shared/js/elementState.js");
    const pubsub = fakePubsub();
    let reads = 0;
    const stop = answerStateRequests(pubsub, "chart", () => { reads += 1; return {}; });
    pubsub.publish("chart", { type: "setState", state: {} });
    pubsub.publish("chart", { type: "requestState", requestId: "r1" });
    pubsub.publish("chart", undefined);
    assert.equal(reads, 0);
    assert.equal(pubsub.count, 1);
    stop();
    assert.equal(pubsub.count, 0);
    assert.equal(requestState(pubsub, "chart"), '"null"');
    for (const [p, id] of [[pubsub, ""], [pubsub, undefined], [undefined, "chart"], [{}, "chart"]]) {
        const none = answerStateRequests(p, id, () => ({}));
        assert.equal(typeof none, "function");
        none();
    }
    assert.equal(pubsub.count, 0);
});

test("chartTokenValues: one string of every --psu-chart-* value, changed by any token (#257)", async () => {
    const { chartTokenValues, CHART_TOKENS, FONT_SIZE_TOKEN, SIZE_TOKENS, STYLE_TOKENS, SERIES_TOKENS } = await import("../../shared/js/chartTokens.js");
    const css = { "--psu-chart-text": "#111" };
    const before = chartTokenValues((n) => css[n] || "");
    css["--psu-chart-12"] = "#e53935";
    assert.notEqual(chartTokenValues((n) => css[n] || ""), before);
    // every token the ECharts theme reads is in the list
    const { readCssTokens } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js");
    const read = [];
    readCssTokens((n) => { read.push(n); return ""; });
    const listed = new Set([...Object.values(CHART_TOKENS), FONT_SIZE_TOKEN, ...Object.values(SIZE_TOKENS), ...Object.values(STYLE_TOKENS).flatMap((group) => Object.values(group)), ...SERIES_TOKENS]);
    assert.deepEqual(read.filter((n) => n.startsWith("--psu-chart")).filter((n) => !listed.has(n)), []);
});

test("themeMayChange: style elements and stylesheet links count, other DOM changes do not (#257)", async () => {
    const { themeMayChange } = await import("../../shared/js/themeMutations.js");
    // nodes as the MutationObserver records hold them
    const el = (nodeName, extra = {}) => ({ nodeName, nodeType: 1, querySelector: () => null, ...extra });
    const style = el("STYLE");
    const sheet = el("LINK", { rel: "stylesheet" });
    const wrapper = el("DIV", { firstElementChild: style, querySelector: (q) => (q.startsWith("style") ? style : null) });
    const added = (...nodes) => ({ type: "childList", target: el("DIV"), addedNodes: nodes, removedNodes: [] });
    const removed = (...nodes) => ({ type: "childList", target: el("DIV"), addedNodes: [], removedNodes: nodes });
    assert.equal(themeMayChange([{ type: "attributes", target: el("HTML") }]), true);
    assert.equal(themeMayChange([added(style)]), true);
    assert.equal(themeMayChange([added(sheet)]), true);
    assert.equal(themeMayChange([removed(wrapper)]), true, "a wrapper with a style inside (New-UDHtml)");
    assert.equal(themeMayChange([{ type: "childList", target: style, addedNodes: [{ nodeName: "#text", nodeType: 3 }], removedNodes: [] }]), true, "a style's text replaced");
    assert.equal(themeMayChange([{ type: "characterData", target: { nodeName: "#text", parentNode: style } }]), true, "a style's text edited");
    // a tooltip's text, an icon link, a menu: no theme change
    assert.equal(themeMayChange([{ type: "characterData", target: { nodeName: "#text", parentNode: el("DIV") } }]), false);
    assert.equal(themeMayChange([added(el("LINK", { rel: "icon" }))]), false);
    assert.equal(themeMayChange([added(el("DIV"), { nodeName: "#text", nodeType: 3 })]), false);
});

test("createThemeWatch: one watch while mounted, current values on every mount (#257)", async () => {
    const { createThemeWatch } = await import("../../shared/js/themeWatch.js");
    let page = { mode: "light" };
    let onChange = null;
    let starts = 0;
    let stops = 0;
    const watch = createThemeWatch({
        read: () => ({ ...page }),
        start: (callback) => {
            starts++;
            onChange = callback;
            return () => stops++;
        }
    });
    const component = () => {
        const got = [];
        const seen = watch.current();
        return { seen, got, listener: (t) => got.push(t.mode) };
    };
    // two charts share one watch; a change reaches both, the same values again reach none
    const a = component();
    const b = component();
    const offA = watch.subscribe(a.listener, a.seen);
    const offB = watch.subscribe(b.listener, b.seen);
    assert.equal(starts, 1);
    page = { mode: "dark" };
    onChange();
    onChange();
    assert.deepEqual([a.got, b.got], [["dark"], ["dark"]]);
    // a chart mounting while watched starts from the current theme and gets no extra call
    const c = component();
    assert.equal(c.seen.mode, "dark");
    const offC = watch.subscribe(c.listener, c.seen);
    assert.deepEqual(c.got, []);
    // the last one leaving stops the watch; a change meanwhile is not served stale
    offA();
    offB();
    offC();
    assert.equal(stops, 1);
    page = { mode: "light" };
    const d = component();
    assert.equal(d.seen.mode, "light");
    // StrictMode: mount, unmount, mount again restarts cleanly
    watch.subscribe(d.listener, d.seen)();
    const offD = watch.subscribe(d.listener, d.seen);
    assert.deepEqual([starts, stops], [3, 2]);
    // a change between a component's render and its subscription reaches it
    const e = component();
    page = { mode: "dark" };
    offD();
    watch.subscribe(e.listener, e.seen);
    assert.deepEqual(e.got, ["dark"]);
});
