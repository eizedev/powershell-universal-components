// The Gantt module's own logic, apart from SVAR: dates, tasks and links, summaries, the roadmap, what an
// edit changed and how it is taken back, the scales, and the export with its JSON Schema.
// Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import Ajv from "ajv";
import { datesAs, datesOf, daysOf, endAfter, isoWeek, parseDate, parseEnd, rangeText } from "../../modules/PowerShellUniversal.Component.Gantt/Components/dates.js";
import { firstUnloaded, roadmapTasks, taskPayload, toTasks, visibleIds } from "../../modules/PowerShellUniversal.Component.Gantt/Components/tasks.js";
import { drawnLinks, givenOf } from "../../modules/PowerShellUniversal.Component.Gantt/Components/given.js";
import { summaryProgress } from "../../modules/PowerShellUniversal.Component.Gantt/Components/phases.js";
import { changedIds, changeReport } from "../../modules/PowerShellUniversal.Component.Gantt/Components/changes.js";
import { fitScale, highlightTime, holidayMap, holidayNames, namedScale, usableScales, zoomLevels } from "../../modules/PowerShellUniversal.Component.Gantt/Components/scales.js";
import { exportFile, SCHEMA } from "../../modules/PowerShellUniversal.Component.Gantt/Components/exportPlan.js";
import { linkedSides, positionOf, titlePlace, withLevels } from "../../modules/PowerShellUniversal.Component.Gantt/Components/timeline.js";
import { brokenTasks, closesCircle, dependencies, isBroken } from "../../modules/PowerShellUniversal.Component.Gantt/Components/links.js";
import { changesOf, formOf, namesOf, linkChanges } from "../../modules/PowerShellUniversal.Component.Gantt/Components/formValues.js";
import { saveForm } from "../../modules/PowerShellUniversal.Component.Gantt/Components/saveForm.js";
import { createPlan } from "../../modules/PowerShellUniversal.Component.Gantt/Components/plan.js";
import { labelsOf } from "../../modules/PowerShellUniversal.Component.Gantt/Components/labels.js";

const TYPES = [{ name: "work", label: "Work", slot: 1 }, { name: "test", label: "Test", slot: 2 }];
const ROWS = [
    { id: "p", title: "Phase", kind: "summary" },
    { id: "a", title: "Build", parent: "p", start: "2027-01-04", end: "2027-01-15", progress: 100, type: "work", fields: { owner: "Kim" }, details: [{ label: "Note", kind: "text", value: "=1+1" }] },
    { id: "b", title: "Check", parent: "p", start: "2027-01-18", end: "2027-01-22", progress: 0, type: "test", dependsOn: ["a"], details: [{ label: "Ticket", kind: "links", items: [{ text: "CHG1", url: "/c/1" }] }] },
    { id: "m", title: "Done", start: "2027-01-22", dependsOn: "b" }
];
const plan = () => toTasks(ROWS, TYPES);
const toLinks = (links, rows, tasks) => drawnLinks(givenOf(links, rows), tasks);
const byId = (tasks, id) => tasks.find((t) => t.id === id);

test("a whole day ends with its last day, for people and in SVAR's exclusive ends", () => {
    assert.equal(+parseEnd("2027-01-15"), +new Date(2027, 0, 16));
    assert.deepEqual(datesOf({ start: new Date(2027, 0, 4), end: new Date(2027, 0, 16) }), { start: "2027-01-04", end: "2027-01-15" });
    assert.deepEqual(datesOf({ start: new Date(2027, 0, 4, 8), end: new Date(2027, 0, 4, 9, 30) }), { start: "2027-01-04T08:00:00", end: "2027-01-04T09:30:00" });
});

test("dates are read as written: an offset is not applied, and a day that does not exist is none", () => {
    assert.equal(+parseDate("2027-01-04T08:00:00+05:00"), +new Date(2027, 0, 4, 8));
    assert.equal(parseDate("2027-02-31"), null);
    assert.equal(parseDate("04.01.2027"), null);
});

test("days count across a clock change, and a milestone or a time of day has none", () => {
    assert.equal(daysOf({ start: "2027-03-01", end: "2027-03-31" }), 31);
    assert.equal(daysOf({ start: "2027-03-01", end: null }), null);
    assert.equal(daysOf({ start: "2027-03-01T08:00:00", end: "2027-03-01T09:00:00" }), null);
});

test("weeks follow ISO 8601 at a year's turn", () => {
    assert.deepEqual([new Date(2026, 11, 31), new Date(2027, 0, 3), new Date(2027, 0, 4)].map(isoWeek), [53, 53, 1]);
});

test("a single day and a milestone show one date", () => {
    assert.equal(rangeText({ start: "a", end: "a" }, (x) => x), "a");
    assert.equal(rangeText({ start: "a", end: null }, (x) => x), "a");
    assert.equal(rangeText({ start: "a", end: "b" }, (x) => x), "a – b");
});

test("rows become tasks: kinds, types and a milestone's place", () => {
    const tasks = plan();
    assert.deepEqual(tasks.map((t) => [t.id, t.type, t.parent, t.slot]), [["p", "summary", 0, 0], ["a", "task", "p", 1], ["b", "task", "p", 2], ["m", "milestone", 0, 0]]);
    assert.deepEqual(datesOf(byId(tasks, "m")), { start: "2027-01-22", end: null });
});

test("rows that name each other as parent, twice the same id or a parent that is missing do no harm", () => {
    const day = { start: "2027-01-04", end: "2027-01-05" };
    const tasks = toTasks([{ id: "a", parent: "b", ...day }, { id: "b", parent: "a", ...day }, { id: "a", ...day }, { id: "c", parent: "gone", ...day }, { id: "", ...day }, null, "x"], []);
    assert.deepEqual(tasks.map((t) => t.id), ["a", "b", "c"]);
    assert.ok(tasks.some((t) => t.parent === 0 && t.id !== "c"), "the ring is opened");
    assert.equal(byId(tasks, "c").parent, 0);
});

