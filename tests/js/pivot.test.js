// Tests for the pivot module's pure helpers and its PSU theme bridge. Run: node --test "tests/js/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
// the WCAG contrast arithmetic of the ECharts module (labels on fills), used here on the theme tokens
import { contrastRatio, parseColor } from "../../modules/PowerShellUniversal.Component.ECharts/Components/contrast.js";

import { defaultsOf } from "./stylesheet.js";

const mod = await import("../../modules/PowerShellUniversal.Component.Pivot/Components/prepare.js");

test("restoreRows: PowerShell's column names back, values as they are", () => {
    // as PSU sends them: keys camelCased, the original names in columnNames
    const rows = [
        { ticket: 1, "lead hours": 2.5, created: "2026-08-16T17:31:00.0000000", agent: null },
        { ticket: 2, "lead hours": null, created: "2026-08-17T09:00:00.0000000+02:00", agent: "Kim" }
    ];
    const out = mod.restoreRows(rows, ["Ticket", "Lead hours", "Created", "Agent"]);
    assert.deepEqual(Object.keys(out[0]), ["Ticket", "Lead hours", "Created", "Agent"]);
    // pivotkit-core reads .NET's round-trip format as a date; the drill-down formats it
    assert.equal(out[0].Created, "2026-08-16T17:31:00.0000000");
    assert.equal(out[1].Created, "2026-08-17T09:00:00.0000000+02:00");
    assert.equal(out[0].Agent, null);
    assert.equal(out[1]["Lead hours"], null);
    assert.deepEqual(mod.restoreRows(null, []), []);
    assert.deepEqual(mod.restoreRows([1, "x", null, { a: 1 }], ["A"]), [{ A: 1 }]);
});

test("parseView: objects and JSON, nothing else; never evaluated", () => {
    assert.deepEqual(mod.parseView({ rows: ["Team"] }), { rows: ["Team"] });
    assert.deepEqual(mod.parseView('{"rows":["Team"]}'), { rows: ["Team"] });
    for (const bad of [null, undefined, "", "[1]", "not json", 3, ["rows"], "x".repeat(mod.MAX_VIEW_LENGTH + 1)]) {
        assert.equal(mod.parseView(bad), undefined, String(bad).slice(0, 20));
    }
});

test("readTemplates: keys in any case, views as objects or JSON, scopes, bad entries and duplicates left out", () => {
    const t = mod.readTemplates([
        { name: "A", view: { rows: ["Team"] } },
        { Name: "B", View: '{"cols":["Priority"]}', Deletable: true },
        { name: "A", view: { rows: ["Other"] } },
        // the same name in the other scope is another template
        { name: "A", view: { rows: ["Mine"] }, scope: "user", deletable: true },
        { name: "S", view: { rows: ["Team"] }, Scope: "SHARED", deletable: true },
        { name: "X", view: { rows: ["Team"] }, scope: "everyone" },
        { name: "", view: {} },
        { name: "C", view: "nope" },
        null
    ]);
    assert.deepEqual(t, [
        { name: "A", view: { rows: ["Team"] }, scope: "shared", deletable: false },
        // without a scope a deletable entry is the reader's own (pivotkit's rule)
        { name: "B", view: { cols: ["Priority"] }, scope: "user", deletable: true },
        { name: "A", view: { rows: ["Mine"] }, scope: "user", deletable: true },
        { name: "S", view: { rows: ["Team"] }, scope: "shared", deletable: true },
        { name: "X", view: { rows: ["Team"] }, scope: "shared", deletable: false }
    ]);
    assert.deepEqual(mod.readTemplates(undefined), []);
});

test("mergeTemplates: saved views appended or replacing deletable ones of their scope, published ones replacing shared ones; deleted ones gone by scope", () => {
    const server = [
        { name: "Built-in", view: {}, scope: "shared", deletable: false },
        { name: "Mine", view: { rows: ["A"] }, scope: "user", deletable: true }
    ];
    const saved = [
        { name: "Mine", view: { rows: ["B"] }, scope: "user", deletable: true },
        // a reader's own view of a shared view's name is a view of its own
        { name: "Built-in", view: { rows: ["U"] }, scope: "user", deletable: true },
        { name: "New", view: {}, scope: "user", deletable: true }
    ];
    const merged = mod.mergeTemplates(server, saved, new Set());
    assert.deepEqual(merged.map((t) => `${t.scope}:${t.name}`), ["shared:Built-in", "user:Mine", "user:Built-in", "user:New"]);
    assert.deepEqual(merged[1].view, { rows: ["B"] });
    assert.deepEqual(merged[0].view, {});
    // an admin published "Built-in": it replaces the shared one
    const published = mod.mergeTemplates(server, [{ name: "Built-in", view: { rows: ["P"] }, scope: "shared", deletable: true }], new Set());
    assert.deepEqual(published[0].view, { rows: ["P"] });
    const deleted = new Set([mod.templateKey("user", "Mine"), mod.templateKey("user", "New")]);
    assert.deepEqual(mod.mergeTemplates(server, saved, deleted).map((t) => `${t.scope}:${t.name}`), ["shared:Built-in", "user:Built-in"]);
    // deleting the shared one leaves the reader's view of that name
    assert.deepEqual(mod.mergeTemplates(server, saved, new Set([mod.templateKey("shared", "Built-in")])).map((t) => `${t.scope}:${t.name}`), ["user:Mine", "user:Built-in", "user:New"]);
});

test("schemaUrlOf: a path on the instance gets the page's origin; what the server would refuse is pivotkit's default (#138)", () => {
    const path = "/assets/pivot/schema/view-file-2.json";
    assert.equal(mod.schemaUrlOf(path, "https://psu.example.com"), "https://psu.example.com/assets/pivot/schema/view-file-2.json");
    assert.equal(mod.schemaUrlOf(path, "http://localhost:5000"), "http://localhost:5000/assets/pivot/schema/view-file-2.json");
    // never another host: a protocol-relative or backslash path, and no origin at all
    assert.equal(mod.schemaUrlOf("//evil.example/s.json", "https://psu.example.com"), undefined);
    assert.equal(mod.schemaUrlOf("/\\evil.example/s.json", "https://psu.example.com"), undefined);
    assert.equal(mod.schemaUrlOf(path, "null"), undefined);
    assert.equal(mod.schemaUrlOf(path, undefined), undefined);
    assert.equal(mod.schemaUrlOf("javascript:alert(1)", "https://psu.example.com"), undefined);
    assert.equal(mod.schemaUrlOf("relative/view-file-2.json", "https://psu.example.com"), undefined);
    // absolute https addresses and '' as before
    assert.equal(mod.schemaUrlOf("https://example.org/view-file-2.json", "https://psu.example.com"), "https://example.org/view-file-2.json");
    assert.equal(mod.schemaUrlOf("HTTPS://example.org/view-file-2.json", "https://psu.example.com"), "HTTPS://example.org/view-file-2.json");
    assert.equal(mod.schemaUrlOf("", "https://psu.example.com"), null);
});

test("sourceOf, schemaUrlOf, fieldListOf: the props of -SourceId, -SourceName, -SchemaUrl and -FieldList", () => {
    assert.deepEqual(mod.sourceOf({ id: " tickets ", name: "Tickets" }), { id: "tickets", name: "Tickets" });
    assert.deepEqual(mod.sourceOf({ id: "tickets", name: "" }), { id: "tickets" });
    assert.equal(mod.sourceOf({ name: "No id" }), undefined);
    assert.equal(mod.sourceOf("tickets"), undefined);
    assert.equal(mod.sourceOf({ id: "x".repeat(300) }).id.length, 256);
    assert.equal(mod.schemaUrlOf(undefined), undefined);
    assert.equal(mod.schemaUrlOf(""), null);
    assert.equal(mod.schemaUrlOf("https://example.org/view-file-1.json"), "https://example.org/view-file-1.json");
    assert.equal(mod.fieldListOf("Collapsed"), "collapsed");
    assert.equal(mod.fieldListOf("open"), "open");
    assert.equal(mod.fieldListOf("hidden"), undefined);
    assert.equal(mod.switchOf("Off"), "off");
});

test("loadingIndicatorOf: -LoadingIndicator's components for PSU to render, none for an empty block, the skeleton without it (#482)", () => {
    const progress = { type: "mu-progress", id: "spin", circular: true };
    assert.equal(mod.loadingIndicatorOf(undefined), undefined);
    assert.equal(mod.loadingIndicatorOf(null), undefined);
    assert.deepEqual(mod.loadingIndicatorOf([]), []);
    assert.deepEqual(mod.loadingIndicatorOf(progress), [progress]);
    assert.deepEqual(mod.loadingIndicatorOf([progress, "Loading tickets", 5, { id: "no type" }, null]), [progress]);
});

test("zonesOf: the prop of -Zones, open or folded, else undefined (the report's height decides)", () => {
    assert.equal(mod.zonesOf("Folded"), "folded");
    assert.equal(mod.zonesOf("open"), "open");
    assert.equal(mod.zonesOf("collapsed"), undefined);
    assert.equal(mod.zonesOf(undefined), undefined);
});

test("importLimitsOf: -ImportLimit as pivotkit's importLimits, only known keys with whole numbers", () => {
    // as PSU sends -ImportLimit @{ fileBytes = 250MB; rows = 2000000 }
    assert.deepEqual(mod.importLimitsOf({ fileBytes: 262144000, rows: 2000000 }), { fileBytes: 262144000, rows: 2000000 });
    assert.deepEqual(mod.importLimitsOf({ columns: 50, importCells: Number.MAX_SAFE_INTEGER }), { columns: 50, importCells: Number.MAX_SAFE_INTEGER });
    assert.deepEqual(mod.importLimitsOf({ textLength: 100, repeatedText: 1000000000, archiveEntries: 50, unpackedBytes: 1073741824 }), { textLength: 100, repeatedText: 1000000000, archiveEntries: 50, unpackedBytes: 1073741824 });
    // pivotkit throws on an unknown limit or a value that is no whole number of at least 1: left out
    assert.deepEqual(mod.importLimitsOf({ rows: 10, groups: 5, toString: 1, fileBytes: 2.5, columns: 0, importCells: "100" }), { rows: 10 });
    assert.deepEqual(mod.importLimitsOf({ rows: Number.MAX_SAFE_INTEGER + 1, columns: -1, fileBytes: Infinity, importCells: NaN }), undefined);
    for (const bad of [undefined, null, "rows", 5, [1, 2], {}]) assert.equal(mod.importLimitsOf(bad), undefined, String(bad));
    // an inherited key is no limit of the host's
    assert.equal(mod.importLimitsOf(Object.create({ rows: 5 })), undefined);
});

