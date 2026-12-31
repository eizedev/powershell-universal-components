// What the Gantt module's plan is made of: dependencies as they were given, the dates of phases, and the
// questions to -LoadTasks and -LoadChildren, with a clock of the test's own.
// Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { datesOf } from "../../modules/PowerShellUniversal.Component.Gantt/Components/dates.js";
import { drawnLinks, planAfter, relinked, unlinked, withBranch } from "../../modules/PowerShellUniversal.Component.Gantt/Components/given.js";
import { phasesAround, phaseSpans } from "../../modules/PowerShellUniversal.Component.Gantt/Components/phases.js";
import { createQuestions } from "../../modules/PowerShellUniversal.Component.Gantt/Components/questions.js";
import { linkPayload, roadmapTasks, toTasks } from "../../modules/PowerShellUniversal.Component.Gantt/Components/tasks.js";

const day = (n) => `2027-03-${String(n).padStart(2, "0")}`;
const row = (id, more) => ({ id, title: id, start: day(1), end: day(2), ...more });
const open = () => true;

/** An app that sends rows and a reader who changes dependencies: what the chart shows after each. */
function chart(rows, links) {
    let sent = { rows, links, types: [] };
    let plan = planAfter(sent, null, open);
    const change = (was, now) => {
        const given = relinked(plan.given, was, now);
        plan = { ...plan, given, links: drawnLinks(given, plan.tasks) };
    };
    const link = (name) => plan.links.find((l) => `${l.source}>${l.target}` === name);
    return {
        links: () => plan.links.map((l) => linkPayload(l).id),
        send: (next) => {
            const before = { sent, plan };
            sent = { ...sent, ...next };
            plan = planAfter(sent, before, open);
        },
        remove: (name) => change(link(name), null),
        retype: (name, type) => change(link(name), { ...link(name), type }),
        draw: (source, target) => change(null, { id: `${source}>${target}>FinishToStart`, source, target, type: "e2s" }),
        plan: () => plan, back: (before) => { plan = before; }
    };
}
const BOTH = () => chart([row("a"), row("b", { dependsOn: ["a"] }), row("c")], [{ source: "a", target: "b" }]);
const FS = "a>b>FinishToStart";
const shown = (plan) => plan.plan().links.map((l) => [linkPayload(l).id, linkPayload(l).type]);

test("a dependency in -Links and in DependsOn is one, and each source keeps it alone", () => {
    const tasks = BOTH();
    assert.deepEqual(tasks.links(), [FS]);
    tasks.send({ rows: [row("a"), row("b"), row("c")] });
    assert.deepEqual(tasks.links(), [FS], "-Links still names it");
    const links = BOTH();
    links.send({ links: [] });
    assert.deepEqual(links.links(), [FS], "DependsOn still names it");
    links.send({ rows: [row("a"), row("b"), row("c")] });
    assert.deepEqual(links.links(), []);
});

test("a dependency the reader draws belongs to the tasks once they name it", () => {
    const named = [row("a"), row("b"), row("c", { dependsOn: ["b"] })];
    const without = [row("a"), row("b"), row("c")];
    const plan = chart(without, []);
    plan.draw("b", "c");
    const id = "b>c>FinishToStart";
    plan.send({ rows: [...without] });
    assert.deepEqual(plan.links(), [id], "no task names it yet");
    plan.send({ rows: named });
    assert.deepEqual(plan.links(), [id]);
    plan.send({ rows: [...without] });
    assert.deepEqual(plan.links(), [], "the app took it out of the column");
    // one of -Links stays, also when the tasks named it once
    const links = chart(named, [{ source: "b", target: "c" }]);
    links.send({ rows: [...named] });
    links.send({ rows: without });
    assert.deepEqual(links.links(), [id]);
});

test("a dependency the reader deletes goes from both sources, and comes back with the one that still names it", () => {
    const plan = BOTH();
    plan.remove("a>b");
    assert.deepEqual(plan.links(), []);
    plan.send({ rows: [row("a"), row("b"), row("c")] });
    assert.deepEqual(plan.links(), []);
    plan.send({ rows: [row("a"), row("b", { dependsOn: "a" }), row("c")] });
    assert.deepEqual(plan.links(), [FS]);
});

