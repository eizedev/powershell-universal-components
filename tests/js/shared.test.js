// Tests for shared/js: column matching, the answer to Get-UDElement and the CSV and XLSX export. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { strFromU8, unzipSync } from "fflate";
import { camelCase, resolveColumn, columnsOf } from "../../shared/js/columns.js";
import { toCsv, csvSeparator, exportColumns, toXlsxBytes, excelDate } from "../../shared/js/exporter.js";
import { formatter } from "../../shared/js/formatters.js";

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

test("createThemeWatch: onCheck hears every change of the page, also one that leaves the theme, and before the theme's listeners", async () => {
    const { createThemeWatch } = await import("../../shared/js/themeWatch.js");
    const got = [];
    let mode = "light";
    let onChange = null;
    const watch = createThemeWatch({ read: () => ({ mode }), start: (callback) => { onChange = callback; return () => {}; } });
    watch.subscribe((t) => got.push(t.mode), watch.current());
    const stop = watch.onCheck(() => got.push("check"));
    onChange();
    mode = "dark";
    onChange();
    assert.deepEqual(got, ["check", "check", "dark"]);
    stop();
    onChange();
    assert.equal(got.length, 3);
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

test("CSV: locale separator, quoting, formula injection, BOM", () => {
    assert.equal(csvSeparator("de-DE"), ";");
    assert.equal(csvSeparator("en-US"), ",");
    const rows = [{ name: 'Say "hi"; ok', value: 1234.5, note: "=SUM(A1)" }];
    const csv = toCsv(rows, null, "de-DE");
    assert.ok(csv.startsWith("﻿"));
    const line = csv.split("\r\n")[1];
    assert.equal(line, '"Say ""hi""; ok";1234,5;\'=SUM(A1)');
});

test("export columns: definition order, titles, unknown fields dropped", () => {
    const rows = [{ leadTime: 3, team: "OPS" }];
    const cols = exportColumns(rows, [{ field: "Team", title: "Team name" }, "LeadTime", "Missing"]);
    assert.deepEqual(cols.map((c) => [c.key, c.title]), [["team", "Team name"], ["leadTime", "LeadTime"]]);
    assert.equal(cols[1].type, "number");
});

test("XLSX is a zip with typed cells", () => {
    const bytes = toXlsxBytes([{ day: "2026-11-05T10:00:00", amount: 12.5, team: "<OPS>" }], [{ field: "amount", type: "currency", format: "currency:USD" }, "day", "team"], "Tickets");
    assert.equal(bytes[0], 0x50); // "PK"
    assert.equal(bytes[1], 0x4b);
    assert.ok(bytes.length > 500);
});

const sheetFiles = (...args) => Object.fromEntries(Object.entries(unzipSync(toXlsxBytes(...args))).map(([name, bytes]) => [name, strFromU8(bytes)]));

test("toXlsxBytes: a column of type boolean writes TRUE or FALSE for true, false and numbers, and keeps other texts", () => {
    const cells = (values, definition) => [...sheetFiles(values.map((v) => ({ done: v })), definition)["xl/worksheets/sheet1.xml"].matchAll(/<c r="A(?!1")\d+"[^>]*>.*?<\/c>/g)].map(([c]) => (/t="b"/.test(c) ? /<v>1/.test(c) : c.replace(/<[^>]+>/g, "")));
    const named = [{ field: "done", type: "boolean" }];
    assert.deepEqual(cells(["False", "true", " FALSE ", "0", "1", 0, 1, false, true, "open"], named), [false, true, false, false, true, false, true, false, true, "open"]);
    // without a type only real booleans are some
    assert.deepEqual(cells([true, false, "False", 0]), [true, false, "False", "0"]);
});

test("a workbook without a column has no empty list of column widths, which its format forbids", () => {
    assert.doesNotMatch(sheetFiles([], null)["xl/worksheets/sheet1.xml"], /<cols>/);
    assert.match(sheetFiles([{ a: 1 }], null)["xl/worksheets/sheet1.xml"], /<cols><col /);
});

test("XLSX: text from the data stays text, whatever it holds", () => {
    const hostile = '</t><f>1+1</f>&"';
    const files = sheetFiles([{ [hostile]: hostile, n: Infinity }], [hostile, { field: "n", type: "number" }, { field: "m", title: hostile }], hostile);
    const sheet = files["xl/worksheets/sheet1.xml"];
    assert.doesNotMatch(sheet, /<f>/);
    assert.equal(sheet.split("&lt;/t&gt;&lt;f&gt;1+1&lt;/f&gt;&amp;&quot;").length, 3, "a title and a cell");
    assert.doesNotMatch(sheet, /<v>Infinity/);
    assert.match(files["xl/workbook.xml"], /<sheet name="&lt; t&gt;&lt;f&gt;1\+1&lt; f&gt;&amp;&quot;"/);
});

test("XLSX: characters XML refuses are left out, and a text ends at Excel's limit", () => {
    const cell = (text) => /<row r="2">.*?<t xml:space="preserve">([^<]*)</s.exec(sheetFiles([{ t: text }], ["t"])["xl/worksheets/sheet1.xml"])[1];
    assert.equal(cell("a\u0000\u0007\u001f\ufffe\uffff\ud83db\ude00c\u202e\u200fd \u{1f600}\te\nf"), "abcd \u{1f600}\te\nf");
    for (const code of [0x61c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2066, 0x2067, 0x2068, 0x2069]) assert.equal(cell(`a${String.fromCharCode(code)}b`), "ab", code.toString(16));
    assert.equal(cell("x".repeat(40_000)).length, 32_767);
    assert.equal(cell("x".repeat(32_766) + "\u{1f600}").length, 32_766, "no half of a pair at the end");
    assert.equal(cell("_x202E_ _x003d_ _x12_ a_b"), "_x005F_x202E_ _x005F_x003d_ _x12_ a_b", "no code Excel reads as a character");
});

test("XLSX: the sheet gets a name Excel takes", () => {
    const name = (given) => /<sheet name="([^"]*)"/.exec(sheetFiles([{ t: 1 }], ["t"], given)["xl/workbook.xml"])[1];
    assert.deepEqual(["\u0007", "''", "'Tickets'", "history", "a/b:c", "x".repeat(40), `${"x".repeat(30)}'s`].map(name), ["Data", "Data", "Tickets", "history 1", "a b c", "x".repeat(31), "x".repeat(30)]);
    // what the file must not hold is gone before the rules look at the name
    assert.deepEqual(["Tickets'\u200e", "\u200e'Tickets", "History\u0007", "His\u200ftory", `${"x".repeat(29)}'\u{1f600}`, "///"].map(name), ["Tickets", "Tickets", "History 1", "History 1", "x".repeat(29), "Data"]);
});

test("excelDate: a date without time is that calendar day in every time zone", () => {
    // 2026-11-03 is Excel serial 46329, whatever TZ the test runs in
    assert.equal(excelDate("2026-11-03"), 46329);
    assert.equal(excelDate("not a date"), null);
});

test("excelDate: a text that is no ISO date is no date", () => {
    for (const text of ["Phase 2", "Build 5", "Server 2019", "03.11.2026", "12/29/2026", "2026-11-03T10:00 or later"]) assert.equal(excelDate(text), null, text);
    assert.equal(excelDate("2026-11-03T12:00:00.0000000"), 46329.5);
    assert.equal(excelDate("2026-11-03 12:00"), 46329.5);
});

// each data row's cells of the workbook: a number for a number or date cell, a text for a text cell
const cellsOf = (rows, definition) => [...sheetFiles(rows, definition)["xl/worksheets/sheet1.xml"].matchAll(/<row r="(\d+)">(.*?)<\/row>/g)].slice(1)
    .map(([, , row]) => [...row.matchAll(/<c [^>]*?(?:t="(\w+)")?>(?:<v>([^<]*)<\/v>|<is><t[^>]*>([^<]*)<\/t><\/is>)<\/c>/g)].map(([, , v, t]) => (t === undefined ? Number(v) : t))[0]);
const csvLines = (rows, definition) => toCsv(rows, definition, "en-US").slice(1).split("\r\n").slice(1, -1);
const column = (values) => values.map((v) => ({ v }));

test("XLSX: in a column that starts with a date, a boolean or a number, another value stays text", () => {
    assert.deepEqual(cellsOf(column(["2026-11-03", "Phase 2", "Build 5", "Server 2019"])), [46329, "Phase 2", "Build 5", "Server 2019"]);
    assert.deepEqual(cellsOf(column(["2026-11-03T12:00:00", "Phase 2", 2019])), [46329.5, "Phase 2", "2019"]);
    assert.deepEqual(cellsOf(column([true, "no", false])), [1, "no", 0]);
    assert.deepEqual(cellsOf(column([1, true])), [1, "true"]);
});

test("export: in a column of numbers, only a text that writes the number exactly becomes one", () => {
    const texts = ["  ", "0x1F", "9007199254740993", "007", "1e5", "+49", "12", "-5", "1.50"];
    assert.deepEqual(cellsOf(column([1, ...texts])), [1, "  ", "0x1F", "9007199254740993", "007", "1e5", "+49", 12, -5, 1.5]);
    assert.deepEqual(csvLines(column([1, ...texts])), ["1", "  ", "0x1F", "9007199254740993", "007", "1e5", "+49", "12", "-5", "1.5"]);
});

test("export: a type the app names reads more, but no blank, no hex and no digits a number would change", () => {
    const number = [{ field: "v", type: "number" }];
    const texts = ["007", "1e5", "0.12345678901234567", "  ", "0x1F", "9007199254740993"];
    assert.deepEqual(cellsOf(column(texts), number), [7, 100000, Number("0.12345678901234567"), "  ", "0x1F", "9007199254740993"]);
    assert.deepEqual(csvLines(column(texts), number), ["7", "100000", "0.123456789012346", "  ", "0x1F", "9007199254740993"]);
    assert.deepEqual(cellsOf(column(["03.11.2026", "2026-11-03"]), [{ field: "v", type: "date" }]), ["03.11.2026", 46329]);
});

test("CSV: a column's format reads no number and no date into another value", () => {
    const lines = (values, definition) => toCsv(column(values), [{ field: "v", ...definition }], "de-DE", formatter).slice(1).split("\r\n").slice(1, -1);
    assert.deepEqual(lines([1, "0x1F", "  ", "2026-11-03"], { format: "date" }), ["1", "0x1F", "  ", "2026-11-03"]);
    assert.deepEqual(lines(["2026-11-03", "Phase 2", "03.12.2026", 2019, "2019"], { format: "date" }), ["03.11.2026", "Phase 2", "03.12.2026", "2019", "2019"]);
    assert.deepEqual(lines(["03.12.2026", "2026-11-03"], { type: "date", format: "date" }), ["03.12.2026", "03.11.2026"]);
    // the first value makes it a column of texts: a date format takes dates, any other one numbers
    assert.deepEqual(lines(["Phase 2", "12", "-1", 7, true, "1850-05-01"], { format: "date" }), ["Phase 2", "12", "-1", "7", "true", "01.05.1850"]);
    assert.deepEqual(lines(["Phase 2", "0x1F", "  ", "007", "2026-11-03", "0.30000000000000004", ".5", "1e3", 7], { format: "number:2" }),
        ["Phase 2", "0x1F", "  ", "007", "2026-11-03", '"0,30"', '"0,50"', '"1.000,00"', '"7,00"']);
    assert.deepEqual(lines(["Phase 2", "2026-11-03", "2048"], { format: "bytes" }), ["Phase 2", "2026-11-03", "2 KB"]);
});

test("excelDate: a day the calendar does not have, true and a list are no dates", () => {
    for (const value of ["2026-02-30", "2026-13-45", "0000-00-00", "2026-02-30T10:00:00", "2026-11-03 10:00 PM", true, ["5"], {}]) assert.equal(excelDate(value), null, String(value));
});

test("XLSX: a date Excel does not have stays text", () => {
    const early = ["0001-01-01T00:00:00.0000000", "0001-01-01", "1900-02-28"];
    assert.deepEqual(cellsOf(column([...early, "1900-03-01"])), [...early, 61]);
    assert.deepEqual(["9999-12-31", 1.8e15, 8.64e15].map(excelDate), [2958465, null, null]);
    assert.deepEqual(csvLines(column(["1e400"]), [{ field: "v", type: "number" }]), ["1e400"]);
});

test("export: a very long text in a column of numbers is refused at once", () => {
    const start = performance.now();
    const text = `${"1".repeat(300_000)}x`;
    assert.deepEqual(cellsOf(column([`${"1".repeat(30_000)}x`]), [{ field: "v", type: "number" }]).length, 1);
    toCsv(column([text]), [{ field: "v", type: "number" }], "en-US");
    assert.ok(performance.now() - start < 2000, "the time grows with the length, not with its square");
});

test("a date without a time is that day in every time zone, on the page and in the workbook", () => {
    const script = `
        import { formatter } from "./shared/js/formatters.js";
        import { excelDate } from "./shared/js/exporter.js";
        const f = (name, value) => formatter(name, "en-GB")(value);
        console.log(JSON.stringify([f("date", "2026-12-29"), f("datetime", "2026-12-29"), f("datetime", "2026-12-29T10:30:00"), excelDate("2026-12-29")]));`;
    for (const TZ of ["America/New_York", "Europe/Berlin", "Pacific/Auckland"]) {
        const run = spawnSync(process.execPath, ["--input-type=module", "-e", script], { env: { ...process.env, TZ }, encoding: "utf8", cwd: new URL("../../", import.meta.url) });
        const [day, midnight, time, serial] = JSON.parse(run.stdout || "[]");
        assert.deepEqual([day, midnight, time, serial], ["29 Dec 2026", "29 Dec 2026, 00:00", "29 Dec 2026, 10:30", 46385], TZ + run.stderr);
    }
});

test("csv: empty numbers stay empty, formula triggers incl. CR are prefixed", () => {
    const csv = toCsv([{ n: "", t: "\r=1+1" }], [{ field: "n", type: "number" }, { field: "t", type: "text" }], "en-US");
    const line = csv.split("\r\n")[1];
    assert.ok(line.startsWith(","), "empty number cell, not 0");
    assert.ok(line.includes("'\r'=1+1"), "a carriage return and the = after it are prefixed: it can start a line");
});

test("CSV without a formatter writes a column's format as plain text", () => {
    const line = toCsv([{ code: "A-1" }], [{ field: "code", format: "number:1" }], "en-US").split("\r\n")[1];
    assert.equal(line, "A-1");
});

test("CSV with a resolver that does not know the format writes the value as text", () => {
    const line = toCsv([{ code: "A-1" }], [{ field: "code", format: "unknown" }], "en-US", () => null).split("\r\n")[1];
    assert.equal(line, "A-1");
});

test("a hand-over is taken once, by the same id, and forgotten when nobody takes it", async () => {
    const { createHandOver } = await import("../../shared/js/handOver.js");
    const kept = createHandOver();
    kept.give("a", 1);
    assert.deepEqual([kept.take("b"), kept.take("a"), kept.take("a")], [null, 1, null]);
    kept.give("a", 2);
    await new Promise((done) => setTimeout(done, 5));
    assert.equal(kept.take("a"), null);
});