test("exportDataOf: -ExportData as pivotkit's exportData; a broken column list hands out nothing", () => {
    // -ExportData, and -ExportData -ExportDataColumn 'Team', 'Hours' as PSU sends them
    assert.equal(mod.exportDataOf(true), true);
    assert.deepEqual(mod.exportDataOf({ columns: ["Team", "Hours"] }), { columns: ["Team", "Hours"] });
    assert.deepEqual(mod.exportDataOf({ Columns: ["Team"] }), { columns: ["Team"] });
    // one name that a serializer flattened to a string is still that one column
    assert.deepEqual(mod.exportDataOf({ columns: "Team" }), { columns: ["Team"] });
    // no columns key: every column, as pivotkit reads {}
    assert.equal(mod.exportDataOf({}), true);
    // a columns value that is no list of names: an empty list (pivotkit: no Source data), never every column
    for (const bad of [null, 5, { a: 1 }, [1, null, ""]]) assert.deepEqual(mod.exportDataOf({ columns: bad }), { columns: [] }, JSON.stringify(bad));
    // off
    for (const off of [undefined, null, false, "true", 1, ["Team"]]) assert.equal(mod.exportDataOf(off), false, JSON.stringify(off));
});

test("exportDataLabels: the Source data explanation names the columns of -ExportDataColumn; the app's own text wins", () => {
    const en = mod.exportDataLabels(undefined, { columns: ["Ticket", "Team"] }, "en-US");
    assert.match(en.settingInfo.exportDataCsv, /with these columns only: Ticket, Team\./);
    const de = mod.exportDataLabels({ report: "Bericht" }, { columns: ["Ticket"] }, "de-DE");
    assert.equal(de.report, "Bericht");
    assert.match(de.settingInfo.exportDataCsv, /nur mit diesen Spalten: Ticket\./);
    const many = mod.exportDataLabels(undefined, { columns: Array.from({ length: 15 }, (_, i) => `c${i}`) }, "en");
    assert.match(many.settingInfo.exportDataCsv, /c11, …\./);
    const own = { settingInfo: { exportDataCsv: "Ours" } };
    assert.equal(mod.exportDataLabels(own, { columns: ["Ticket"] }, "en"), own);
    // every column, or no export: pivotkit's own text
    assert.equal(mod.exportDataLabels(undefined, true, "en"), undefined);
    assert.equal(mod.exportDataLabels(own, false, "en"), own);
});

test("importLimitsOf: the same keys as -ImportLimit in the module", () => {
    const settings = readFileSync(new URL("../../modules/PowerShellUniversal.Component.Pivot/Private/Settings/Parameters.ps1", import.meta.url), "utf8");
    const block = settings.match(/\$Script:ImportLimitKeys = @\(([^)]*)\)/);
    assert.ok(block, "$Script:ImportLimitKeys in the module");
    const keys = [...block[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
    assert.deepEqual(keys, [...mod.IMPORT_LIMIT_KEYS]);
});

const pivotCoreUrl = new URL("../../modules/PowerShellUniversal.Component.Pivot/node_modules/pivotkit-core/src/index.js", import.meta.url);
test("docs/pivot/import.md: the defaults of -ImportLimit are pivotkit-core's LIMITS", { skip: existsSync(pivotCoreUrl) ? false : "the pivot module's packages are not installed" }, async () => {
    const { LIMITS } = await import(pivotCoreUrl);
    const page = readFileSync(new URL("../../docs/pivot/import.md", import.meta.url), "utf8");
    for (const key of mod.IMPORT_LIMIT_KEYS) {
        const row = page.match(new RegExp("^\\| `" + key + "` \\| ([\\d,]+)", "m"));
        assert.ok(row, `import.md lists ${key}`);
        assert.equal(Number(row[1].replaceAll(",", "")), LIMITS[key], `${key} in import.md`);
    }
});

test("columnSummary and lastTimings: the admin panel's columns and timings", () => {
    const encoded = {
        columns: [
            { name: "Team", type: "string", dict: ["A", "B"], codes: Int32Array.from([0, 1, -1]) },
            { name: "Created (Month)", type: "string", dict: [], codes: Int32Array.from([]), derived: true },
            { name: "Hours", type: "number", dict: [1, 2, 3], codes: Int32Array.from([0, 1, 2]) }
        ]
    };
    assert.deepEqual(mod.columnSummary(encoded), [
        { name: "Team", type: "string", distinct: 2, blanks: 1 },
        { name: "Hours", type: "number", distinct: 3, blanks: 0 }
    ]);
    assert.deepEqual(mod.columnSummary(null), []);
    const entries = { "pivotkit:encode": [{ duration: 9.04 }, { duration: 4.26 }], "pivotkit:toGrid": [{ duration: 1 }] };
    assert.deepEqual(mod.lastTimings((n) => entries[n]), { encode: 4.3, toGrid: 1 });
});

test("cellEvent: the fields of each level, the value field and at most EVENT_ROWS rows", () => {
    const view = { rows: ["Team", "Customer"], cols: ["Priority"], values: [{ field: "Cost", agg: "sum", label: null }] };
    const rows = Array.from({ length: 250 }, (_, i) => ({ id: i }));
    const e = mod.cellEvent({ row: ["Network"], col: ["P2"], value: 12, valueIndex: 0, text: "12", count: 250, rows }, view);
    assert.deepEqual(e.filter, [{ field: "Team", value: "Network" }, { field: "Priority", value: "P2" }]);
    assert.deepEqual(e.rowFields, ["Team"]);
    assert.deepEqual(e.colFields, ["Priority"]);
    assert.equal(e.valueField, "Cost");
    assert.equal(e.rows.length, mod.EVENT_ROWS);
    // the grand total: empty paths, no fields
    const total = mod.cellEvent({ row: [], col: [], value: 1, count: 1, rows: [] }, view);
    assert.deepEqual(total.filter, []);
    assert.equal(total.valueField, null);
    assert.doesNotThrow(() => JSON.stringify(mod.cellEvent({}, undefined)));
});

test("endpointError: PSU's error answer, a deliberate refusal, and success", () => {
    // measured on PSU 2026.3.4: a script block that throws
    assert.equal(mod.endpointError('[{"errorRecords":[{"location":""}],"type":"error","refreshInterval":0}]'), mod.SERVER_ERROR);
    assert.equal(mod.endpointError('{"error":"Name taken"}'), "Name taken");
    // PSU found no handler and ran nothing: {}; an empty hashtable of a script block arrives as [{}]
    assert.equal(mod.endpointError("{}"), mod.PAGE_GONE);
    assert.equal(mod.endpointError({}), mod.PAGE_GONE);
    assert.equal(mod.endpointError("[{}]"), null);
    assert.equal(mod.endpointError('[{"Error":"Name taken"}]'), "Name taken");
    assert.equal(mod.endpointError({ success: false, message: "No" }), "No");
    for (const ok of ["", "[]", "null", '{"name":"x"}', "plain text", undefined, '[{"a":1},{"b":2}]']) {
        assert.equal(mod.endpointError(ok), null, String(ok));
    }
});

test("listStoreViews: the store's views, asked for again while it is busy or the page is built anew", async () => {
    const views = JSON.stringify([{ name: "Team", view: { rows: ["Team"] }, scope: "shared", deletable: false }]);
    // PSU's answer: JSON text of an array with the script block's hashtable
    // {}: the server does not know the page, for a moment after Sync-UDElement
    const answers = ['[{"busy":true}]', "{}", JSON.stringify([{ templates: views, failed: false }])];
    let asked = 0;
    const list = await mod.listStoreViews(() => async () => answers[asked++], () => false, 10);
    assert.equal(asked, 3);
    assert.deepEqual(list, { templates: [{ name: "Team", view: { rows: ["Team"] }, scope: "shared", deletable: false }], failed: false });
});

test("listStoreViews: missing views are said, never thrown; a page the server forgot asks for a reload", async () => {
    const run = (answer, sec = 10) => mod.listStoreViews(() => async () => answer, () => false, sec);
    const missing = { templates: [], failed: true, reload: false };
    assert.deepEqual(await run('[{"busy":true}]', 0.3), missing);
    assert.deepEqual(await mod.listStoreViews(() => () => new Promise(() => {}), () => false, 0.02), missing);
    assert.deepEqual(await run('[{"type":"error","errorRecords":[{"location":""}]}]'), missing);
    assert.deepEqual(await run("[]"), missing);
    assert.deepEqual(await run('[{"templates":"not json"}]'), missing);
    // a part of the views was read
    assert.deepEqual(await run([{ templates: '[{"name":"A","view":{"rows":["x"]},"scope":"shared"}]', failed: true }]), { templates: [{ name: "A", view: { rows: ["x"] }, scope: "shared", deletable: false }], failed: true });
    assert.deepEqual(await run("{}", 0.3), { ...missing, reload: true });
    // the text the server refuses with is the one the browser knows
    const server = readFileSync(new URL("../../modules/PowerShellUniversal.Component.Pivot/Public/Invoke-UDPivotTemplateRequest.ps1", import.meta.url), "utf8");
    const [, gone] = server.match(/error = '(This page is out of date[^']*)'/);
    assert.deepEqual(await run([{ error: gone }]), { ...missing, reload: true });
    // nobody waits for the answer any more: no further question
    let asked = 0;
    await mod.listStoreViews(() => async () => { asked++; return '[{"busy":true}]'; }, () => asked > 0, 10);
    assert.equal(asked, 1);
});

test("listStoreViews: when the time is over it tells the server, for the app's log; not after an answer", async () => {
    const told = async (answer) => {
        const events = [];
        await mod.listStoreViews(() => (event) => { events.push(event); return answer(); }, () => false, 0.05);
        return events.filter((e) => e.late).length;
    };
    assert.equal(await told(() => new Promise(() => {})), 1, "no answer");
    assert.equal(await told(async () => '[{"busy":true}]'), 1, "busy to the end");
    assert.equal(await told(async () => "{}"), 0, "the page is gone, not the store");
    assert.equal(await told(async () => [{ templates: "[]", failed: true }]), 0, "the server knows");
});

test("listStoreViews: a busy store is asked until the seconds are over, not only until the next pause is too long", async (t) => {
    t.mock.method(Math, "random", () => 0.999);
    const start = Date.now();
    await mod.listStoreViews(() => async () => '[{"busy":true}]', () => false, 2);
    const took = Date.now() - start;
    assert.ok(took >= 1550, `${took} ms`);
});

test("listStoreViews: a page the server forgot asks for a reload, also when the last answer comes too late", async () => {
    let asked = 0;
    const list = await mod.listStoreViews(() => () => (asked++ ? new Promise(() => {}) : Promise.resolve("{}")), () => false, 1);
    assert.deepEqual(list, { templates: [], failed: true, reload: true });
});