test("a summary without dates spans its tasks, also in the roadmap; one with dates keeps them", () => {
    const tasks = toTasks([
        { id: "p", title: "Phase", kind: "summary" }, { id: "q", title: "Part", parent: "p", kind: "summary" },
        { id: "a", parent: "q", start: "2027-01-04", end: "2027-01-05" }, { id: "b", parent: "p", start: "2027-01-08", end: "2027-01-09" },
        { id: "own", kind: "summary", start: "2027-02-01", end: "2027-02-28" }, { id: "c", parent: "own", start: "2027-03-01", end: "2027-03-02" },
        { id: "none", kind: "summary" }, { id: "lost", parent: "none" }
    ], []);
    const dates = (list) => Object.fromEntries(list.map((t) => [t.id, Object.values(datesOf(t))]));
    assert.deepEqual(dates(roadmapTasks(tasks, 1)), { p: ["2027-01-04", "2027-01-09"], own: ["2027-02-01", "2027-02-28"] });
    assert.deepEqual(dates(tasks).q, ["2027-01-04", "2027-01-05"]);
    assert.ok(!tasks.some((t) => ["none", "lost"].includes(t.id)));
});

test("a summary takes the progress of its tasks by their length, unless it has one", () => {
    // 12 days done, 5 days not
    assert.equal(byId(plan(), "p").progress, 71);
    const own = toTasks([{ ...ROWS[0], progress: 10 }, ...ROWS.slice(1)], TYPES);
    assert.equal(byId(own, "p").progress, 10);
    assert.equal(taskPayload(byId(own, "p")).progress, 10);
    assert.equal(taskPayload(byId(plan(), "p")).progress, null, "PowerShell gets none, so a script does not save it");
    assert.equal(summaryProgress(toTasks([ROWS[0], { id: "m", parent: "p", start: "2027-01-04" }], [])).size, 0);
});

test("links come from -Links and DependsOn, each once and only between tasks of the plan", () => {
    const links = toLinks([{ source: "a", target: "b", type: "FinishToStart" }, { source: "a", target: "m", type: "starttostart" }, { source: "a", target: "gone" }, { source: "a", target: "a" }], ROWS, plan());
    assert.deepEqual(links.map((l) => [l.source, l.target, l.type]), [["a", "b", "e2s"], ["a", "m", "s2s"], ["b", "m", "e2s"]]);
});

test("ids with the sign that joins them keep their dependencies apart", () => {
    const tasks = toTasks(["a", "a>b", "b>c", "c"].map((id) => ({ id, title: id, start: "2027-01-04", end: "2027-01-05" })), []);
    const links = toLinks([{ source: "a>b", target: "c" }, { source: "a", target: "b>c" }], [], tasks);
    assert.deepEqual(links.map((l) => [l.id, l.source, l.target]), [["a>b>c>FinishToStart", "a>b", "c"], ["a>b>c>FinishToStart+", "a", "b>c"]]);
});

test("a search keeps the branch above a match and the tasks below it; a type filter hides its type", () => {
    const tasks = plan();
    assert.deepEqual([...visibleIds(tasks, "chg1", new Set())].sort(), ["b", "p"]);
    assert.deepEqual([...visibleIds(tasks, "phase", new Set())].sort(), ["a", "b", "p"]);
    assert.deepEqual([...visibleIds(tasks, "", new Set(["work"]))].sort(), ["b", "m", "p"]);
    assert.equal(visibleIds(tasks, "", new Set()), null);
});

test("the roadmap shows the top levels only, and keeps what a branch is", () => {
    const top = roadmapTasks(plan(), 1);
    assert.deepEqual(top.map((t) => [t.id, t.type, t.kind]), [["p", "task", "summary"], ["m", "milestone", "milestone"]]);
    assert.equal(roadmapTasks(plan(), 2).length, 4);
});

const edited = (tasks, id, part) => tasks.map((t) => (t.id === id ? { ...t, ...part } : t));

test("one report per edit names what the reader did, the values before and every changed task", () => {
    const before = plan();
    const moved = edited(before, "a", { start: new Date(2027, 0, 5), end: new Date(2027, 0, 17) });
    const report = changeReport(before, moved, "a");
    assert.equal(report.change, "move");
    assert.deepEqual([report.start, report.end, report.old.start, report.old.end], ["2027-01-05", "2027-01-16", "2027-01-04", "2027-01-15"]);
    assert.deepEqual(report.changes.map((c) => c.id), ["a"]);
    assert.equal(changeReport(before, edited(before, "a", { end: new Date(2027, 0, 20) }), "a").change, "resize");
    assert.equal(changeReport(before, edited(before, "a", { progress: 50 }), "a").change, "progress");
    assert.equal(changeReport(before, edited(before, "a", { text: "New" }), "a").change, "edit");
    assert.equal(changeReport(before, [before[0], before[2], before[1], before[3]], "a").change, "order");
    assert.equal(changeReport(before, before, "a"), null);
});

test("a branch that got shorter with a deleted task is among what goes back", () => {
    const long = edited(plan(), "p", { start: new Date(2027, 0, 4), end: new Date(2027, 0, 23) });
    const without = edited(long, "p", { start: new Date(2027, 0, 18) }).filter((t) => t.id !== "a");
    assert.deepEqual(changedIds(long, without), ["p"]);
});

test("the finest scale that shows the whole plan is taken", () => {
    const levels = zoomLevels("en-GB", labelsOf("en-GB"), false);
    const name = (days, width) => levels[fitScale({ from: new Date(2027, 0, 1), to: new Date(2027, 0, 1 + days) }, width, levels).level].name;
    assert.deepEqual([name(20, 1000), name(120, 1000), name(700, 1500), name(5000, 1000)], ["day", "week", "month", "year"]);
    assert.ok(!levels.some((l) => l.name === "hour"));
});

