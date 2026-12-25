// The Gantt module's own logic, apart from SVAR: dates, tasks and links, summaries, the roadmap, what an
// edit changed and how it is taken back, the scales, and the export with its JSON Schema.
// Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Ajv from "ajv";
import { datesAs, datesOf, daysOf, isoWeek, parseDate, parseEnd, rangeText } from "../../modules/PowerShellUniversal.Component.Gantt/Components/dates.js";
import { roadmapTasks, summaryProgress, taskPayload, toLinks, toTasks, visibleIds } from "../../modules/PowerShellUniversal.Component.Gantt/Components/tasks.js";
import { changedIds, changeReport, takeBack } from "../../modules/PowerShellUniversal.Component.Gantt/Components/changes.js";
import { fitScale, highlightTime, holidayMap, zoomLevels } from "../../modules/PowerShellUniversal.Component.Gantt/Components/scales.js";
import { exportFile, SCHEMA } from "../../modules/PowerShellUniversal.Component.Gantt/Components/exportPlan.js";
import { positionOf, titlePlace } from "../../modules/PowerShellUniversal.Component.Gantt/Components/timeline.js";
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

test("a change that could not be saved goes back alone, and a deleted task to its place", () => {
    const before = plan();
    const later = edited(edited(before, "a", { progress: 5 }), "b", { progress: 60 });
    const back = takeBack(before, later, ["a"]);
    assert.deepEqual([byId(back, "a").progress, byId(back, "b").progress], [100, 60]);
    assert.deepEqual(takeBack(before, before.filter((t) => t.id !== "a"), ["a"]).map((t) => t.id), ["p", "a", "b", "m"]);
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

test("weekends and holidays are marked in days and hours only", () => {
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

test("the CSV names the columns as the app does and guards formulas", () => {
    const rows = toTasks([{ id: "x", title: "=HYPERLINK(1)", start: "2027-01-04", end: "2027-01-05", fields: { owner: "+SUM(1)" } }], []);
    const { data, name } = file("csv", rows, { columns: [{ name: "Owner", label: "Who" }], fileName: "a/b" });
    assert.match(data, /,Who,/);
    assert.ok(!/(^|,)"?[=+]/m.test(data), data);
    assert.ok(!name.includes("/"));
});

/** SVAR's part of a plan, as far as plan.js uses it: actions run the interceptors, then change the tasks. */
function fakeSvar(tasks, links = []) {
    const stops = new Map();
    const api = {
        getState: () => ({ links, selected: [] }), serialize: () => tasks, getTask: (id) => byId(tasks, id), on: () => {},
        intercept: (name, stop) => stops.set(name, [...(stops.get(name) ?? []), stop]),
        exec: (name, data) => {
            for (const stop of stops.get(name) ?? []) if (stop(data) === false) return;
            if (name === "update-task") Object.assign(byId(tasks, data.id), data.task);
        }
    };
    return api;
}
/** A plan on it, with the reports -OnChange got. */
function editable(tasks, links = [], context = {}) {
    const reports = [];
    const nothing = () => {};
    const plan = createPlan({ current: { props: { onChange: (report) => { reports.push(report); return "[]"; } }, text: (key) => key, say: nothing, changed: nothing, select: nothing, reveal: nothing, commit: nothing, ...context } });
    const svar = fakeSvar(tasks, links);
    plan.init(svar);
    return { plan, svar, reports, settled: () => new Promise((done) => setTimeout(done, 5)) };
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

test("a failed save after PSU mounted the chart again is taken back by the new chart", async () => {
    let answer;
    const said = { old: [], now: [] };
    const committed = [];
    const context = (name, source) => ({ source, say: (text) => { if (text) said[name].push(text); }, commit: ({ tasks }) => committed.push([name, byId(tasks, "a").text]) });
    const props = { onChange: () => new Promise((done) => { answer = done; }) };
    const before = editable(plan(), [], { props, ...context("old", { tasks: ROWS, links: null }) });
    before.svar.exec("update-task", { id: "a", task: { text: "Not saved" } });
    await before.settled();
    const source = { tasks: { rows: ROWS }, links: null };
    const after = editable(before.plan.read().tasks, [], { props, ...context("now", source) });
    after.plan.adopt(before.plan.handOver(source));
    answer(FAILED);
    await after.settled();
    assert.deepEqual([said, committed], [{ old: [], now: ["saveFailed"] }, [["now", "Build"]]]);
});

/** A plan whose scripts answer when the test says so; an undo is the chart's plan from then on. */
function answered(rows) {
    const calls = [];
    const plain = toTasks(rows, TYPES);
    const props = Object.fromEntries(["onChange", "onDelete"].map((name) => [name, (report) => new Promise((done) => calls.push({ report, done }))]));
    const chart = editable(plain, [], {
        props, source: { tasks: rows, links: null },
        commit: ({ tasks }) => {
            plain.splice(0, plain.length, ...tasks);
            chart.plan.resume({});
        }
    });
    return { ...chart, calls, tasks: plain };
}

test("a change waits for the one before it on the same task, and goes with it when that fails", async () => {
    const { svar, calls, tasks, settled } = answered(ROWS.map((r) => ({ ...r, parent: null, dependsOn: [] })));
    const text = (id, value) => svar.exec("update-task", { id, task: { text: value } });
    text("a", "First");
    await settled();
    text("a", "Second");
    await settled();
    text("b", "Other");
    await settled();
    assert.deepEqual(calls.map((c) => c.report.title), ["First", "Other"]);
    // reported while the failure is taken back
    text("a", "Third");
    calls[0].done(FAILED);
    await settled();
    assert.deepEqual([byId(tasks, "a").text, byId(tasks, "b").text, calls.length], ["Build", "Other", 2]);
});

test("a bar in the reader's hand is not taken for a saved change when another change fails", async () => {
    const { svar, calls, tasks, settled } = answered(ROWS.map((r) => ({ ...r, parent: null, dependsOn: [] })));
    svar.exec("update-task", { id: "a", task: { text: "First" } });
    await settled();
    const start = new Date(2027, 0, 19);
    svar.exec("update-task", { id: "b", task: { start }, inProgress: true });
    calls[0].done(FAILED);
    await settled();
    assert.equal(+byId(tasks, "b").start, +new Date(2027, 0, 18));
    svar.exec("update-task", { id: "b", task: { start } });
    await settled();
    assert.deepEqual([calls[1].report.id, calls[1].report.start, calls[1].report.old.start], ["b", "2027-01-19", "2027-01-18"]);
});

test("the form learns whether its scripts ran, and that its task is gone", async () => {
    const tasks = plan();
    const answers = [FAILED, "[]"];
    const { plan: chart } = editable(tasks, [], { props: { onChange: () => answers.shift() }, source: { tasks: ROWS, links: null } });
    const context = { text: (key) => key, types: TYPES };
    const form = formOf(byId(tasks, "a"), chart.read(), true);
    const save = (part) => saveForm(chart, form, { ...form, ...part }, context);
    assert.equal(await save({ title: "Other" }), "saveFailed");
    assert.equal(await save({ title: "Another" }), "");
    assert.equal(await save({ links: [{ source: "gone", type: "e2s" }] }), "taskGone");
    tasks.splice(tasks.findIndex((t) => t.id === "a"), 1);
    assert.equal(await save({ title: "Other" }), "taskGone");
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

test("the panel lists what a task depends on and what needs it", () => {
    const tasks = plan();
    const sides = dependencies("b", toLinks([], ROWS, tasks), (id) => byId(tasks, id));
    assert.deepEqual([sides.before, sides.after].map((side) => side.map((d) => [d.id, d.text, d.broken])), [[["a", "Build", false]], [["m", "Done", false]]]);
});

test("the form gives SVAR what the reader changed, and nothing else", () => {
    const tasks = plan();
    const links = toLinks([], ROWS, tasks);
    const form = formOf(byId(tasks, "b"), { tasks, links }, true);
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
    const form = formOf(byId(tasks, "p"), { tasks, links: [] }, false);
    assert.equal(form.summed, true);
    assert.deepEqual(changesOf({ ...form, progress: 70 }, { ...form, progress: "" }, TYPES), { derived: true });
});

test("both languages have the same words", () => {
    const [en, de] = [labelsOf("en"), labelsOf("de")];
    assert.deepEqual(Object.keys(de).sort(), Object.keys(en).sort());
    for (const key of Object.keys(en)) assert.deepEqual((de[key].match(/\{\w+\}/g) || []).sort(), (en[key].match(/\{\w+\}/g) || []).sort(), key);
});