test("storeLabels: the Views menu says that saved views load or are missing; an app's own titles stay", () => {
    const own = { sharedViews: "Team views", undo: "Back" };
    assert.equal(mod.storeLabels(own, "ready", "en-US", {}), own);
    assert.equal(mod.storeLabels(undefined, "ready", "en-US", {}), undefined);
    assert.deepEqual(mod.storeLabels(own, "loading", "en-US", { inBrowser: true, hasShared: true }), { undo: "Back", sharedViews: "Team views · Loading saved views…" }, "My views are the browser's");
    assert.equal(mod.storeLabels(own, "loading", "en-US", { inBrowser: true, hasShared: false }).noViewsStore, "Team views · Loading saved views…", "no title for shared views to say it");
    assert.equal(mod.storeLabels(own, "loading", "en-US", { inBrowser: false }).noViews, "Loading saved views…");
    assert.equal(mod.storeLabels(undefined, "failed", "de-AT", {}).sharedViews, "Gemeinsame Ansichten · Gespeicherte Ansichten konnten nicht geladen werden.");
});

test("mergeTemplates: the store's views next to the shipped ones, a shared one in the place of its name", () => {
    const entry = (name, scope, deletable, field) => ({ name, scope, deletable, view: { rows: [field] } });
    const shipped = [entry("First", "shared", false, "app"), entry("Team view", "shared", false, "app"), entry("team view", "shared", false, "app"), entry("Mine", "user", true, "app")];
    const store = [entry("Team view", "shared", true, "store"), entry("Mine", "shared", true, "store"), entry("Own", "user", true, "store")];
    const merged = mod.mergeTemplates(shipped, store, new Set());
    assert.deepEqual(merged.map((t) => `${t.scope}:${t.name}:${t.view.rows[0]}`), ["shared:First:app", "shared:Team view:store", "shared:team view:app", "user:Mine:app", "shared:Mine:store", "user:Own:store"]);
});

test("callEndpoint: resolves on success, rejects with the server's message or on timeout", async () => {
    assert.equal(await mod.callEndpoint(async () => "[]", {}), "[]");
    await assert.rejects(mod.callEndpoint(async () => '{"error":"too big"}', {}), /too big/);
    await assert.rejects(mod.callEndpoint(() => { throw new Error("offline"); }, {}), /offline/);
    await assert.rejects(mod.callEndpoint(() => new Promise(() => {}), {}, 20), /no answer/);
});

test("parseJsonObject: JSON objects of at most max characters, nothing else", () => {
    assert.deepEqual(mod.parseJsonObject('{"LeadHours":{"label":"Lead time"}}', 100), { LeadHours: { label: "Lead time" } });
    for (const v of ["[1]", "1", '"x"', "{", "", null, undefined, { a: 1 }, '{"a":1}'.padEnd(200)]) {
        assert.equal(mod.parseJsonObject(v, 100), undefined, String(v));
    }
});

test("mergeFieldDefaults: the server over the schema key by key, names without regard to case, the data's spelling", () => {
    const schema = { leadHours: { label: "Lead (schema)", description: "From the schema", type: "number" }, Region: { order: ["North", "South"] } };
    const server = { LEADHOURS: { label: "Lead time", agg: "average" }, Team: { description: "Who" } };
    const out = mod.mergeFieldDefaults(schema, server, ["LeadHours", "Team"]);
    assert.deepEqual(out, {
        LeadHours: { label: "Lead time", description: "From the schema", type: "number", agg: "average" },
        Region: { order: ["North", "South"] },
        Team: { description: "Who" }
    });
    // without columnNames the server's spelling wins over the schema's
    assert.deepEqual(Object.keys(mod.mergeFieldDefaults(schema, server)), ["LEADHOURS", "Region", "Team"]);
    assert.equal(mod.mergeFieldDefaults(undefined, undefined, []), undefined);
    assert.equal(mod.mergeFieldDefaults({ a: 1, b: null, c: [] }, "x"), undefined);
    // a field named __proto__ stays a field and never reaches the prototype
    const odd = mod.mergeFieldDefaults(JSON.parse('{"__proto__":{"label":"x"}}'), undefined);
    assert.deepEqual(Object.getOwnPropertyDescriptor(odd, "__proto__").value, { label: "x" });
    assert.equal(Object.getPrototypeOf(odd), Object.prototype);
});

test("helpOf, helpTopicsOf and docsUrlOf: -Help, -HelpTopics with -HelpQuestions and -HelpDocs as pivotkit takes them (#283)", () => {
    assert.equal(mod.helpOf("off"), false);
    assert.equal(mod.helpOf("More"), "more");
    // On and nothing leave pivotkit's default, the button in the toolbar
    assert.equal(mod.helpOf("on"), undefined);
    assert.equal(mod.helpOf(undefined), undefined);
    const topics = mod.helpTopicsOf('{"builtIn":["filter"],"own":[{"id":"Access","question":"Who?","answer":"IT."}]}');
    // the ids arrive as written: PowerShell sends JSON text, so PSU does not camelCase them
    assert.deepEqual(topics, { builtIn: ["filter"], own: [{ id: "Access", question: "Who?", answer: "IT." }] });
    assert.equal(mod.helpTopicsOf("[1]"), undefined);
    assert.equal(mod.helpTopicsOf("x".repeat(mod.MAX_HELP_LENGTH + 1)), undefined);
    assert.equal(mod.docsUrlOf(false), false);
    assert.equal(mod.docsUrlOf("false"), false);
    assert.equal(mod.docsUrlOf(" https://intranet.example/reports/ "), "https://intranet.example/reports/");
    assert.equal(mod.docsUrlOf(undefined, undefined), undefined, "pivotkit's own docs");
    const byId = mod.docsUrlOf(undefined, '{"filter":"https://intranet.example/filter","access":"/help/access"}');
    assert.equal(byId("filter"), "https://intranet.example/filter");
    assert.equal(byId("access"), "/help/access");
    // a question the table does not name has no link, also one named like an object's own property
    assert.equal(byId("top-n"), null);
    assert.equal(byId("toString"), null);
});

test("helpLinkOf: -HelpLink, or false for a -HelpDocs hashtable, as pivotkit's helpLink (#319)", () => {
    assert.equal(mod.helpLinkOf(false), false);
    assert.equal(mod.helpLinkOf("false"), false);
    assert.deepEqual(mod.helpLinkOf('{"url":"https://intranet.example/reports/"}'), { url: "https://intranet.example/reports/" });
    assert.deepEqual(mod.helpLinkOf('{"url":"/help/","text":{"en":"Handbook","de":"Handbuch"}}'), { url: "/help/", text: { en: "Handbook", de: "Handbuch" } });
    // without it, or with text that is no link, the link follows docsUrl as pivotkit has it
    assert.equal(mod.helpLinkOf(undefined), undefined);
    assert.equal(mod.helpLinkOf('{"text":"Handbook"}'), undefined);
    assert.equal(mod.helpLinkOf("not json"), undefined);
});

test("tipsOf and switchOf", () => {
    assert.equal(mod.tipsOf("off"), "off");
    assert.equal(mod.tipsOf("On"), "on");
    assert.equal(mod.tipsOf(undefined), "on");
    assert.deepEqual(mod.tipsOf(["values", "chartSeries"]), ["values", "chartSeries"]);
    assert.deepEqual(mod.tipsOf("values, cells"), ["values", "cells"]);
    assert.equal(mod.switchOf("Off"), "off");
    assert.equal(mod.switchOf("on"), "on");
    assert.equal(mod.switchOf("maybe"), undefined);
    assert.equal(mod.switchOf(undefined), undefined);
});

/** The pixels of a clamp(min, calc(100svh - offset), max) for a window `svh` pixels high. */
function defaultHeightAt(svh) {
    const m = /^clamp\((\d+)px, calc\(100svh - (\d+)px\), (\d+)px\)$/.exec(mod.DEFAULT_HEIGHT);
    assert.ok(m, `DEFAULT_HEIGHT has the documented form: ${mod.DEFAULT_HEIGHT}`);
    const [min, offset, max] = m.slice(1).map(Number);
    return { px: Math.min(max, Math.max(min, svh - offset)), min, offset, max };
}

test("the default height fills a desktop window below PSU's app bar and a page title", () => {
    // a 1080p screen: the browser shows about 940 pixels of page; a 1440 x 900 window: 900
    assert.equal(defaultHeightAt(940).px, 760);
    assert.equal(defaultHeightAt(900).px, 720);
    // a low window: enough for the open zones (pivotkit folds them below 600) and rows below them
    assert.equal(defaultHeightAt(700).px, 600);
    // a tall screen: the report stops growing
    assert.equal(defaultHeightAt(2160).px, 1400);
    // the help of -Height and the page that describes it give the same numbers
    const { min, offset, max } = defaultHeightAt(0);
    const command = readFileSync(new URL("../../modules/PowerShellUniversal.Component.Pivot/Public/New-UDPivotReport.ps1", import.meta.url), "utf8");
    const page = readFileSync(new URL("../../docs/pivot/readers.md", import.meta.url), "utf8");
    for (const [name, text] of [["the help of -Height", command], ["docs/pivot/readers.md", page]]) {
        assert.ok(text.includes(`minus ${offset} pixels`), `${name} names the ${offset} pixels`);
        assert.ok(text.includes(`between ${min} and ${max} pixels`), `${name} names ${min} and ${max}`);
    }
});

test("heightOf and themeOf", () => {
    assert.equal(mod.heightOf(500), 500);
    assert.equal(mod.heightOf(" 70vh "), "70vh");
    assert.equal(mod.heightOf(undefined), mod.DEFAULT_HEIGHT);
    assert.equal(mod.heightOf("", true), mod.NARROW_HEIGHT);
    assert.equal(mod.themeOf("Dark"), "dark");
    assert.equal(mod.themeOf(undefined), "auto");
    assert.equal(mod.themeOf("blue"), "auto");
});

// ---- the reader's view in the tab -----------------------------------------------------------------

function fakeStorage({ full = false } = {}) {
    const data = new Map();
    return {
        data,
        getItem: (k) => (data.has(k) ? data.get(k) : null),
        setItem: (k, v) => {
            if (full) throw new Error("QuotaExceededError");
            data.set(k, String(v));
        }
    };
}

test("stored view: comes back for the same -View, page and id; another -View wins and removes it", () => {
    const storage = fakeStorage();
    const key = mod.viewStoreKey("/pivot-report/tickets", "tickets");
    const server = JSON.stringify({ rows: ["Team"] });
    const reader = { rows: ["Team"], display: "chart", chart: { type: "line" }, collapsed: { rows: [["Ops"]] } };
    assert.equal(mod.readStoredView(storage, key, server), undefined);
    assert.equal(mod.writeStoredView(storage, key, server, reader), true);
    assert.deepEqual(mod.readStoredView(storage, key, server), reader);
    assert.equal(mod.readStoredView(storage, mod.viewStoreKey("/other", "tickets"), server), undefined);
    assert.equal(mod.readStoredView(storage, mod.viewStoreKey("/pivot-report/tickets", "other"), server), undefined);
    // a new -View from the server: the reader's view is dropped
    assert.equal(mod.readStoredView(storage, key, JSON.stringify({ rows: ["Priority"] })), undefined);
    assert.equal(mod.readStoredView(storage, key, server), undefined);
});

