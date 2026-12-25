// The upgrade guard of the Gantt module: everything the module takes from SVAR React Gantt (components,
// menu options, fields of the form, actions, state) still exists in the installed version. A Dependabot
// pull request that bumps the package fails here with the names that are gone. Needs the module's
// packages: skipped where they are not installed, run without skips by the build job in ci.yml. The DOM
// side (the wx-* classes the stylesheet names) is checked in tests/browser/site.spec.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";

const module = new URL("../../modules/PowerShellUniversal.Component.Gantt/", import.meta.url);
const packages = new URL("node_modules/@svar-ui/", module);
const skip = existsSync(new URL("react-gantt/package.json", packages)) ? false : "the Gantt module's packages are not installed";

const sources = () => readdirSync(new URL("Components/", module)).filter((f) => /\.jsx?$/.test(f)).map((f) => readFileSync(new URL(`Components/${f}`, module), "utf8")).join("\n");
const gantt = () => import(new URL("react-gantt/dist/index.es.js", packages));
const labels = new Proxy({}, { get: (_, key) => `label:${String(key)}` });
/** A chart's store with two tasks, as SVAR's component makes it. */
async function store(config = {}) {
    const { DataStore } = await import(new URL("gantt-store/dist/index.mjs", packages));
    const { writable } = await import(new URL("lib-react/dist/index.js", packages));
    const data = new DataStore(writable);
    data.init({ ...CONFIG, ...config });
    return data;
}
const CONFIG = {
    tasks: [{ id: "a", text: "A", start: new Date(2027, 0, 4), end: new Date(2027, 0, 9) }, { id: "b", text: "B", start: new Date(2027, 0, 9), end: new Date(2027, 0, 12) }],
    links: [], columns: false, scales: [{ unit: "day", step: 1, format: "%j" }], cellWidth: 40, cellHeight: 38, scaleHeight: 30, start: new Date(2027, 0, 1), end: new Date(2027, 1, 1)
};

test("SVAR exports the parts the module draws", { skip }, async () => {
    const svar = await gantt();
    assert.deepEqual(["ContextMenu", "Editor", "Gantt", "HeaderMenu", "Tooltip", "defaultMenuOptions", "getEditorItems"].filter((n) => !svar[n]), []);
});

test("the context menu offers every action the module has a label for", { skip }, async () => {
    const { menuOptions } = await import(new URL("Components/menu.js", module));
    const flat = (list) => list.flatMap((o) => [o.text, ...flat(o.data ?? [])]);
    const texts = flat(menuOptions(labels, () => true)).map((t) => t?.replace("label:", ""));
    assert.deepEqual(texts, ["add", "addChild", "addBefore", "addAfter", "convert", "task", "summary", "milestone", "edit", "cut", "copy", "paste", "move", "moveUp", "moveDown", "indent", "outdent", "delete"]);
    assert.deepEqual(flat(menuOptions(labels, () => false)), []);
});

test("the edit form has the fields the module names, and the dependencies only when they are saved", { skip }, async () => {
    const { editorItems } = await import(new URL("Components/menu.js", module));
    const keys = (...args) => editorItems(labels, ...args).map((i) => i.key);
    assert.deepEqual(keys([{ name: "w", label: "W" }], true, false), ["text", "category", "start", "end", "progress", "links"]);
    assert.deepEqual(keys([], false, false), ["text", "start", "end", "progress"]);
});

test("the state the module reads places a date as SVAR does", { skip }, async () => {
    const { positionOf } = await import(new URL("Components/timeline.js", module));
    const state = (await store()).getState();
    for (const task of state._tasks) assert.equal(positionOf(task.start, state), task.$x, task.id);
});

test("a plan given again after an edit replaces the edited one, also with the content it had before", { skip }, async () => {
    const { newTasks, plainTasks } = await import(new URL("Components/tasks.js", module));
    const plan = CONFIG.tasks.map((t) => ({ ...t, type: "task", parent: 0 }));
    const data = await store({ tasks: newTasks(plan) });
    const ids = () => data.serialize({ data: "tasks" }).map((t) => t.id);
    // refused twice: the second time SVAR was given the same content just before
    for (let i = 0; i < 2; i++) {
        data.in.exec("delete-task", { id: "a" });
        assert.deepEqual(ids(), ["b"]);
        data.init({ ...CONFIG, tasks: newTasks(plan) });
        assert.deepEqual(ids(), ["a", "b"]);
    }
    assert.ok(!("given" in plainTasks(newTasks(plan))[0]), "the mark stays out of the module's own tasks");
});

test("every action the module sends or stops is one SVAR handles", { skip }, () => {
    const used = new Set([...sources().matchAll(/(?:exec|quietly|intercept|\.on)\("([a-z-]+)"/g)].map((m) => m[1]));
    assert.ok(used.size > 15, "the pattern still finds the actions");
    const code = readdirSync(packages).filter((p) => /^(react-gantt|gantt-store|react-grid|grid-store)$/.test(p))
        .flatMap((p) => readdirSync(new URL(`${p}/dist/`, packages)).filter((f) => /\.m?js$/.test(f)).map((f) => readFileSync(new URL(`${p}/dist/${f}`, packages), "utf8"))).join("\n");
    assert.deepEqual([...used].filter((a) => !code.includes(`"${a}"`) && !code.includes(`\`${a}\``) && !code.includes(`'${a}'`)), []);
    for (const name of ["_displayPanels", "_compactMode", "_chartWidth"]) assert.ok(code.includes(name), name);
});