test("a dependency with another type keeps its id and stays when tasks come, until new -Links do", () => {
    for (const plan of [BOTH(), chart([row("a"), row("b", { dependsOn: ["a"] })], [])]) {
        const before = plan.plan();
        plan.retype("a>b", "s2s");
        assert.deepEqual(shown(plan), [[FS, "StartToStart"]]);
        plan.send({ rows: [row("a"), row("b")] });
        assert.deepEqual(shown(plan), [[FS, "StartToStart"]], "tasks without -Links");
        plan.send({ links: [{ source: "a", target: "b", type: "StartToStart" }] });
        assert.deepEqual(shown(plan), [["a>b>StartToStart", "StartToStart"]], "-Links again: made of the new type");
        plan.back(before);
        assert.deepEqual(shown(plan), [[FS, "FinishToStart"]], "taken back");
    }
    const column = BOTH();
    column.retype("a>b", "s2s");
    column.send({ rows: [row("a"), row("b", { dependsOn: ["a"] })] });
    assert.deepEqual(shown(column), [[FS, "StartToStart"], [`${FS}+`, "FinishToStart"]], "a script that leaves DependsOn alone gets the old one back too");
});

test("the app's own id stays, and a type back and forth makes no second dependency", () => {
    const plan = chart([row("a"), row("b", { dependsOn: ["a"] })], [{ id: "L1", source: "a", target: "b" }]);
    plan.retype("a>b", "s2s");
    assert.deepEqual(plan.links(), ["L1"]);
    plan.retype("a>b", "e2s");
    assert.deepEqual(plan.links(), ["L1"]);
});

test("a dependency the reader drew stays with new tasks and goes with new -Links that do not have it", () => {
    const plan = BOTH();
    plan.draw("b", "c");
    plan.send({ rows: [row("a"), row("b"), row("c")] });
    assert.deepEqual(plan.links(), [FS, "b>c>FinishToStart"]);
    plan.send({ links: [{ source: "a", target: "b" }] });
    assert.deepEqual(plan.links(), [FS]);
});

test("a dependency on a task that comes later shows once it is there; one of a deleted task is gone", () => {
    const plan = chart([row("a"), row("b")], [{ source: "a", target: "late" }]);
    assert.deepEqual(plan.links(), []);
    const { given, tasks } = plan.plan();
    const more = withBranch(given, [{ id: "late" }, { id: "last", dependsOn: ["b"] }]);
    const all = [...tasks, { id: "late" }, { id: "last" }];
    assert.deepEqual(drawnLinks(more, all).map((l) => l.target), ["late", "last"]);
    assert.deepEqual(drawnLinks(unlinked(more, new Set(["late", "b"])), all), []);
});

const spans = (tasks) => Object.fromEntries(tasks.filter((t) => t.type === "summary").map((t) => [t.id, Object.values(datesOf(t))]));

test("a phase without dates counts a milestone with its own day, first, last and alone, in both views", () => {
    const rows = [
        { id: "p", kind: "summary" }, row("m", { parent: "p", start: day(5), end: null }), row("t", { parent: "p", start: day(8), end: day(10) }),
        { id: "q", kind: "summary" }, row("n", { parent: "q", start: day(15), end: null }),
        { id: "r", kind: "summary" }, row("u", { parent: "r", start: day(2), end: day(3) }), row("o", { parent: "r", start: day(6), end: null }),
        { id: "s", kind: "summary" }, row("w", { parent: "s", start: "2027-03-09T10:30:00", end: null })
    ];
    const expected = { p: [day(5), day(10)], q: [day(15), day(15)], r: [day(2), day(6)], s: ["2027-03-09T10:30:00", "2027-03-09T10:30:00"] };
    const tasks = toTasks(rows, []);
    assert.deepEqual(spans(tasks), expected);
    assert.deepEqual(Object.fromEntries(roadmapTasks(tasks, 1).map((t) => [t.id, Object.values(datesOf(t))])), expected);
});

test("the phases around a change are those above its old and its new place, and no others", () => {
    const rows = ["p", "q", "r"].flatMap((p) => [row(p, { kind: "summary", start: day(1), end: day(20) }), row(`${p}1`, { parent: p, start: day(3), end: day(4) })]);
    const before = toTasks(rows, []);
    const after = before.map((t) => (t.id === "p1" ? { ...t, parent: "q" } : t));
    const around = phasesAround(before, after);
    assert.deepEqual([...around].sort(), ["p", "q"]);
    // the emptied one has nothing to take dates from
    assert.deepEqual([...phaseSpans(after, (t) => around.has(t.id)).keys()], ["q"]);
    assert.equal(phasesAround(before, before.map((t) => ({ ...t, text: "x" }))).size, 0, "another title moves nothing");
});