test("view in the address bar: one entry per report, other fragment parts kept, untrusted input refused", () => {
    const view = { rows: ["Team"], cols: ["Priority"], display: "chart", filters: [{ field: "Status", type: "include", items: ["Offen ü €"] }] };
    const hash = mod.writeLinkView("#section", "tickets", view);
    assert.match(hash, /^#section&pivot-tickets=[A-Za-z0-9_-]+$/);
    assert.deepEqual(mod.readLinkView(hash, "tickets"), view, "UTF-8 round trip");
    // a second report on the page, then the first one back to -View
    const both = mod.writeLinkView(hash, "auto-0011", { rows: ["Category"] });
    assert.deepEqual(mod.readLinkView(both, "auto-0011"), { rows: ["Category"] });
    assert.deepEqual(mod.readLinkView(both, "tickets"), view);
    const rest = mod.writeLinkView(both, "tickets", undefined);
    assert.equal(mod.readLinkView(rest, "tickets"), undefined);
    assert.ok(rest.startsWith("#section&pivot-auto-0011="));
    assert.equal(mod.writeLinkView(mod.writeLinkView("", "t", view), "t", undefined), "");
    // keys with characters of their own; a prefix of another key is not that key
    assert.deepEqual(mod.readLinkView(mod.writeLinkView("", "a&b=c", view), "a&b=c"), view);
    assert.equal(mod.readLinkView(mod.writeLinkView("", "tickets-2", view), "tickets"), undefined);
    // broken, foreign or oversized input: no view
    for (const bad of ["#pivot-t=", "#pivot-t=%%%", "#pivot-t=bm90IGpzb24", "#pivot-t=WyJhIl0", `#pivot-t=${"A".repeat(mod.MAX_LINK_VIEW_LENGTH + 4)}`, "#pivot-t=/w"]) {
        assert.equal(mod.readLinkView(bad, "t"), undefined, bad);
    }
    // a view too long for an address bar stays out of it
    const big = { rows: ["x".repeat(mod.MAX_LINK_VIEW_LENGTH)] };
    assert.equal(mod.encodeLinkView(big), undefined);
    assert.equal(mod.writeLinkView("#keep", "t", big), "#keep");
});

test("start view of a tab: its own view first, -SavedView only without one, else -View", () => {
    const storage = fakeStorage();
    const key = mod.viewStoreKey("/pivot-report/tickets", "tickets");
    const server = JSON.stringify({ rows: ["Team"] });
    const own = { rows: ["Team"], display: "chart" };
    // what another tab of the same PSU session stored on the server
    const saved = { rows: ["Priority"], cols: ["Team"] };
    assert.equal(mod.startViewOf(storage, key, server, undefined), undefined, "nothing: -View");
    assert.deepEqual(mod.startViewOf(storage, key, server, saved), { view: saved, from: "saved", inStorage: false }, "a new tab starts with -SavedView");
    assert.deepEqual(mod.startViewOf(storage, key, server, JSON.stringify(saved)), { view: saved, from: "saved", inStorage: false }, "-SavedView as JSON");
    mod.writeStoredView(storage, key, server, own);
    assert.deepEqual(mod.startViewOf(storage, key, server, saved), { view: own, from: "tab", inStorage: true }, "the tab's own view wins over -SavedView");
    // empty, broken or oversized -SavedView: -View
    for (const bad of [{}, "", "not json", "x".repeat(mod.MAX_VIEW_LENGTH + 1), ["rows"]]) {
        assert.equal(mod.startViewOf(fakeStorage(), key, server, bad), undefined);
    }
    // a new -View from the app still wins over the tab's view; -SavedView then starts the tab again
    assert.deepEqual(mod.startViewOf(storage, key, JSON.stringify({ rows: ["Status"] }), saved), { view: saved, from: "saved", inStorage: false });
    assert.equal(mod.startViewOf(null, key, server, undefined), undefined, "blocked storage");
    // the address bar (this tab's view, or a shared link) comes before everything else
    assert.deepEqual(mod.startViewOf(storage, key, server, saved, { rows: ["Status"] }), { view: { rows: ["Status"] }, from: "link", inStorage: false });
    mod.writeStoredView(storage, key, server, own);
    assert.deepEqual(mod.startViewOf(storage, key, server, saved, own), { view: own, from: "link", inStorage: true }, "the same view in both places");
    assert.deepEqual(mod.startViewOf(storage, key, server, saved, {}), { view: own, from: "tab", inStorage: true }, "an empty link view counts as none");
});

test("stored view: capped by entries and size, keys from storage never reach a prototype", () => {
    const storage = fakeStorage();
    for (let i = 0; i < mod.VIEW_STORE_ENTRIES + 5; i++) mod.writeStoredView(storage, `/p#${i}`, "null", { rows: [String(i)] }, i);
    const all = JSON.parse(storage.getItem(mod.VIEW_STORE));
    assert.equal(Object.keys(all).length, mod.VIEW_STORE_ENTRIES);
    assert.ok(!("/p#0" in all), "the oldest go first");
    assert.deepEqual(mod.readStoredView(storage, `/p#${mod.VIEW_STORE_ENTRIES + 4}`, "null"), { rows: [String(mod.VIEW_STORE_ENTRIES + 4)] });
    // a view larger than the whole store is not kept
    assert.equal(mod.writeStoredView(storage, "/big#1", "null", { rows: ["x".repeat(mod.MAX_VIEW_LENGTH)] }), false);
    assert.ok(JSON.stringify(JSON.parse(storage.getItem(mod.VIEW_STORE))).length <= mod.MAX_VIEW_LENGTH);
    storage.setItem(mod.VIEW_STORE, '{"__proto__": {"s": "x", "v": {"polluted": true}}}');
    mod.writeStoredView(storage, "/p#1", "null", { rows: [] });
    assert.equal({}.polluted, undefined);
});

test("stored view: blocked, full or broken storage is ignored", () => {
    assert.equal(mod.readStoredView(null, "/p#1", "null"), undefined);
    assert.equal(mod.writeStoredView(null, "/p#1", "null", {}), false);
    assert.equal(mod.writeStoredView(fakeStorage({ full: true }), "/p#1", "null", {}), false);
    const broken = fakeStorage();
    broken.setItem(mod.VIEW_STORE, "not json");
    assert.equal(mod.readStoredView(broken, "/p#1", "null"), undefined);
    assert.equal(mod.writeStoredView(broken, "/p#1", "null", { rows: ["A"] }), true);
    const throwing = { getItem: () => { throw new Error("SecurityError"); }, setItem: () => { throw new Error("SecurityError"); } };
    assert.equal(mod.readStoredView(throwing, "/p#1", "null"), undefined);
    assert.equal(mod.writeStoredView(throwing, "/p#1", "null", {}), false);
});

test("colorsByName: -ColorMap's list as pivotkit's pairs, any name safe as a key", () => {
    const list = [{ name: "Failed", light: "#c62828", dark: "#e53935" }, null, { light: "#000000" }, { name: "__proto__", light: "red", dark: "red" }];
    const map = mod.colorsByName(list);
    assert.deepEqual(Object.entries(map), [["Failed", ["#c62828", "#e53935"]], ["__proto__", ["red", "red"]]]);
    assert.equal(Object.getPrototypeOf(map), Object.prototype);
    for (const none of [undefined, null, [], {}, "x"]) assert.equal(mod.colorsByName(none), undefined);
});

// ---- the PSU theme bridge ------------------------------------------------------------------------

const css = readFileSync(new URL("../../modules/PowerShellUniversal.Component.Pivot/Components/psu.css", import.meta.url), "utf8");
const themesDoc = readFileSync(new URL("../../docs/pivot/themes.md", import.meta.url), "utf8");
const themePropertiesDoc = readFileSync(new URL("../../docs/pivot/theme-properties.md", import.meta.url), "utf8");
const BASE_VALUES = readFileSync(new URL("../../shared/css/base-values.css", import.meta.url), "utf8");
const WRAPPER = ".ud-pivot-report";
const LIGHT = ".ud-pivot-report .pk-root";
const DARK = '.ud-pivot-report .pk-root[data-pk-theme="dark"]';

// the custom properties of every block with exactly this selector, in source order
function declarations(selector) {
    const out = {};
    const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
    for (let at = source.indexOf(`${selector} {`); at >= 0; at = source.indexOf(`${selector} {`, at + 1)) {
        const block = source.slice(at, source.indexOf("}", at));
        for (const m of block.matchAll(/(--[a-z0-9-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
    }
    assert.ok(Object.keys(out).length, selector);
    return out;
}

// the report's declarations in a mode: pivotkit's root inherits the wrapper's (literals only, so
// inherited and own declarations resolve alike), the dark block adds to the light one, as in the browser
function element(mode) {
    const light = { ...declarations(WRAPPER), ...declarations(LIGHT) };
    return mode === "dark" ? { ...light, ...declarations(DARK) } : light;
}

// var() substitution as CSS does it: a property without a value takes the fallback, a var() without
// either makes the whole value invalid (undefined here); `page` holds the values inherited from :root
function resolve(name, own, page, seen = new Set()) {
    if (seen.has(name)) return undefined;
    if (!(name in own)) return page[name];
    return substitute(own[name], own, page, new Set([...seen, name]));
}

function substitute(value, own, page, seen) {
    let out = "";
    let i = 0;
    while (i < value.length) {
        const at = value.indexOf("var(", i);
        if (at < 0) return out + value.slice(i);
        out += value.slice(i, at);
        let depth = 0;
        let end = at + 3;
        let comma = -1;
        for (; end < value.length; end++) {
            if (value[end] === "(") depth++;
            else if (value[end] === ")" && --depth === 0) break;
            else if (value[end] === "," && depth === 1 && comma < 0) comma = end;
        }
        const ref = value.slice(at + 4, comma < 0 ? end : comma).trim();
        let v = resolve(ref, own, page, seen);
        if (v === undefined && comma >= 0) v = substitute(value.slice(comma + 1, end).trim(), own, page, seen);
        if (v === undefined) return undefined;
        out += v;
        i = end + 1;
    }
    return out;
}

const tokenNames = (own) => Object.keys(own).filter((n) => n.startsWith("--pk-"));
const tokensOf = (mode, page = {}) => {
    const own = element(mode);
    return Object.fromEntries(tokenNames(own).map((n) => [n, resolve(n, own, page)]));
};

// the properties an app may set: every --psu-pivot-* and --psu-chart-* the bridge reads
const publicNames = () => [...new Set([...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/var\((--psu-(?:pivot|chart)-[a-z0-9-]+)/g)].map((m) => m[1]))].sort();

// the table in docs/pivot/theme-properties.md: property, falls back to, what it sets, light, dark
function docRows() {
    return themePropertiesDoc.split("\n").filter((l) => l.startsWith("| `--psu-")).map((line) => {
        const cells = line.split("|").slice(1, -1).map((c) => c.trim());
        let names = [...cells[0].matchAll(/`(--psu-[a-z0-9-]+)`/g)].map((m) => m[1]);
        const range = /^`--psu-([a-z]+)-(\d+)` \.\.\. `--psu-\1-(\d+)`$/.exec(cells[0]);
        if (range) names = Array.from({ length: range[3] - range[2] + 1 }, (_, k) => `--psu-${range[1]}-${Number(range[2]) + k}`);
        const literal = (cell) => (/^`([^`]+)`$/.exec(cell) || [])[1];
        return { names, fallbacks: [...cells[1].matchAll(/`(--psu-[a-z0-9-]+)`/g)].map((m) => m[1]), light: literal(cells[3]), dark: literal(cells[4]) };
    });
}

// a colour with alpha over its background, as the browser draws it
function over(color, background) {
    const alpha = /rgba\([^)]*,\s*([\d.]+)\s*\)/.exec(color);
    const fg = parseColor(color);
    const bg = parseColor(background);
    const a = alpha ? Number(alpha[1]) : 1;
    return fg.map((v, i) => Math.round(v * a + bg[i] * (1 - a)));
}

for (const mode of ["light", "dark"]) {
    test(`theme bridge (${mode}): text 4.5:1 on every surface, accent and borders of controls 3:1`, () => {
        const t = tokensOf(mode);
        for (const surface of ["--pk-surface", "--pk-surface-2", "--pk-surface-3", "--pk-surface-raised", "--pk-total", "--pk-total-strong", "--pk-note", "--pk-accent-soft"]) {
            const bg = parseColor(t[surface]);
            assert.ok(contrastRatio(over(t["--pk-text"], t[surface]), bg) >= 4.5, `text on ${surface}`);
            assert.ok(contrastRatio(over(t["--pk-muted"], t[surface]), bg) >= 4.5, `muted text on ${surface}`);
        }
        assert.ok(contrastRatio(parseColor(t["--pk-accent-text"]), parseColor(t["--pk-accent"])) >= 4.5, "text on the accent");
        assert.ok(contrastRatio(parseColor(t["--pk-accent"]), parseColor(t["--pk-surface"])) >= 3, "accent on the surface");
        assert.ok(contrastRatio(parseColor(t["--pk-focus"]), parseColor(t["--pk-surface"])) >= 3, "focus ring");
        assert.ok(contrastRatio(parseColor(t["--pk-drop-border"]), parseColor(t["--pk-surface"])) >= 3, "edge of a zone");
        // pivotkit's rule for these two: 3:1 against every surface a field or a menu sits on
        for (const surface of ["--pk-surface", "--pk-surface-2", "--pk-surface-3", "--pk-surface-raised", "--pk-total", "--pk-total-strong", "--pk-accent-soft", "--pk-drop", "--pk-note"]) {
            assert.ok(contrastRatio(parseColor(t["--pk-input-border"]), parseColor(t[surface])) >= 3, `edge of a text field on ${surface}`);
            assert.ok(contrastRatio(parseColor(t["--pk-rule"]), parseColor(t[surface])) >= 3, `rule between a menu's groups on ${surface}`);
        }
    });

    test(`theme bridge (${mode}): the shared colour row, with readable numbers on the colour scale`, () => {
        const t = tokensOf(mode);
        const shared = defaultsOf(BASE_VALUES, mode === "dark" ? ':root[data-theme="dark"]' : ":root", "--psu-default-");
        assert.deepEqual(Array.from({ length: 12 }, (_, i) => t[`--pk-chart-${i + 1}`]), Array.from({ length: 12 }, (_, i) => shared[`type-${i + 1}`]), "shared/css/base-values.css, --psu-default-type-*");
        assert.deepEqual([t["--pk-heat-low"], t["--pk-heat-high"]], [shared["amount-1"], shared["amount-3"]], "an amount in the shared steps");
        // pivotkit's table shows a scale's colour at 48 % on the surface (its table.css)
        const surface = parseColor(t["--pk-surface"]);
        for (const end of ["low", "high"]) {
            const cell = parseColor(t[`--pk-scale-${end}`]).map((v, i) => v * 0.48 + surface[i] * 0.52);
            assert.ok(contrastRatio(over(t["--pk-text"], `rgb(${cell.slice(0, 3).map(Math.round).join(", ")})`), cell) >= 4.5, `numbers on the scale's ${end} end`);
        }
    });

    test(`theme bridge (${mode}): a colour scale without colours runs over the heatmap's blues, a middle colour only from the app`, () => {
        const t = tokensOf(mode);
        assert.equal(t["--pk-scale-low"], t["--pk-heat-low"]);
        assert.equal(t["--pk-scale-high"], t["--pk-heat-high"]);
        assert.equal(t["--pk-scale-mid"], undefined, "two colours: pivotkit reads no middle colour");
        // not Excel's red, yellow and green of pivotkit 0.4 (#107)
        for (const red of ["#f8696b", "#c2413f"]) assert.ok(!Object.values(t).includes(red), red);
        const own = tokensOf(mode, { "--psu-pivot-heat-high": "#003b6f" });
        assert.equal(own["--pk-scale-high"], "#003b6f", "a corporate heatmap colour is the scale's too");
        const three = tokensOf(mode, { "--psu-pivot-scale-low": "#f8696b", "--psu-pivot-scale-mid": "#ffeb84", "--psu-pivot-scale-high": "#63be7b" });
        assert.deepEqual([three["--pk-scale-low"], three["--pk-scale-mid"], three["--pk-scale-high"]], ["#f8696b", "#ffeb84", "#63be7b"]);
    });

    test(`theme bridge (${mode}): font weights are pivotkit's four, an app's own win`, () => {
        const t = tokensOf(mode);
        assert.deepEqual(["normal", "medium", "strong", "bold"].map((w) => t[`--pk-weight-${w}`]), ["400", "500", "600", "700"]);
        assert.equal(tokensOf(mode, { "--psu-pivot-weight-strong": "500" })["--pk-weight-strong"], "500");
    });

    test(`theme bridge (${mode}): every token has a value without a corporate stylesheet, except the font`, () => {
        // pivotkit's own mix of the origin's ring sits on the same element (#485)
        const t = tokensOf(mode, { ...PK_GUIDE_MIX[0], ...(mode === "dark" ? PK_GUIDE_MIX[1] : {}) });
        for (const [name, value] of Object.entries(t)) {
            if (name === "--pk-font") assert.equal(value, undefined, "pivotkit inherits the page's font");
            else if (name === "--pk-scale-mid") assert.equal(value, undefined, "a two-colour scale");
            else if (name === "--pk-chart-axis") assert.equal(value, undefined, "without an app's value pivotkit draws the axis in its grey, or in an own border colour");
            else if (name === "--pk-chart-tile-text" || name === "--pk-chart-tile-contrast") assert.equal(value, undefined, "without an app's value a tile keeps its colour");
            else if (name === "--pk-chart-tile-size") assert.equal(value, undefined, "without an app's value the labels follow pivotkit's --pk-chart-text-size");
            else assert.ok(value && !value.includes("var("), `${name}: ${value}`);
        }
    });

    test(`theme bridge (${mode}): corporate values on :root win, --psu-pivot-* over --psu-chart-*`, () => {
        const chart = tokensOf(mode, { "--psu-chart-accent": "#f28c28", "--psu-chart-1": "#003b6f", "--psu-chart-text": "#1f2430" });
        assert.equal(chart["--pk-accent"], "#f28c28");
        assert.equal(chart["--pk-focus"], "#f28c28");
        assert.equal(chart["--pk-chart-1"], "#003b6f");
        assert.equal(chart["--pk-chart-2"], tokensOf(mode)["--pk-chart-2"], "positions without a property keep theirs");
        assert.equal(chart["--pk-text"], "#1f2430");
        // the highlight and the drop zone are tinted with the corporate accent
        assert.match(chart["--pk-accent-soft"], /^color-mix\(in srgb, #f28c28 \d+%, #[0-9a-f]{6}\)$/);
        assert.match(chart["--pk-drop"], /#f28c28/);
        const pivot = tokensOf(mode, { "--psu-chart-accent": "#f28c28", "--psu-pivot-accent": "#003b6f", "--psu-pivot-accent-soft": "#eeeeee" });
        assert.equal(pivot["--pk-accent"], "#003b6f");
        assert.equal(pivot["--pk-accent-soft"], "#eeeeee");
        assert.equal(tokensOf(mode, { "--psu-pivot-font": "Arial" })["--pk-font"], "Arial");
    });
}

// pivotkit-react's own values (styles.css, the same in 0.8.1 and 0.9.0) for the tokens the bridge
// maps without changing them: the tabs and buttons as pivotkit derives them. Where the module's
// packages are installed (CI's pivot step), the test reads them from the installed styles.css
// instead, so a new pivotkit version that changes one fails there.
const PK_ROOT = {
    "--pk-tab-bg": "transparent",
    "--pk-tab-text": "var(--pk-muted)",
    "--pk-tab-selected-bg": "var(--pk-surface)",
    "--pk-tab-selected-text": "var(--pk-accent)",
    "--pk-icon-button-text": "var(--pk-muted)",
    "--pk-icon-button-hover-bg": "var(--pk-surface-3)",
    "--pk-button-border": "var(--pk-border)",
    "--pk-button-border-hover": "var(--pk-border-strong)",
    "--pk-primary-bg": "var(--pk-accent)",
    "--pk-primary-text": "var(--pk-accent-text)",
    "--pk-primary-hover-bg": "color-mix(in srgb, var(--pk-accent) 88%, var(--pk-text))",
};
const pkStylesUrl = new URL("../../modules/PowerShellUniversal.Component.Pivot/node_modules/pivotkit-react/dist/styles.css", import.meta.url);
function pkDeclarations(index) {
    if (!existsSync(pkStylesUrl)) return index ? {} : PK_ROOT;
    // the first block that sets --pk-chart-1 is the light root, the second the dark one
    const blocks = [...readFileSync(pkStylesUrl, "utf8").matchAll(/\{([^{}]*--pk-chart-1:[^{}]*)\}/g)].map((m) => m[1]);
    return Object.fromEntries([...blocks[index].matchAll(/(--pk-[a-z0-9-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
}

// what the module sets otherwise than pivotkit, each on purpose
const OTHER_THAN_PIVOTKIT = {
    "--pk-text": "see-through like the other modules' text, the same on the report's ground",
    "--pk-muted": "see-through like the other modules' text, the same on the report's ground",
    "--pk-guide-dim": "PSU's neutral black",
};

for (const [mode, index] of [["light", 0], ["dark", 1]]) {
    test(`theme bridge (${mode}): every default is pivotkit's own, but for the named ones`, { skip: existsSync(pkStylesUrl) ? false : "the pivot module's packages are not installed" }, () => {
        const pk = { ...pkDeclarations(0), ...(index ? pkDeclarations(1) : {}) };
        const t = tokensOf(mode, pk);
        const differs = Object.keys(t).filter((name) => t[name] !== (pk[name] && substitute(pk[name], {}, { ...pk, ...t }, new Set())));
        assert.deepEqual(differs.sort(), Object.keys(OTHER_THAN_PIVOTKIT).sort());
    });

    test(`theme bridge (${mode}): what the report shares with the other modules has their value`, () => {
        const t = tokensOf(mode);
        const light = defaultsOf(BASE_VALUES, ":root", "--psu-default-");
        const shared = mode === "dark" ? { ...light, ...defaultsOf(BASE_VALUES, ':root[data-theme="dark"]', "--psu-default-") } : light;
        const same = { surface: "background", "surface-2": "surface", "surface-3": "surface-hover", text: "text", muted: "muted", border: "border", "border-strong": "border-strong", "input-border": "border-field", accent: "accent", "accent-text": "on-accent", "zone-columns": "orange-text", "zone-values": "green-text", radius: "radius", "radius-sm": "radius", "font-size": "font-size", "weight-strong": "weight-strong" };
        for (const [token, name] of Object.entries(same)) assert.equal(t[`--pk-${token}`], shared[name], `--pk-${token} is --psu-default-${name}`);
    });
}

const PART_TOKENS = ["tab-bg", "tab-text", "tab-selected-bg", "tab-selected-text", "icon-button-text", "icon-button-hover-bg", "button-border", "button-border-hover", "primary-bg", "primary-text", "primary-hover-bg"];

// pivotkit-react's tokens of the reworked field area and table header (eizedev/pivotkit#920), as
// pivotkit's main has them: the zone colours per mode, the rest derived from the general tokens, the
// type icons neutral. pivotkit-react 0.10 has none of them but the chart's reference lines; once the
// installed one has the zone colours, the test reads it instead.
const PK_ZONES = [
    {
        "--pk-type-string": "var(--pk-muted)",
        "--pk-type-number": "var(--pk-muted)",
        "--pk-type-date": "var(--pk-muted)",
        "--pk-type-boolean": "var(--pk-muted)",
        "--pk-zone-rows": "#1771be",
        "--pk-zone-columns": "#9a5700",
        "--pk-zone-values": "#0b785c",
        "--pk-zone-filters": "var(--pk-muted)",
        "--pk-zone-tint": "16%",
        "--pk-zone-tint-base": "var(--pk-surface)",
        "--pk-control-icon": "var(--pk-muted)",
        "--pk-sort-arrow": "var(--pk-accent)",
        "--pk-sort-arrow-rest": "var(--pk-muted)",
        "--pk-field-hover": "var(--pk-surface)",
        "--pk-chart-reference": "var(--pk-muted)",
    },
    { "--pk-zone-rows": "#71b7ff", "--pk-zone-columns": "#ffbc82", "--pk-zone-values": "#2fb08c", "--pk-chart-reference": "var(--pk-muted)" },
];
const ZONE_TOKENS = Object.keys(PK_ZONES[0]);

// pivotkit-react's treemap label tokens (styles.css), the same in both modes. It sets no text colour and no
// contrast: a tile keeps its colour and its text is light or dark
const TILE_OWN = ["--pk-chart-tile-text", "--pk-chart-tile-contrast"];
const PK_TILES = {
    "--pk-chart-tile-size": "var(--pk-chart-text-size)",
    "--pk-chart-tile-weight": "var(--pk-weight-strong)",
    "--pk-chart-tile-padding": "8px",
    "--pk-chart-text-size": "var(--pk-small)",
    "--pk-small": "max(14px, 0.93em)",
};
const pkZones = (index) => (existsSync(pkStylesUrl) && pkDeclarations(0)["--pk-zone-rows"] ? pkDeclarations(index) : PK_ZONES[index]);

for (const [mode, index] of [["light", 0], ["dark", 1]]) {
    test(`theme bridge (${mode}): zone colours, type icons, chip controls, sort arrow, field hover and reference lines are pivotkit's without an app's value, --psu-pivot-* sets each (#137, pivotkit#920)`, () => {
        const t = tokensOf(mode);
        const pk = { ...pkZones(0), ...(index ? pkZones(1) : {}) };
        // pivotkit's values, its derivations resolved over the bridge's general tokens
        const general = Object.fromEntries(Object.entries(t).filter(([n]) => !ZONE_TOKENS.includes(n)));
        for (const name of ZONE_TOKENS) {
            assert.ok(pk[name], `pivotkit-react has ${name}`);
            assert.equal(t[name], substitute(pk[name], {}, general, new Set()), `${name} as pivotkit has it`);
            assert.equal(tokensOf(mode, { [name.replace("--pk-", "--psu-pivot-")]: "#123456" })[name], "#123456", name.replace("--pk-", "--psu-pivot-"));
        }
        // the type icons follow the muted text, also a corporate one
        assert.equal(tokensOf(mode, { "--psu-chart-muted": "#4a5263" })["--pk-type-number"], "#4a5263");
    });

    test(`theme bridge (${mode}): a treemap's label tokens are pivotkit's without an app's value, --psu-pivot-chart-tile-* sets each (#256)`, () => {
        // the installed styles.css where the module's packages are there
        const pk = existsSync(pkStylesUrl) ? pkDeclarations(0) : PK_TILES;
        // pivotkit's own declarations sit on the same element: they fill what the bridge leaves to them
        const t = tokensOf(mode, pk);
        for (const name of Object.keys(PK_TILES).filter((n) => n.startsWith("--pk-chart-tile-"))) {
            assert.equal(t[name], substitute(pk[name], {}, { ...pk, ...t }, new Set()), `${name} as pivotkit has it`);
        }
        for (const name of TILE_OWN) assert.equal(t[name], undefined, `${name}: none, as in pivotkit`);
        for (const name of [...TILE_OWN, ...Object.keys(PK_TILES).filter((n) => n.startsWith("--pk-chart-tile-"))]) {
            assert.equal(tokensOf(mode, { ...pk, [name.replace("--pk-", "--psu-pivot-")]: "#123456" })[name], "#123456", name.replace("--pk-", "--psu-pivot-"));
        }
        assert.equal(tokensOf(mode, { ...pk, "--psu-pivot-weight-strong": "700" })["--pk-chart-tile-weight"], "700", "the labels' weight follows --psu-pivot-weight-strong");
    });

    test(`theme bridge (${mode}): each zone colour 4.5:1 on PSU's zone section, the values colour also on the grand total's header; 3:1 on its own fill; the chip controls 3:1 on every fill`, () => {
        const t = tokensOf(mode);
        const base = parseColor(t["--pk-zone-tint-base"]);
        const share = Number.parseFloat(t["--pk-zone-tint"]) / 100;
        for (const zone of ["rows", "columns", "values"]) {
            const colour = parseColor(t[`--pk-zone-${zone}`]);
            // the field names in the table's header take their zone's colour; only the values' names sit on the grand total
            for (const surface of zone === "values" ? ["--pk-surface-2", "--pk-total-strong"] : ["--pk-surface-2"]) {
                assert.ok(contrastRatio(colour, parseColor(t[surface])) >= 4.5, `${zone} on ${surface}`);
            }
            // the fill: an opaque mix of the zone's colour into the base (pivotkit-react's .pk-zone-fill)
            const fill = `rgb(${colour.map((v, i) => Math.round(v * share + base[i] * (1 - share))).join(", ")})`;
            assert.ok(contrastRatio(colour, parseColor(fill)) >= 3, `${zone} on its fill`);
            assert.ok(contrastRatio(over(t["--pk-control-icon"], fill), parseColor(fill)) >= 3, `chip controls on the ${zone} fill`);
        }
    });

    test(`theme bridge (${mode}): tabs and buttons follow the bridge as pivotkit derives them, --psu-pivot-* sets each (#137)`, () => {
        const t = tokensOf(mode);
        const pkRoot = { ...pkDeclarations(0), ...(index ? pkDeclarations(1) : {}) };
        // pivotkit's derivation, resolved over the bridge's general tokens
        const general = Object.fromEntries(Object.entries(t).filter(([n]) => !PART_TOKENS.some((p) => n === `--pk-${p}`)));
        for (const part of PART_TOKENS) {
            const name = `--pk-${part}`;
            assert.ok(pkRoot[name], `pivotkit-react has ${name}`);
            const expected = substitute(pkRoot[name], {}, general, new Set());
            assert.equal(t[name], expected, `${name} as pivotkit derives it`);
            assert.equal(tokensOf(mode, { [`--psu-pivot-${part}`]: "#123456" })[name], "#123456", `--psu-pivot-${part}`);
        }
        // a corporate accent reaches the selected tab and the primary button through the bridge
        const corporate = tokensOf(mode, { "--psu-pivot-accent": "#003b6f" });
        assert.equal(corporate["--pk-tab-selected-text"], "#003b6f");
        assert.equal(corporate["--pk-primary-bg"], "#003b6f");
        // a primary button of its own: its hover follows it, not the accent
        assert.match(tokensOf(mode, { "--psu-pivot-primary-bg": "#005500" })["--pk-primary-hover-bg"], /^color-mix\(in srgb, #005500 /);
    });
}

// pivotkit-react's tokens of the help "How do I…?" (theming.md, pivotkit#919), light and dark's own;
// where the installed pivotkit-react has them, the test reads its styles.css instead
const PK_HELP = [
    {
        "--pk-help-button-text": "var(--pk-accent)",
        "--pk-help-button-border": "var(--pk-accent)",
        "--pk-help-button-bg": "var(--pk-surface)",
        "--pk-help-all-text": "var(--pk-accent)",
        "--pk-help-all-count-bg": "var(--pk-surface-2)",
        "--pk-guide-ring": "#b54a00",
        "--pk-guide-width": "3px",
        "--pk-guide-card-bg": "var(--pk-surface-raised)",
        "--pk-guide-card-border": "#b54a00",
        "--pk-guide-card-text": "var(--pk-text)",
        "--pk-guide-arrow": "14px",
        "--pk-guide-origin": "color-mix(in srgb, var(--pk-guide-ring) var(--pk-guide-origin-mix), var(--pk-surface))",
        "--pk-guide-origin-offset": "3px",
        "--pk-guide-dim": "rgb(10 14 22 / 0.3)"
    },
    { "--pk-guide-ring": "#ffa65c", "--pk-guide-card-border": "#ffa65c", "--pk-guide-dim": "rgb(0 0 0 / 0.5)" }
];
const HELP_TOKENS = Object.keys(PK_HELP[0]);
// how much of the guide ring the origin's ring keeps (pivotkit#1444): pivotkit's per mode, not bridged
const PK_GUIDE_MIX = [{ "--pk-guide-origin-mix": "80%" }, { "--pk-guide-origin-mix": "60%" }];
const pkHelp = (index) => (existsSync(pkStylesUrl) && pkDeclarations(0)["--pk-guide-origin-mix"] ? pkDeclarations(index) : { ...PK_HELP[index], ...PK_GUIDE_MIX[index] });

// color-mix(in srgb, <colour> <share>%, <colour>) as the browser mixes it
function mixed(value) {
    const m = /^color-mix\(in srgb, (#[0-9a-f]{6}) ([\d.]+)%, (#[0-9a-f]{6})\)$/i.exec(value);
    assert.ok(m, `a mix of two colours: ${value}`);
    const [a, b] = [parseColor(m[1]), parseColor(m[3])];
    return a.map((v, i) => Math.round(v * (m[2] / 100) + b[i] * (1 - m[2] / 100)));
}

for (const [mode, index] of [["light", 0], ["dark", 1]]) {
    test(`theme bridge (${mode}): the help's tokens are pivotkit's without an app's value, the dim PSU's black; --psu-pivot-* sets each (#283, #485)`, () => {
        const pk = { ...pkHelp(0), ...(index ? pkHelp(1) : {}) };
        // pivotkit's own declarations sit on the same element: they fill what the bridge leaves to them
        // (the origin ring's mix)
        const t = tokensOf(mode, pk);
        const general = Object.fromEntries(Object.entries(t).filter(([n]) => !HELP_TOKENS.includes(n) || n === "--pk-guide-ring"));
        for (const name of HELP_TOKENS) {
            assert.ok(pk[name], `pivotkit-react has ${name}`);
            if (name !== "--pk-guide-dim") assert.equal(t[name], substitute(pk[name], {}, { ...pk, ...general }, new Set()), `${name} as pivotkit has it`);
            assert.equal(tokensOf(mode, { ...pk, [name.replace("--pk-", "--psu-pivot-")]: "#123456" })[name], "#123456", name.replace("--pk-", "--psu-pivot-"));
        }
        assert.match(t["--pk-guide-dim"], /^rgba\(0, 0, 0, 0\.\d\)$/, "neutral black, as PSU's greys");
        // a data bar's room from its cell's edges: pivotkit's 3px, an app's own wins
        assert.equal(t["--pk-bar-inset"], "3px");
        assert.equal(tokensOf(mode, { "--psu-pivot-bar-inset": "0px" })["--pk-bar-inset"], "0px");
        // an app's own ring takes the card's frame along, and the origin's ring as pivotkit's paler mix of it
        const ring = tokensOf(mode, { ...pk, "--psu-pivot-guide-ring": "#7a1fa2" });
        assert.equal(ring["--pk-guide-card-border"], "#7a1fa2");
        assert.equal(ring["--pk-guide-origin"], `color-mix(in srgb, #7a1fa2 ${pk["--pk-guide-origin-mix"]}, ${ring["--pk-surface"]})`);
    });

    test(`theme bridge (${mode}): Show me's ring 3:1 on every surface and apart from the focus ring, the origin's paler ring 3:1 on the surfaces it stands on; the card's text 4.5:1, the help's button 4.5:1 (#283, #485)`, () => {
        const t = tokensOf(mode, { ...pkHelp(0), ...(index ? pkHelp(1) : {}) });
        for (const surface of ["--pk-surface", "--pk-surface-2", "--pk-surface-3", "--pk-surface-raised", "--pk-accent-soft", "--pk-note"]) {
            assert.ok(contrastRatio(parseColor(t["--pk-guide-ring"]), parseColor(t[surface])) >= 3, `ring on ${surface}`);
        }
        assert.notEqual(t["--pk-guide-ring"], t["--pk-focus"]);
        // pivotkit's rule (pivotkit#1444): outside the control, on the panel's surfaces, never a zone's fill
        const origin = mixed(t["--pk-guide-origin"]);
        assert.notDeepEqual(origin, parseColor(t["--pk-guide-ring"]), "paler than the marked control's ring");
        for (const surface of ["--pk-surface", "--pk-surface-2", "--pk-surface-3", "--pk-surface-raised"]) {
            assert.ok(contrastRatio(origin, parseColor(t[surface])) >= 3, `origin ring on ${surface}`);
        }
        const card = parseColor(t["--pk-guide-card-bg"]);
        assert.ok(contrastRatio(over(t["--pk-guide-card-text"], t["--pk-guide-card-bg"]), card) >= 4.5, "card text");
        assert.ok(contrastRatio(parseColor(t["--pk-guide-card-border"]), card) >= 3, "card frame and step count");
        assert.ok(contrastRatio(parseColor(t["--pk-help-button-text"]), parseColor(t["--pk-help-button-bg"])) >= 4.5, "help button");
        assert.ok(contrastRatio(parseColor(t["--pk-help-all-text"]), parseColor(t["--pk-surface-raised"])) >= 4.5, "All questions");
    });
}

test("theme bridge: every colour, weight, radius, font size, spacing and size is a token; the literals live in the --psu-default-* blocks", () => {
    const source = css.replace(/\/\*[\s\S]*?\*\//g, "");
    const literal = /#[0-9a-f]{3,8}\b|\brgba?\(|\bcolor-mix\(|\b\d+(?:\.\d+)?(?:px|r?em)\b|^\s*font-weight:\s*\d|^\s*opacity:\s*[\d.]/im;
    for (const rule of source.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
        for (const line of rule[2].split(";").map((l) => l.trim()).filter(Boolean)) {
            const [property] = line.split(":");
            // token blocks: --psu-default-* literals; the bridge maps tokens to tokens
            if (property.startsWith("--psu-default-") || property.startsWith("--pk-") || property.startsWith("--psu-corporate-")) continue;
            // a hairline's width stays a literal, as in pivotkit; spacing and sizes are tokens there too (#446)
            if (/^border(-bottom)?$/.test(property) && /^\S+:\s*1px solid var\(--[a-z0-9-]+\)$/.test(line)) continue;
            assert.doesNotMatch(line, literal, `${rule[1].trim()}: ${line}`);
        }
    }
    // the bridge's mixes are tokens built from tokens, never a colour of their own
    for (const [name, value] of Object.entries(declarations(LIGHT))) {
        if (name.startsWith("--pk-") || name.startsWith("--psu-corporate-")) assert.doesNotMatch(value, /#[0-9a-f]{3,8}\b|rgba?\(/i, name);
    }
});

test("theme bridge: dark values go on pivotkit's data-pk-theme, never on the page's data-theme (an export reads the light theme)", () => {
    const selectors = [...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim());
    assert.ok(selectors.includes(DARK));
    for (const selector of selectors) assert.doesNotMatch(selector, /data-theme/, selector);
    // the documented corporate stylesheets write each mode for the page (ECharts) and for the report's theme
    const docCss = [...themesDoc.matchAll(/```css\n([\s\S]*?)```/g)].map((m) => m[1]).join("\n");
    const blocks = [...docCss.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((sel) => sel.includes(":root"));
    assert.ok(blocks.length >= 4, "themes.md shows stylesheets per mode");
    for (const selector of blocks) {
        const mode = /dark/.test(selector) ? "dark" : "light";
        assert.ok(selector.includes(`.ud-pivot-report [data-pk-theme="${mode}"]`), selector);
    }
    // and so does the one-line example for New-UDHtml
    for (const style of themesDoc.matchAll(/<style>([^<]*)<\/style>/g)) {
        for (const m of style[1].matchAll(/([^{}]+)\{/g)) {
            const sel = m[1].trim();
            assert.ok(sel.includes(`.ud-pivot-report [data-pk-theme="${/dark/.test(sel) ? "dark" : "light"}"]`), sel);
        }
    }
});

test("theme bridge: docs/pivot/theme-properties.md lists every property the bridge reads, with its fallbacks and defaults", () => {
    const rows = docRows();
    assert.deepEqual([...new Set(rows.flatMap((r) => [...r.names, ...r.fallbacks]))].sort(), publicNames());
    for (const row of rows) {
        for (const name of row.names) {
            // the property changes at least one token in both modes
            const changed = (mode, page) => {
                const base = tokensOf(mode);
                const t = tokensOf(mode, page);
                return tokenNames(element(mode)).filter((n) => t[n] !== base[n] && t[n] === "#123456");
            };
            for (const mode of ["light", "dark"]) {
                const tokens = changed(mode, { [name]: "#123456" });
                assert.ok(tokens.length, `${name} sets no token in ${mode}`);
                // each documented fallback reaches the same token when the property itself is not set
                for (const fallback of row.fallbacks) {
                    assert.ok(changed(mode, { [fallback]: "#123456" }).some((n) => tokens.includes(n)), `${name} falls back to ${fallback} (${mode})`);
                }
                const expected = mode === "light" ? row.light : row.dark;
                if (expected !== undefined) {
                    assert.equal(tokensOf(mode)[tokens[0]], expected, `default of ${name} (${mode})`);
                }
            }
        }
    }
});

test("dataLoadEvent: what -OnDataLoad sends - who, how much and the note codes, never a value of the file", () => {
    const columns = Array.from({ length: mod.EVENT_COLUMNS + 5 }, (_, i) => ({ name: `C${i}`, type: "number" }));
    columns[0] = { name: "x".repeat(mod.EVENT_TEXT_LENGTH + 10), type: "string" };
    columns[1] = { name: "Team\r\nINFO forged line\u202e", type: "string" };
    const out = mod.dataLoadEvent({
        cause: "load",
        source: { id: "tickets.csv#0123456789abcdef", name: "tickets.csv" },
        file: { name: "tickets.csv", size: 1234, type: "text/csv" },
        sheet: null,
        rows: 240,
        columns,
        notes: [{ code: "ENCODING", params: { encoding: "utf-8" }, message: "Read as UTF-8." }, { code: "SEPARATOR", params: { separator: ";" }, message: "x" }],
        // anything else pivotkit may add later stays in the browser
        data: [[1, 2, 3]]
    });
    assert.deepEqual(Object.keys(out), ["cause", "source", "file", "pasted", "sheet", "rows", "columnCount", "columns", "notes"]);
    assert.equal(out.cause, "load");
    assert.deepEqual(out.file, { name: "tickets.csv", size: 1234, type: "text/csv" });
    assert.equal(out.pasted, false);
    assert.equal(out.rows, 240);
    assert.equal(out.columnCount, mod.EVENT_COLUMNS + 5);
    assert.equal(out.columns.length, mod.EVENT_COLUMNS);
    assert.equal(out.columns[0].name.length, mod.EVENT_TEXT_LENGTH);
    // no line breaks or direction characters from the file reach the server's log
    assert.equal(out.columns[1].name, "Team  INFO forged line ");
    assert.equal(mod.dataLoadEvent({ file: { name: "a\nb.csv", size: 1, type: "text/csv" } }).file.name, "a b.csv");
    assert.deepEqual(out.notes, ["ENCODING", "SEPARATOR"]);
    assert.ok(!JSON.stringify(out).includes("utf-8"), "no note parameters (they quote the file)");
    // pasted data: pivotkit names it like a file and marks it file.pasted; the event says so in a key of its own
    const paste = mod.dataLoadEvent({ cause: "load", file: { name: "Eingefügte Daten", size: 42, type: "text/plain", pasted: true } });
    assert.equal(paste.pasted, true);
    assert.deepEqual(paste.file, { name: "Eingefügte Daten", size: 42, type: "text/plain" });
    // Undo, Redo and a report drawn again bring the same pasted data back: still pasted
    assert.equal(mod.dataLoadEvent({ cause: "restore", file: { name: "Pasted data", size: 1, type: "text/plain", pasted: true } }).pasted, true);
    assert.equal(mod.dataLoadEvent({ cause: "load", file: { name: "Pasted data", size: 1, type: "text/plain", pasted: "yes" } }).pasted, false);
    // the app's data again: no file
    const back = mod.dataLoadEvent({ cause: "original", source: { id: "tickets" }, file: null, sheet: null, rows: 10, columns: [], notes: [] });
    assert.equal(back.file, null);
    assert.equal(back.pasted, false);
    assert.deepEqual(back.source, { id: "tickets", name: null });
    // a report mounted again shows the file it had: reported as such
    assert.equal(mod.dataLoadEvent({ cause: "restore", file: { name: "t.csv", size: 1, type: "text/csv" } }).cause, "restore");
    // anything else is not trusted
    assert.equal(mod.dataLoadEvent({ cause: "<img>" }).cause, null);
    assert.equal(mod.dataLoadEvent(null).rows, 0);
    assert.equal(mod.dataLoadEvent(null).pasted, false);
});

test("import worker: its address is the bundle's, with the file name replaced and PSU's query kept", async () => {
    const w = await import("../../modules/PowerShellUniversal.Component.Pivot/Components/importWorker.js");
    const bundle = "https://psu.example.com/api/internal/javascript/index.0123abcd.bundle.js?dashboardId=12";
    const origin = "https://psu.example.com";
    assert.equal(w.workerUrlOf(bundle, "import-worker.0.12.1.ff00.js", origin), "https://psu.example.com/api/internal/javascript/import-worker.0.12.1.ff00.js?dashboardId=12");
    // only a module bundle's address of the page's origin: anything else gives no worker (pivotkit
    // then reads on the page)
    for (const bad of [null, "", "not a url", "https://psu.example.com/app/3f0d01ed.bundle.js", "https://psu.example.com/index.js", "https://cdn.example.net/x/index.0123abcd.bundle.js"]) {
        assert.equal(w.workerUrlOf(bad, "import-worker.0.12.1.ff00.js", origin), null, String(bad));
    }
    assert.equal(w.workerUrlOf(bundle, "", origin), null);
    assert.equal(w.workerUrlOf(bundle, "import-worker.0.12.1.ff00.js", "https://other.example.com"), null);
    // the script element: the one running, else a module bundle of the page; PSU's own bundles do not count
    const script = (src) => ({ src });
    assert.equal(w.bundleScriptOf({ currentScript: script(bundle), scripts: [] }), bundle);
    assert.equal(w.bundleScriptOf({ currentScript: null, scripts: [script("https://psu.example.com/app/3f0d01ed.bundle.js"), script(bundle)] }), bundle);
    assert.equal(w.bundleScriptOf({ currentScript: null, scripts: [script("https://psu.example.com/app/3f0d01ed.bundle.js")] }), null);
    assert.equal(w.bundleScriptOf(undefined), null);
    assert.equal(w.importWorkerOf(null), undefined);
});

test("outsideView: pivotkit's limits for views from outside; withoutBareLink drops #pivot= only (#105, #116)", () => {
    const limits = { filters: 50, json: 1000000 };
    const filters = Array.from({ length: 51 }, (_, i) => ({ field: "Team", type: "in", items: [`t${i}`] }));
    const cut = mod.outsideView({ rows: ["Team"], filters }, limits);
    assert.equal(cut.filters.length, 50);
    assert.deepEqual(cut.filters[49], filters[49]);
    const small = { rows: ["Team"], filters: filters.slice(0, 3) };
    assert.equal(mod.outsideView(small, limits), small);
    // larger than json: nothing, never a part of it
    assert.equal(mod.outsideView({ rows: ["x".repeat(200)] }, { filters: 50, json: 100 }), undefined);
    for (const bad of [undefined, null, "view", [1]]) assert.equal(mod.outsideView(bad, limits), undefined);
    assert.equal(mod.withoutBareLink("#pivot=1.abc"), "");
    assert.equal(mod.withoutBareLink("#/a?x=1&pivot=1.abc&pivot-t=e30"), "#/a?x=1&pivot-t=e30");
    assert.equal(mod.withoutBareLink("#pivot-t=e30"), "#pivot-t=e30");
});

// ---- New-UDPivotReport -Uri -Source: the server's rows as text -----------------------------------

test("recordsOf: the server's columnar answer, as pivotkit-core's encode takes it; nothing else", () => {
    const text = '{"columns":["Name","Cpu"],"types":["string","number"],"rowCount":2,"withheld":["Owner"],"data":[["a","b"],[1,2]]}';
    const r = mod.recordsOf(text);
    assert.deepEqual(r.table, { columns: ["Name", "Cpu"], types: ["string", "number"], data: [["a", "b"], [1, 2]] });
    assert.deepEqual(r.withheld, ["Owner"]);
    assert.equal(r.rowCount, 2);
    // without types pivotkit finds them itself
    assert.deepEqual(mod.recordsOf('{"columns":["A"],"data":[[1]]}').table, { columns: ["A"], data: [[1]] });
    for (const bad of [undefined, null, "", "{", "[]", '{"columns":["A"]}', '{"columns":["A"],"data":[[1],[2]]}', '{"columns":[1],"data":[[1]]}', '{"columns":["A"],"data":[1]}', '{"columns":["A"],"types":["string","number"],"data":[[1]]}']) {
        assert.equal(mod.recordsOf(bad), undefined, String(bad));
    }
});

test("viewFieldsOf and withheldFieldsOf: which fields of a view the server did not hand out", () => {
    const view = {
        rows: ["Team"], cols: ["Region"], values: [{ field: "Hours", agg: "sum" }, { field: "Month of Created", agg: "count" }],
        filters: [{ field: "owner", type: "in", items: ["kim"] }], sort: [{ field: "Team", by: "label" }],
        derived: [{ name: "Month of Created", field: "Created", by: "month" }]
    };
    assert.deepEqual(mod.viewFieldsOf(view), ["Team", "Region", "Hours", "owner", "Created"]);
    // without case, as pivotkit matches fields; a derived field's own name is no field of the data
    assert.deepEqual(mod.withheldFieldsOf(view, ["Owner", "Created", "Nobody"]), ["owner", "Created"]);
    assert.deepEqual(mod.withheldFieldsOf(view, []), []);
    assert.deepEqual(mod.withheldFieldsOf(undefined, ["Owner"]), []);
});

test("problemOf and problemText: what the reader reads when the server gave no rows", () => {
    assert.equal(mod.problemOf(undefined), undefined);
    assert.equal(mod.problemOf({ kind: "nonsense" }).kind, "serverError");
    const notAllowed = mod.problemOf({ kind: "notAllowed", fields: ["Team", 3, "Owner"], requestId: "r-1" });
    assert.deepEqual(notAllowed.fields, ["Team", "Owner"]);
    const en = mod.problemText(notAllowed, "en-US");
    assert.match(en.text, /Team, Owner/);
    assert.match(en.text, /operator/);
    assert.match(en.reference, /r-1/);
    assert.match(mod.problemText(mod.problemOf({ kind: "signIn" }), "en-US").text, /[Ss]ign in again/);
    assert.match(mod.problemText(mod.problemOf({ kind: "signIn" }), "de-DE").text, /erneut an/);
    assert.match(mod.problemText(mod.problemOf({ kind: "busy", retryAfter: 7 }), "en-US").text, /7 seconds/);
    assert.match(mod.problemText(mod.problemOf({ kind: "busy" }), "en-US").text, /in a moment/);
    // a name with "$" stays as written: a text replacement would read "$&" as a pattern
    assert.match(mod.problemText(mod.problemOf({ kind: "notAllowed", fields: ["Cost $&", "A$'B"] }), "en-US").text, /Cost \$&, A\$'B/);
    assert.match(mod.withheldText(["Price $$"], "en-US"), /needs Price \$\$,/);
    // the server's "too many rows" message as it is, the module's own words without one
    assert.match(mod.problemText(mod.problemOf({ kind: "tooLarge", detail: "this source has too many rows to open here (60,000, the limit is 50,000)" }), "en-US").text, /60,000, the limit is 50,000/);
    assert.match(mod.problemText(mod.problemOf({ kind: "tooLarge" }), "de-DE").text, /zu viele Zeilen/);
    for (const kind of ["signIn", "notAllowed", "notSetUp", "badLink", "noData", "tooLarge", "busy", "unreachable", "serverError"]) {
        for (const locale of ["en-US", "de-DE"]) {
            const t = mod.problemText(mod.problemOf({ kind }), locale);
            assert.ok(t.title && t.text, `${kind} ${locale}`);
        }
    }
});

test("withheldText: names the fields and that the operator decides", () => {
    assert.match(mod.withheldText(["Owner"], "en-US"), /Owner.*operator/s);
    assert.match(mod.withheldText(["Owner", "Team"], "de-DE"), /Owner, Team.*Betreiber/s);
});

test("parseView and outsideView keep pivotkit 0.9's chart types and high and low points", () => {
    for (const type of ["combo", "treemap"]) {
        const view = { rows: ["Month"], values: [{ field: "A", agg: "sum" }, { field: "B", agg: "sum" }], display: "chart", chart: { type, referenceLines: { extremes: true } } };
        assert.deepEqual(mod.outsideView(mod.parseView(JSON.stringify(view)), { json: 100000, filters: 16 }), view);
    }
});