test("a plan that fits fills the width with whole cells", () => {
    const levels = zoomLevels("en-GB", labelsOf("en-GB"), true);
    const range = (from, to) => ({ from: new Date(...from), to: new Date(...to) });
    const cells = (name, r, width = 1000) => {
        const { level, cellWidth } = namedScale(name, r, width, levels);
        assert.equal(levels[level].name, name.toLowerCase());
        const count = Math.ceil(width / cellWidth - 1e-3);
        assert.ok(count * cellWidth >= width && count * cellWidth - width < 1, `${name}: ${cellWidth}`);
        return count;
    };
    // one empty cell on each side
    assert.equal(cells("Day", range([2027, 2, 1], [2027, 2, 22])), 23);
    assert.equal(cells("Day", range([2027, 2, 20], [2027, 3, 10])), 23, "over a change of the clocks");
    // Wednesday to Tuesday touches two weeks, Monday to Monday one
    assert.equal(cells("Week", range([2027, 2, 3], [2027, 2, 9]), 400), 4);
    assert.equal(cells("Week", range([2027, 2, 1], [2027, 2, 8]), 400), 3);
    assert.equal(cells("Month", range([2026, 11, 31], [2027, 1, 2]), 400), 5);
    assert.equal(cells("Quarter", range([2026, 11, 31], [2027, 3, 2])), 5);
    assert.equal(cells("Hour", range([2027, 2, 1, 8], [2027, 2, 1, 16, 30])), 12, "cells no wider than their limit");
    assert.equal(namedScale("Day", range([2027, 2, 1], [2028, 2, 1]), 1000, levels).cellWidth, 57, "a longer plan scrolls");
    assert.equal(namedScale("Decade", null, 1000, levels), null);
    assert.ok(fitScale(null, 1000, levels).cellWidth > 0);
});

test("weekends and holidays are marked in days and hours only", () => {
    const named = holidayNames(holidayMap(["2026-12-25", "2026-12-26", "2026-12-31", "2027-01-01"].map((date, i) => ({ date, text: ["Break", "Break", "", "New Year"][i] })), parseDate));
    assert.deepEqual(named.map((h) => [h.date.getDate(), h.text]), [[25, "Break"], [1, "New Year"]], "days in a row have their name once");
    const mark = highlightTime({ weekend: true, holidays: holidayMap([{ date: "2027-01-06", text: "x" }, { date: "nonsense" }], parseDate) });
    assert.deepEqual([mark(new Date(2027, 0, 9), "day"), mark(new Date(2027, 0, 6), "hour"), mark(new Date(2027, 0, 5), "day"), mark(new Date(2027, 0, 9), "month")], ["udgt-weekend", "udgt-holiday", "", ""]);
    assert.equal(highlightTime({ weekend: false, holidays: new Map() }), undefined);
});

test("a line outside the chart's range is not drawn", () => {
    const scales = { start: new Date(2027, 0, 1), end: new Date(2027, 1, 1), lengthUnit: "day", diff: (a, b) => (a - b) / 86400000 };
    assert.equal(positionOf(new Date(2027, 0, 3), { _scales: scales, cellWidth: 10 }), 20);
    assert.equal(positionOf(new Date(2028, 0, 3), { _scales: scales, cellWidth: 10 }), null);
});

// ---- export ---------------------------------------------------------------------------------------
const schema = JSON.parse(readFileSync(new URL("../../docs/gantt/plan-1.schema.json", import.meta.url), "utf8"));
const validate = new Ajv({ strict: true, allowUnionTypes: true, formats: { "date-time": /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/ } }).compile(schema);
const options = (part) => ({ locale: "en-GB", view: "plan", types: TYPES, labels: labelsOf("en-GB"), markers: [{ date: "2027-01-18", text: "Freeze" }], holidays: [], now: new Date(0), ...part });
const file = (format, tasks, part) => exportFile(format, tasks, toLinks([], ROWS, tasks), options(part));

test("a title stands in its bar, after it, or before it where the chart ends", () => {
    const size = { room: 10, gap: 20, width: 400 };
    const place = (bar, text) => titlePlace(bar, text, size);
    assert.equal(place({ $x: 0, $w: 100 }, 90), "");
    assert.equal(place({ $x: 100, $w: 50 }, 90), "udgt-outside");
    assert.equal(place({ $x: 300, $w: 50 }, 90), "udgt-outside udgt-before");
    assert.equal(place({ $x: 50, $w: 50 }, 390), "udgt-outside", "no room on either side");
    assert.equal(place({ $x: 0, $w: 100, type: "milestone" }, 20), "udgt-outside");
    const links = [{ source: "a", target: "b", type: "e2s" }, { source: "b", target: "c", type: "s2e" }];
    assert.deepEqual(["a", "b", "c"].map((id) => linkedSides(id, links)), [{ start: false, end: true }, { start: true, end: false }, { start: false, end: true }]);
});

test("the JSON follows the published schema, with a plan, a filtered one and an empty one", () => {
    assert.equal(schema.$id, SCHEMA);
    for (const tasks of [plan(), plan().slice(1), []]) {
        const data = JSON.parse(file("json", tasks).data);
        assert.ok(validate(data), JSON.stringify(validate.errors));
    }
    const filtered = JSON.parse(file("json", plan().filter((t) => t.id !== "a")).data);
    assert.deepEqual(filtered.links.map((l) => l.target), ["m"], "a link to a hidden task leads nowhere");
    assert.equal(filtered.tasks[0].progress, 71);
});

test("the schema refuses what the export does not write", () => {
    const data = JSON.parse(file("json", plan()).data);
    assert.ok(!validate({ ...data, version: 2 }));
    assert.ok(!validate({ ...data, tasks: [{ ...data.tasks[1], start: "04.01.2027" }] }));
    assert.ok(!validate({ ...data, extra: 1 }));
});