/** Questions with a clock, saves and answers the test gives. */
function asked() {
    let [time, saves, saving] = [0, 0, null];
    const timers = new Map();
    const calls = [];
    const log = [];
    const settled = async () => { for (let turn = 0; turn < 20; turn++) await null; };
    const questions = createQuestions({
        idle: async () => { while (saving) await saving.over; }, begun: () => saves,
        clock: { now: () => time, after: (run, ms) => { const timer = {}; timers.set(timer, { run, at: time + ms }); return timer; }, stop: (timer) => timers.delete(timer) }
    });
    const loader = {
        ask: () => new Promise((done, lost) => calls.push({ done, lost })),
        show: (answer, last) => log.push(last ? answer : `${answer}, more to come`), fail: () => log.push("failed")
    };
    return {
        questions, calls, log, settled,
        ask: async (key = "") => { questions.ask(key, loader); await settled(); },
        answer: async (n, value) => { calls[n].done(value); await settled(); },
        lose: async (n) => { calls[n].lost(new Error("offline")); await settled(); },
        pass: async (ms) => {
            time += ms;
            for (const [timer, { run, at }] of [...timers]) if (at <= time && timers.delete(timer)) run();
            await settled();
        },
        begin: () => { saves += 1; saving = {}; saving.over = new Promise((done) => { saving.end = done; }); },
        end: async () => { const { end } = saving; saving = null; end(); await settled(); }
    };
}

test("one question is open at a time, and those asked meanwhile are one that follows", async () => {
    const t = asked();
    for (let i = 0; i < 4; i++) await t.ask();
    assert.equal(t.calls.length, 1);
    await t.answer(0, "first");
    assert.equal(t.calls.length, 2);
    await t.answer(1, "second");
    assert.deepEqual([t.calls.length, t.log], [2, ["first, more to come", "second"]]);
    await t.ask("branch");
    await t.ask("other");
    assert.equal(t.calls.length, 4, "branches do not wait for each other");
});

test("an answer from before a change is not shown: one more question goes out after the last save", async () => {
    const t = asked();
    await t.ask();
    t.begin();
    await t.answer(0, "old");
    assert.deepEqual([t.calls.length, t.log], [1, []], "not while it is saved");
    await t.end();
    assert.equal(t.calls.length, 2);
    // the reader goes on saving
    for (let n = 1; n < 5; n++) {
        t.begin();
        await t.end();
        await t.answer(n, "old");
        assert.equal(t.calls.length, n + 2);
    }
    await t.answer(5, "new");
    assert.deepEqual([t.calls.length, t.log], [6, ["new"]]);
});

test("a question that starts while a change is saved waits for its end", async () => {
    const t = asked();
    t.begin();
    await t.ask();
    assert.equal(t.calls.length, 0);
    await t.end();
    await t.answer(0, "new");
    assert.deepEqual(t.log, ["new"]);
});

test("an answer that comes after a newer question failed ends the loading", async () => {
    const t = asked();
    await t.ask();
    await t.pass(5000);
    await t.ask();
    await t.pass(5000);
    await t.lose(1);
    await t.answer(0, "first");
    assert.deepEqual([t.log, t.questions.pending()], [["failed", "first"], []]);
});

test("slow answers show although new questions keep coming, and never after a newer one", async () => {
    const t = asked();
    await t.ask();
    for (let i = 0; i < 3; i++) {
        await t.pass(5000);
        await t.ask();
    }
    assert.equal(t.calls.length, 2, "the first one counts as lost after ten seconds");
    await t.answer(0, "first");
    assert.deepEqual(t.log, ["first, more to come"]);
    await t.pass(5000);
    assert.equal(t.calls.length, 3);
    await t.answer(2, "third");
    await t.answer(1, "second");
    assert.deepEqual(t.log, ["first, more to come", "third"]);
});

test("a question without an answer holds up the next one for ten seconds, on the clock of the page", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
    let calls = 0;
    // as planLoad.js makes them: without a clock of the test's own
    const questions = createQuestions({ idle: async () => {}, begun: () => 0 });
    const loader = { ask: () => { calls += 1; return new Promise(() => {}); }, show: () => {}, fail: () => {} };
    const settled = async () => { for (let turn = 0; turn < 20; turn++) await null; };
    questions.ask("", loader);
    await settled();
    questions.ask("", loader);
    t.mock.timers.tick(9999);
    await settled();
    assert.equal(calls, 1);
    t.mock.timers.tick(1);
    await settled();
    assert.equal(calls, 2);
});

test("a failed question says so only when no other one follows", async () => {
    const t = asked();
    await t.ask();
    await t.ask();
    await t.lose(0);
    assert.deepEqual(t.log, []);
    await t.lose(1);
    assert.deepEqual(t.log, ["failed"]);
    await t.ask();
    await t.answer(2, "new");
    assert.deepEqual(t.log, ["failed", "new"]);
});

test("open and waiting questions go over to the next chart, and the old one asks no more", async () => {
    const t = asked();
    t.begin();
    await t.ask("waits");
    assert.deepEqual(t.questions.pending(), ["waits"]);
    t.questions.stop();
    await t.end();
    assert.equal(t.calls.length, 0);
    const other = asked();
    await other.ask("open");
    await other.ask("done");
    await other.answer(1, "x");
    assert.deepEqual(other.questions.pending(), ["open"]);
});
