// Tests for the Perspective module's pure helpers. Run: node --test "tests/js/*.test.js"
import { test } from "node:test";
import assert from "node:assert/strict";

const mod = await import("../../modules/PowerShellUniversal.Component.Perspective/Components/prepare.js");

test("prepareRows: original column names, types for every column, dates as dates", () => {
    const rows = [
        { id: 1, created: "2026-11-06T18:00:00.0000000+01:00", day: "2026-11-06", team: "Network", ok: true, lead: 1.5 },
        { id: 2, created: "2026-11-05T09:30:00.0000000+01:00", day: "2026-11-05", team: "Server", ok: false, lead: 3 }
    ];
    const p = mod.prepareRows(rows, ["Id", "Created", "Day", "Team", "OK", "Lead"]);
    assert.deepEqual(p.columns, ["Id", "Created", "Day", "Team", "OK", "Lead"]);
    assert.deepEqual(p.schema, { Id: "integer", Created: "datetime", Day: "date", Team: "string", OK: "boolean", Lead: "float" });
    assert.equal(p.rows[0].Created, Date.parse("2026-11-06T18:00:00.0000000+01:00"));
    assert.equal(p.rows[0].Day, Date.UTC(2026, 10, 6));
});

test("viewerConfig: names resolved, sort and filter parsed, -Config wins", () => {
    const keys = ["Team", "Priority", "Id"];
    const c = mod.viewerConfig({ groupBy: ["team"], splitBy: "PRIORITY", sort: ["id desc"], filter: ["team == Network", "Id > 5"], aggregates: { id: "count" }, config: { plugin: "Y Bar" } }, keys, "dark", { Team: "string", Priority: "string", Id: "integer" });
    assert.deepEqual(c.group_by, ["Team"]);
    assert.deepEqual(c.split_by, ["Priority"]);
    assert.deepEqual(c.sort, [["Id", "desc"]]);
    assert.deepEqual(c.filter, [["Team", "==", "Network"], ["Id", ">", 5]]);
    assert.deepEqual(c.aggregates, { Id: "count" });
    assert.equal(c.theme, "Pro Dark");
    assert.equal(c.plugin, "Y Bar");
});

test("prepareRows: whole numbers beyond 32 bit are floats, empty and mixed columns are text", () => {
    const p = mod.prepareRows([{ bytes: 3000000000, small: 7, none: null, mixed: 1 }, { bytes: 1, small: 8, none: null, mixed: "a" }], ["Bytes", "Small", "None", "Mixed"]);
    assert.equal(p.schema.Bytes, "float", "3e9 does not fit Perspective's int32");
    assert.equal(p.schema.Small, "integer");
    assert.equal(p.schema.None, "string");
    assert.equal(p.schema.Mixed, "string");
    assert.equal(p.rows[0].Mixed, "1", "numbers in a text column become text");
});

test("viewerConfig: names with spaces, values of the column's type, lists, problems reported", () => {
    const keys = ["Lead Hours", "Code", "Team"];
    const schema = { "Lead Hours": "float", Code: "string", Team: "string" };
    const problems = [];
    const c = mod.viewerConfig({ sort: ["lead hours desc"], filter: ["Lead Hours > 5", "Code == 007", "Team in Network, Server", "Nope == 1", "Team contains 'Net'"] }, keys, "light", schema, problems);
    assert.deepEqual(c.sort, [["Lead Hours", "desc"]]);
    assert.deepEqual(c.filter, [["Lead Hours", ">", 5], ["Code", "==", "007"], ["Team", "in", ["Network", "Server"]], ["Team", "contains", "Net"]]);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /Nope == 1/);
});