test("a kind and a progress that are none do not reach a class or a style", () => {
    const [task] = toTasks([{ id: "x", title: "X", kind: '"><b>', start: "2027-01-04", end: "2027-01-05", progress: "50%;background:url(x)" }], []);
    assert.deepEqual([task.type, task.progress], ["task", 0]);
    assert.deepEqual([-5, 250].map((progress) => toTasks([{ id: "x", start: "2027-01-04", progress }], [])[0].progress), [0, 100]);
});

test("the CSV names the columns as the app does and guards formulas", () => {
    const rows = toTasks([{ id: "x", title: "=HYPERLINK(1)", start: "2027-01-04", end: "2027-01-05", fields: { owner: "+SUM(1)" } }], []);
    const { data, name } = file("csv", rows, { columns: [{ name: "Owner", label: "Who" }], fileName: "a/b" });
    assert.match(data, /,Who,/);
    assert.ok(!/(^|,)"?[=+]/m.test(data), data);
    assert.ok(!name.includes("/"));
});

/** SVAR's part of a plan, as far as plan.js uses it: actions run the interceptors, then change the tasks. */
function fakeSvar(tasks, links = []) {
    const [stops, listeners] = [new Map(), new Map()];
    const api = {
        getState: () => ({ links, selected: [] }), serialize: () => tasks, getTask: (id) => byId(tasks, id), on: (name, run) => listeners.set(name, run), emit: (name, data) => listeners.get(name)?.(data),
        intercept: (name, stop) => stops.set(name, [...(stops.get(name) ?? []), stop]),
        exec: (name, data) => {
            for (const stop of stops.get(name) ?? []) if (stop(data) === false) return;
            if (name === "update-task") Object.assign(byId(tasks, data.id), data.task);
            if (name === "delete-task") tasks.splice(tasks.findIndex((t) => t.id === data.id), 1);
            if (name === "provide-data") tasks.push(...data.data.tasks);
            if (name === "update-link") Object.assign(byId(links, data.id), data.link);
            if (name === "delete-link") links.splice(links.findIndex((l) => l.id === data.id), 1);
            if (name === "add-link") links.push({ ...data.link, id: data.id = data.link.id });
            listeners.get(name)?.(data);
        }
    };
    return api;
}
/** A plan on it, with the reports -OnChange got. */
function editable(tasks, links = [], context = {}) {
    const reports = [];
    const nothing = () => {};
    const latest = { current: { props: { onChange: (report) => { reports.push(report); return "[]"; } }, text: (key) => key, say: nothing, changed: nothing, known: nothing, select: nothing, reveal: nothing, began: nothing, refused: nothing, makeRoom: nothing, ended: nothing, loading: nothing, given: { links, waits: new Map() }, ...context } };
    const plan = createPlan(latest);
    const svar = fakeSvar(tasks, links.map((l) => ({ ...l })));
    plan.init(svar);
    // turns of the timers, not milliseconds: the plan's own timers of 0 come in between, however busy the computer is
    const settled = async () => { for (let turn = 0; turn < 10; turn++) await new Promise((done) => setTimeout(done, 0)); };
    return { plan, svar, latest, reports, settled };
}
const FAILED = JSON.stringify([{ type: "error", errorRecords: [{}] }]);

test("a task that widens its summary is reported, not the summary", async () => {
    const tasks = plan();
    Object.assign(byId(tasks, "p"), { start: new Date(2027, 0, 4), end: new Date(2027, 0, 23) });
    const { svar, reports, settled } = editable(tasks);
    svar.exec("update-task", { id: "b", task: { end: new Date(2027, 0, 30) } });
    // SVAR widens the summary in an action of its own, still within the reader's
    svar.exec("update-task", { id: "p", task: { end: new Date(2027, 0, 30) }, eventSource: "update-task" });
    await settled();
    assert.deepEqual(reports.map((r) => [r.change, r.id, r.changes.map((c) => c.id)]), [["resize", "b", ["b", "p"]]]);
});

test("a task keeps its day when it becomes a milestone, and back", async () => {
    const tasks = plan().map((t) => ({ ...t, parent: 0 }));
    const { svar, reports, settled } = editable(tasks);
    for (const type of ["milestone", "task"]) {
        svar.exec("update-task", { id: "a", task: { type } });
        await settled();
    }
    assert.deepEqual(reports.map((r) => [r.kind, r.start, r.end]), [["milestone", "2027-01-04", null], ["task", "2027-01-04", "2027-01-04"]]);
    const time = { type: "milestone", start: new Date(2027, 0, 4, 9) };
    assert.deepEqual(datesOf({ type: "task", ...datesAs("task", time) }), { start: "2027-01-04T09:00:00", end: "2027-01-04T10:00:00" });
});

test("a task with tasks below it stays a summary", async () => {
    const tasks = plan();
    byId(tasks, "a").parent = byId(tasks, "b").id;
    const { svar, reports, settled } = editable(tasks);
    svar.exec("update-task", { id: "b", task: { type: "milestone" } });
    await settled();
    assert.equal(byId(tasks, "b").type === "milestone", false);
    assert.deepEqual(reports, []);
});

/**
 * A plan whose scripts answer when the test says so (`calls[n].done(answer)`); a plan taken back is the
 * chart's plan from then on. `outcomes` gets what the chart is told at the end of each save.
 */
function answered(tasks, props = {}) {
    const [calls, outcomes, refused] = [[], [], []];
    const handlers = Object.fromEntries(["onChange", "onCreate", "onDelete", "onLinkChange"].map((name) => [name, (payload) => new Promise((done, lost) => calls.push({ name, payload, done, lost }))]));
    const chart = editable(tasks, [], {
        props: { ...handlers, confirmDelete: false, ...props }, removed: () => {}, refused: () => refused.push(true), convert: (children) => toTasks(children, TYPES),
        ended: ({ before, ...outcome }) => {
            outcomes.push(outcome);
            if (!before) return;
            tasks.splice(0, tasks.length, ...before.tasks);
            chart.latest.current.given = before.given;
            chart.plan.resume({});
        }
    });
    return { ...chart, calls, outcomes, refused, tasks };
}
const OK = "[]";
const flat = () => toTasks(ROWS.map((r) => ({ ...r, parent: null, dependsOn: [] })), TYPES);

test("nothing changes without the handler that saves it", async () => {
    const links = [{ id: "l", source: "a", target: "b", type: "e2s" }];
    const asked = [];
    const context = { props: {}, ask: () => asked.push("ask"), askNew: () => asked.push("new"), edit: () => asked.push("edit") };
    const { svar, reports, settled } = editable(flat(), links, context);
    const seen = () => JSON.stringify([svar.serialize(), svar.getState().links]);
    const before = seen();
    for (const [action, data] of [
        ["update-task", { id: "a", task: { text: "New" } }], ["move-task", { id: "a", mode: "down" }], ["indent-task", { id: "b", mode: true }], ["delete-task", { id: "a" }],
        ["add-task", { target: "a" }], ["copy-task", { id: "a", target: "a" }], ["show-editor", { id: "a" }],
        ["add-link", { link: { source: "b", target: "m", type: "e2s" } }], ["update-link", { id: "l", link: { type: "s2s" } }], ["delete-link", { id: "l" }]
    ]) svar.exec(action, data);
    await settled();
    assert.deepEqual([seen(), asked, reports], [before, [], []]);
});

test("a dependency that closes a circle is not drawn, and the reader learns why", () => {
    const said = [];
    const { svar } = editable(flat(), [{ id: "l", source: "a", target: "b", type: "e2s" }], { props: { onLinkChange: () => OK }, say: (text) => said.push(text) });
    svar.exec("add-link", { link: { source: "b", target: "a", type: "e2s" } });
    assert.deepEqual([svar.getState().links.length, said], [1, ["linkCircle"]]);
    // the task between them stands in a phase nobody opened
    const hidden = editable(flat(), [{ id: "k", source: "a", target: "later", type: "e2s" }, { id: "l", source: "later", target: "b", type: "e2s" }], { props: { onLinkChange: () => OK }, say: (text) => said.push(text) });
    hidden.svar.exec("add-link", { link: { source: "b", target: "a", type: "e2s" } });
    assert.equal(said.length, 2);
});

test("a change is not taken for saved when PSU did not run the script", async () => {
    const { svar, calls, tasks, outcomes, settled } = answered(flat());
    svar.exec("update-task", { id: "a", task: { text: "First" } });
    await settled();
    calls[0].done("{}");
    await settled();
    assert.equal(outcomes[0].saved, false);
    assert.equal(byId(tasks, "a").text, "Build");
});

test("while a change is saved no other one begins, and a failed one goes back", async () => {
    const { svar, plan: chart, calls, refused, tasks, outcomes, settled } = answered(flat());
    const text = (id, value) => svar.exec("update-task", { id, task: { text: value } });
    text("a", "First");
    await settled();
    text("a", "Second");
    text("b", "Other");
    svar.exec("update-task", { id: "b", task: { start: new Date(2027, 0, 19) }, inProgress: true });
    svar.exec("delete-task", { id: "b" });
    chart.add();
    assert.equal(await chart.create({}, true), "savingWait");
    await settled();
    assert.deepEqual([calls.map((c) => c.name), refused.length, byId(tasks, "a").text, byId(tasks, "b").text], [["onChange"], 6, "First", "Check"]);
    calls[0].done(FAILED);
    await settled();
    assert.deepEqual([byId(tasks, "a").text, outcomes], ["Build", [{ message: "saveFailed", unknown: false, saved: false, created: undefined, deleted: false }]]);
    text("a", "Third");
    await settled();
    calls[1].done(OK);
    await settled();
    assert.deepEqual([byId(tasks, "a").text, outcomes[1]], ["Third", { message: "", unknown: false, saved: true, created: undefined, deleted: false }]);
});

test("an answer that never came is not taken for saved, and the reader learns it", async () => {
    for (const [props, message] of [[{}, "saveUnknown reloadPage"], [{ loadTasks: () => {} }, "saveUnknown"]]) {
        const { svar, calls, tasks, outcomes, settled } = answered(flat(), props);
        svar.exec("update-task", { id: "a", task: { text: "First" } });
        await settled();
        calls[0].lost(new Error("offline"));
        await settled();
        assert.deepEqual([byId(tasks, "a").text, outcomes], ["Build", [{ message, unknown: true, saved: false, created: undefined, deleted: false }]]);
    }
});

test("the save goes over to the chart PSU mounts, which takes a failed one back", async () => {
    const [old, now] = [answered(flat()), answered(flat())];
    old.svar.exec("update-task", { id: "a", task: { text: "Not saved" } });
    // in the same moment, before the script was called
    old.plan.settled();
    now.plan.adopt(old.plan.handOver());
    await now.settled();
    now.svar.exec("update-task", { id: "b", task: { text: "Too early" } });
    old.calls[0].done(FAILED);
    await now.settled();
    assert.deepEqual([old.outcomes.length, now.outcomes.map((o) => o.message), now.refused.length, now.calls.length], [0, ["saveFailed"], 1, 0]);
});

test("the steps of one action run in turn, and the first that fails ends them", async () => {
    const { plan: chart, svar, calls, outcomes, tasks, settled } = answered(flat());
    const saved = chart.run(() => {
        svar.exec("add-link", { link: { source: "a", target: "b", type: "e2s" } });
        svar.exec("update-task", { id: "b", task: { text: "New" } });
    }, true);
    await settled();
    assert.deepEqual(calls.map((c) => c.name), ["onLinkChange"]);
    calls[0].done(OK);
    await settled();
    assert.deepEqual(calls.map((c) => c.name), ["onLinkChange", "onChange"]);
    calls[1].done(FAILED);
    // the form shows the message, not the chart; the dependency is stored and stays
    assert.deepEqual([await saved, outcomes, byId(tasks, "b").text, chart.read().links.length], ["saveFailed", [{ message: "", unknown: false, saved: false, created: undefined, deleted: false }], "Check", 1]);
});

test("a delete is confirmed once its script has run", async () => {
    const { svar, calls, tasks, outcomes, settled } = answered(flat());
    for (const answer of [FAILED, OK]) {
        svar.exec("delete-task", { id: "b" });
        await settled();
        assert.equal(tasks.some((t) => t.id === "b"), false);
        calls.at(-1).done(answer);
        await settled();
    }
    assert.deepEqual(outcomes.map((o) => [o.message, o.deleted]), [["deleteFailed", false], ["", true]]);
    assert.equal(tasks.some((t) => t.id === "b"), false);
});

test("rows of a branch that come while a change is saved are in the plan after it failed", async () => {
    const tasks = toTasks([...ROWS.map((r) => ({ ...r, parent: null, dependsOn: [] })), { id: "lazy", title: "Site", start: "2027-01-04", end: "2027-01-08", hasChildren: true }], TYPES);
    const { svar, calls, settled } = answered(tasks, { loadChildren: () => Promise.resolve(JSON.stringify([{ id: "below", title: "Rack", start: "2027-01-05", end: "2027-01-06" }])) });
    svar.exec("update-task", { id: "a", task: { text: "First" } });
    await settled();
    svar.emit("request-data", { id: "lazy" });
    await settled();
    assert.equal(byId(tasks, "below"), undefined);
    calls[0].done(FAILED);
    await settled();
    assert.deepEqual([byId(tasks, "below")?.parent, byId(tasks, "a").text], ["lazy", "Build"]);
});

test("the scale makes room for a branch while the plan is still as it was", async () => {
    const seen = [];
    const [lazy, below] = [{ id: "lazy", title: "Site", start: "2027-01-04", end: "2027-01-08", hasChildren: true }, { id: "below", title: "Rack", start: "2027-01-05", end: "9999-12-31", dependsOn: ["b"] }];
    const { svar, plan: chart, settled } = editable(toTasks([...ROWS, lazy], TYPES), [], {
        props: { loadChildren: () => Promise.resolve(JSON.stringify([below])) }, convert: (rows) => toTasks(rows, TYPES),
        makeRoom: (tasks) => seen.push(tasks.map((t) => t.id), JSON.stringify(chart.read()))
    });
    const before = JSON.stringify(chart.read());
    svar.emit("request-data", { id: "lazy" });
    await settled();
    assert.deepEqual(seen, [["below"], before]);
    assert.ok(chart.read().links.some((l) => l.source === "b" && l.target === "below"));
});

test("a plan PSU did not load is no empty plan", async () => {
    const said = [];
    const { plan: chart, settled } = editable(flat(), [], { props: { loadTasks: () => Promise.resolve("{}") }, loading: (state) => said.push(state), loaded: () => said.push("loaded") });
    chart.load.loadTasks();
    await settled();
    assert.deepEqual(said, ["loading", "loadFailed"]);
});

test("the form learns whether its scripts ran, that its task is gone, and that its kind is fixed now", async () => {
    const tasks = flat();
    const answers = [FAILED, OK];
    const { plan: chart } = editable(tasks, [], { props: { onChange: () => answers.shift() } });
    const context = { text: (key) => key, types: TYPES, makeRoom: () => {} };
    const form = formOf(byId(tasks, "a"), chart.read(), true);
    const save = (part) => saveForm(chart, form, { ...form, ...part }, context);
    assert.equal(await save({ title: "Other" }), "saveFailed");
    assert.equal(await save({ title: "Another" }), "");
    assert.equal(await save({ links: [{ source: "gone", type: "e2s" }] }), "taskGone");
    byId(tasks, "b").parent = "a";
    assert.equal(await save({ title: "Other", kind: "milestone" }), "kindFixed");
    tasks.splice(tasks.findIndex((t) => t.id === "a"), 1);
    assert.equal(await save({ title: "Other" }), "taskGone");
});

test("the form offers and saves no dependency that closes a circle through a phase nobody opened", async () => {
    const tasks = flat();
    const { plan: chart } = editable(tasks, [{ source: "a", target: "later", type: "e2s" }, { source: "later", target: "b", type: "e2s" }], { props: { onLinkChange: () => OK, onChange: () => OK } });
    const form = formOf(byId(tasks, "a"), chart.read(), true);
    assert.equal(form.others.some((t) => t.id === "b"), false);
    const values = { ...form, title: "Other", links: [{ source: "b", type: "e2s" }] };
    assert.equal(await saveForm(chart, form, values, { text: (key) => key, types: TYPES, makeRoom: () => {} }), "linkCircle");
});

test("names of lines stand below each other where one would cover any of the others", () => {
    const at = (x, text) => ({ x, text });
    const lines = withLevels([at(0, "A long name of a line"), at(40, "Short"), at(110, "Third"), at(400, "Free")]);
    assert.deepEqual(lines.map((l) => l.level), [0, 1, 1, 0]);
});

test("a title that comes more than once is listed with those above it", () => {
    const names = namesOf([{ id: "1", text: "North" }, { id: "2", text: "Order", parent: "1" }, { id: "3", text: "Order", parent: 0 }, { id: "4", text: "Test", parent: "1" }]);
    assert.deepEqual([...names.values()], ["North", "North / Order", "Order", "Test"]);
});

test("a dependency that would close a circle is found, over any number of tasks", () => {
    const links = [{ source: "a", target: "b" }, { source: "b", target: "c" }];
    assert.deepEqual([closesCircle(links, "c", "a"), closesCircle(links, "a", "a"), closesCircle(links, "a", "c")], [true, true, false]);
});

test("a dependency is broken when the dates do not keep to it, by its kind", () => {
    const day = (from, to) => ({ type: "task", start: parseDate(from), end: parseEnd(to) });
    const first = day("2027-01-04", "2027-01-08");
    const second = day("2027-01-06", "2027-01-12");
    const broken = (type, a = first, b = second) => isBroken({ type }, a, b);
    assert.deepEqual(["e2s", "s2s", "e2e", "s2e"].map((type) => broken(type)), [true, false, false, false]);
    assert.deepEqual(["e2s", "s2s", "e2e", "s2e"].map((type) => broken(type, second, first)), [true, true, true, false]);
    // a milestone at the end of a day: a task may start on that day, not before it
    const milestone = { type: "milestone", start: parseEnd("2027-01-06") };
    assert.deepEqual([broken("e2s", milestone, first), broken("e2s", milestone, day("2027-01-07", "2027-01-08")), broken("e2s", first, milestone)], [true, false, true]);
});

test("a sign marks the task that starts before what it depends on, and goes when the dates fit again", async () => {
    const tasks = plan();
    const links = toLinks([], ROWS, tasks);
    const early = tasks.map((t) => (t.id === "b" ? { ...t, start: parseDate("2027-01-01"), end: parseEnd("2027-01-02") } : t));
    assert.deepEqual([...brokenTasks(tasks, links)], []);
    assert.deepEqual([...brokenTasks(early, links)], ["b"]);
    // an edit in the chart sets it, without a report of its own
    const { svar, reports, settled } = editable(tasks, links);
    svar.exec("update-task", { id: "b", task: { start: parseDate("2027-01-01"), end: parseEnd("2027-01-02") } });
    await settled();
    assert.deepEqual([byId(tasks, "b").broken, reports.length], [true, 1]);
    svar.exec("update-task", { id: "b", task: { start: parseDate("2027-02-01"), end: parseEnd("2027-02-02") } });
    await settled();
    assert.deepEqual([byId(tasks, "b").broken, reports.length], [false, 2]);
});

test("a table sorted by a column changes neither the place a script gets nor the plan", async () => {
    const tasks = flat();
    const messages = [];
    const { plan: chart, svar, reports, settled } = editable(tasks, [], { say: (message) => messages.push(message) });
    const own = chart.read().tasks.map((t) => t.id);
    svar.exec("sort-tasks", { key: "text", order: "desc" });
    tasks.reverse();
    // a branch loaded meanwhile stands below its parent
    tasks.unshift({ ...tasks[0], id: "new", parent: "a" });
    assert.deepEqual(chart.read().tasks.map((t) => t.id), own.flatMap((id) => (id === "a" ? ["a", "new"] : [id])));
    tasks.shift();
    svar.exec("update-task", { id: "a", task: { end: new Date(2027, 0, 20) } });
    await settled();
    assert.deepEqual(reports.map((r) => [r.change, r.index, r.old.index]), [["resize", own.indexOf("a"), own.indexOf("a")]]);
    svar.exec("move-task", { id: "a", mode: "up" });
    svar.exec("indent-task", { id: "a", mode: true });
    await settled();
    assert.deepEqual([messages, reports.length], [["sortedOrder", "sortedOrder"], 1]);
});

test("the third click on a column's head gives the plan's own order back", () => {
    const again = [];
    const tasks = flat();
    const { plan: chart, svar } = editable(tasks, [], { again: (plan) => again.push(plan.tasks.map((t) => t.id)) });
    const own = chart.read().tasks.map((t) => t.id);
    svar.exec("sort-tasks", { key: "text", order: "asc" });
    svar.exec("sort-tasks", { key: "text", order: "desc" });
    tasks.reverse();
    assert.deepEqual(chart.sorting(), [{ key: "text", order: "desc" }]);
    svar.exec("sort-tasks", { key: "text", order: "asc" });
    assert.deepEqual([chart.sorting(), again], [[], [own]]);
});

test("a phase whose tasks are not loaded is not moved, and a script learns that it has some", async () => {
    const rows = [{ id: "p", title: "Phase" }, { id: "x", title: "One", parent: "p", start: "2027-01-04", end: "2027-01-08" }, { id: "z", title: "Site", parent: "p", start: "2027-01-11", end: "2027-01-22", hasChildren: true }];
    const tasks = toTasks(rows, TYPES);
    byId(tasks, "p").data = [byId(tasks, "x"), byId(tasks, "z")];
    const messages = [];
    const { plan: chart, svar, calls, settled } = answered(tasks, {});
    const { svar: other } = editable(toTasks(rows, TYPES), [], { say: (message) => messages.push(message) });
    other.exec("drag-task", { id: "z", left: 5 });
    other.exec("drag-task", { id: "x", left: 5 });
    assert.deepEqual(messages, ["notLoaded"]);
    assert.equal(firstUnloaded(byId(tasks, "p")).id, "z", "also below the phase itself");
    svar.exec("update-task", { id: "z", task: { type: "milestone" } });
    assert.equal(formOf(byId(tasks, "z"), chart.read(), false).summed, true, "the form has no dates for it");
    svar.exec("delete-task", { id: "p" });
    await settled();
    assert.deepEqual(calls.map((c) => [c.name, c.payload.children, c.payload.notLoaded]), [["onDelete", ["x", "z"], ["z"]]]);
});

test("a new dependency gets an id that lasts, which no other one has", async () => {
    const { svar, plan: chart } = editable(flat(), [], { props: { onLinkChange: () => OK } });
    svar.exec("add-link", { link: { id: "temp://1", source: "a", target: "b", type: "e2s" } });
    svar.exec("update-link", { id: "a>b>FinishToStart", link: { type: "s2s" } });
    svar.exec("add-link", { link: { source: "a", target: "b", type: "e2s" } });
    assert.deepEqual(chart.read().links.map((l) => [l.id, l.type]), [["a>b>FinishToStart", "s2s"], ["a>b>FinishToStart+", "e2s"]]);
});

test("another start keeps the length of a task", () => {
    assert.equal(endAfter("2027-01-04", "2027-03-29", "2027-01-08"), "2027-04-02");
    assert.equal(endAfter("2027-01-04T08:00", "2027-01-05T09:30", "2027-01-04T10:00:00"), "2027-01-05T11:30:00");
    assert.deepEqual([endAfter("", "2027-01-05", "2027-01-06"), endAfter("2027-01-04", "2027-01-05", "")], ["2027-01-06", ""]);
});

test("the panel lists what a task depends on and what needs it", () => {
    const tasks = plan();
    const sides = dependencies("b", toLinks([], ROWS, tasks), (id) => byId(tasks, id));
    assert.deepEqual([sides.before, sides.after].map((side) => side.map((d) => [d.id, d.text, d.broken])), [[["a", "Build", false]], [["m", "Done", false]]]);
});

test("the form gives SVAR what the reader changed, and nothing else", () => {
    const tasks = plan();
    const links = toLinks([], ROWS, tasks);
    const form = formOf(byId(tasks, "b"), { tasks, links, given: { links, waits: new Map() } }, true);
    assert.equal(changesOf(form, { ...form }, TYPES), null);
    assert.deepEqual(linkChanges(form, { ...form }, links), []);
    // the task itself, its summary, and what already depends on it would close a circle
    assert.deepEqual(form.others.map((t) => t.id), ["a"]);
    const changed = changesOf(form, { ...form, title: "Test", type: "work", end: "2027-01-23", progress: "120" }, TYPES);
    assert.deepEqual(changed, { text: "Test", category: "work", slot: 1, start: new Date(2027, 0, 18), end: new Date(2027, 0, 24), progress: 100, derived: false });
    assert.deepEqual(changesOf(form, { ...form, kind: "milestone" }, TYPES), { type: "milestone", start: new Date(2027, 0, 19) });
    const other = { ...form, links: [{ source: "p", type: "s2s" }] };
    assert.deepEqual(linkChanges(form, other, links).map(([action, data]) => [action, data.link ?? data.id]),
        [["delete-link", links[0].id], ["add-link", { source: "p", target: "b", type: "s2s" }]]);
    // after a save that failed in part, only what is still missing
    assert.deepEqual(linkChanges(form, other, [{ id: "new", source: "p", target: "b", type: "s2s" }]), []);
});

test("a summary's form has no dates, and an emptied progress is that of its tasks again", () => {
    const tasks = plan();
    const form = formOf(byId(tasks, "p"), { tasks, links: [], given: { links: [], waits: new Map() } }, false);
    assert.equal(form.summed, true);
    assert.deepEqual(changesOf({ ...form, progress: 70 }, { ...form, progress: "" }, TYPES), { derived: true });
});

test("both languages have the same words", () => {
    const [en, de] = [labelsOf("en"), labelsOf("de")];
    assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
    for (const key of Object.keys(en)) assert.deepEqual((de[key].match(/\{\w+\}/g) || []).sort(), (en[key].match(/\{\w+\}/g) || []).sort(), key);
});

test("a very long plan has only the scales a browser can draw", () => {
    const scales = (end) => zoomLevels("en-GB", labelsOf("en-GB"), true, usableScales({ from: new Date(2027, 0, 1), to: new Date(end, 0, 1) })).map((l) => l.name);
    assert.deepEqual(scales(2037), ["year", "quarter", "month", "week", "day", "hour"]);
    assert.deepEqual(scales(2040), ["year", "quarter", "month", "week", "day"]);
    assert.deepEqual(scales(9999), ["year", "quarter", "month"]);
    assert.equal(usableScales(null), 6);
});

test("the years before 100 are no date", () => {
    assert.equal(parseDate("0001-01-01"), null);
    assert.equal(parseDate("0099-12-31T10:00:00"), null);
    assert.equal(parseDate("0100-01-01").getFullYear(), 100);
});

test("the build escapes the ids in the selectors of the installed SVAR, and stops when it finds others", () => {
    const require = createRequire(import.meta.url);
    const escapeIds = require("../../modules/PowerShellUniversal.Component.Gantt/escapeIds.cjs");
    for (const name of ["react-gantt", "react-grid"]) {
        const resourcePath = fileURLToPath(new URL(`../../modules/PowerShellUniversal.Component.Gantt/node_modules/@svar-ui/${name}/dist/index.es.js`, import.meta.url));
        assert.match(resourcePath, escapeIds.FILES);
        const code = readFileSync(resourcePath, "utf8");
        const escaped = escapeIds.call({ resourcePath }, code);
        // no selector with a value of its own is left, written in whatever way
        assert.equal(escaped.match(/\[data-[a-z-]+=["']?\$\{(?!CSS\.escape)/g), null);
        assert.throws(() => escapeIds.call({ resourcePath }, code.replace(/\[data-/, "[other-")), /check them and escapeIds\.cjs/);
    }
});

test("the module's own build has both loaders, and SVAR's stylesheets ask no other host", () => {
    const require = createRequire(import.meta.url);
    const { rules } = require("../../modules/PowerShellUniversal.Component.Gantt/webpack.config.js").module;
    const loads = (file) => rules.filter((r) => r.test?.test?.(file)).map((r) => String(r.use?.loader ?? r.use));
    const svar = fileURLToPath(new URL("../../modules/PowerShellUniversal.Component.Gantt/node_modules/@svar-ui/", import.meta.url));
    assert.ok(loads(`${svar}react-gantt/dist/index.es.js`).some((use) => use.endsWith("escapeIds.cjs")));
    const strip = require("../../modules/PowerShellUniversal.Component.Gantt/stripFontFaces.cjs");
    for (const name of ["react-gantt", "react-core"]) {
        const css = `${svar}${name}/dist/index.css`;
        assert.ok(loads(css).some((use) => use.endsWith("stripFontFaces.cjs")), css);
        assert.doesNotMatch(strip(readFileSync(css, "utf8")), /@font-face|url\(["']?https?:/);
    }
    assert.equal(strip('a{b:c}@font-face { src: url("https://x.test/f") }d{e:f}'), "a{b:c}d{e:f}");
});