test("viewerConfig: wrong value types, unknown names and malformed sorts are reported and left out", () => {
    const keys = ["Id", "Open", "Team", "Team Lead"];
    const schema = { Id: "integer", Open: "boolean", Team: "string", "Team Lead": "string" };
    const problems = [];
    const c = mod.viewerConfig({
        columns: ["Id", "Nope", "ratio"],
        groupBy: "team",
        sort: ["Team Leadx desc", "Id descending", "Id DESC"],
        filter: ["Id > abc", "Id == ", "Id == 0x10", "Id in 1, 2", "Open == maybe", "Open == $false"],
        aggregates: { Nope: "sum" },
        config: { expressions: { ratio: '"Id" / 2' } }
    }, keys, "light", schema, problems);
    assert.deepEqual(c.columns, ["Id", "ratio"], "unknown names are left out, expression columns stay");
    assert.deepEqual(c.aggregates, {});
    assert.deepEqual(c.group_by, ["Team"]);
    assert.deepEqual(c.sort, [["Id", "desc"]]);
    assert.deepEqual(c.filter, [["Id", "in", [1, 2]], ["Open", "==", false]]);
    const text = problems.join("\n");
    for (const expected of [/-Columns "Nope"/, /-Aggregates "Nope"/, /-Sort "Team Leadx desc"/, /-Sort "Id descending"/, /-Filter "Id > abc"/, /-Filter "Id == "/, /-Filter "Id == 0x10"/, /-Filter "Open == maybe"/]) {
        assert.match(text, expected);
    }
    assert.doesNotMatch(text, /ratio/, "expression columns from -Config are known");
    assert.equal(problems.length, 8);
});

test("-Filter takes expression columns of -Config, with values of the type the table gives them", async () => {
    const keys = ["Hours", "Team"];
    const schema = { Hours: "float", Team: "string" };
    // answers like Perspective's Table.validate_expressions: types for the valid ones, errors for the others
    const table = { validate_expressions: async () => ({ expression_schema: { double: "float", label: "string" }, errors: { broken: {} } }) };
    const props = {
        filter: ["double > 7", "Double <= 7.5", "label == 007", "broken == 1", "double == abc"],
        config: { expressions: { double: '"Hours" * 2', label: 'upper("Team")', broken: '"Nope" + 1' } }
    };
    const types = await mod.columnTypes(table, props, schema);
    assert.deepEqual(types, { Hours: "float", Team: "string", double: "float", label: "string" });
    const problems = [];
    const c = mod.viewerConfig(props, keys, "light", types, problems);
    assert.deepEqual(c.filter, [["double", ">", 7], ["double", "<=", 7.5], ["label", "==", "007"], ["broken", "==", "1"]]);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /^-Filter "double == abc": "abc" is not a number \(column double is float\)/);
});

test("columnTypes: the data's types win, and the table is asked only for a filter with expressions", async () => {
    const schema = { Hours: "integer" };
    const expressions = { Hours: "'text'" };
    const table = { validate_expressions: async () => ({ expression_schema: { Hours: "string" }, errors: {} }) };
    assert.deepEqual(await mod.columnTypes(table, { filter: "Hours > 1", config: { expressions } }, schema), schema);
    // no table: asking it would throw
    assert.equal(await mod.columnTypes(null, { config: { expressions } }, schema), schema);
    assert.equal(await mod.columnTypes(null, { filter: "Hours > 1", config: { plugin: "Y Bar" } }, schema), schema);
});

test("toolbar labels: -Labels replaces single labels, keys without regard to case", () => {
    assert.deepEqual(mod.toolbarLabels(undefined), mod.LABELS);
    // PSU camelCases hashtable keys; a German app passes its own words
    const de = mod.toolbarLabels({ editview: "Ansicht bearbeiten", Chart: "Diagramm", unknown: "x", table: "  " });
    assert.equal(de.editView, "Ansicht bearbeiten");
    assert.equal(de.chart, "Diagramm");
    assert.equal(de.table, mod.LABELS.table, "an empty label keeps the default");
    assert.equal(Object.keys(de).length, Object.keys(mod.LABELS).length, "unknown keys are ignored");
});

test("Table/Chart switch: back to the table, or to the chart the reader used last", () => {
    assert.equal(mod.switchTarget("table", "Y Bar"), "Datagrid");
    assert.equal(mod.switchTarget("table", "Datagrid"), null, "already the table");
    assert.equal(mod.switchTarget("chart", "Datagrid"), "Y Bar", "default chart");
    assert.equal(mod.switchTarget("chart", "Datagrid", undefined, "Y Line"), "Y Line", "-ChartPlugin");
    assert.equal(mod.switchTarget("chart", "Datagrid", "Treemap", "Y Line"), "Treemap", "the reader's last chart wins");
    assert.equal(mod.switchTarget("chart", "X Bar", "Treemap"), null, "already a chart");
    assert.equal(mod.isChartPlugin("Datagrid"), false);
    assert.equal(mod.isChartPlugin("Heatmap"), true);
});
