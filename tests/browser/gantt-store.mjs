// An editable Gantt chart on the documentation site with an app around it, for the browser tests of the Gantt module.
import { readFile } from "node:fs/promises";
import { expect } from "@playwright/test";
import { remounted } from "./remount.mjs";

export const EDITABLE = "what-if-the-hardware-comes-a-week-later";
export const DAY = (n) => `2027-03-${String(n).padStart(2, "0")}`;
export const TASKS = [
    { id: "p", title: "Phase" },
    { id: "a", title: "Alpha", parent: "p", start: DAY(1), end: DAY(3), progress: 0 },
    { id: "b", title: "Beta", parent: "p", start: DAY(4), end: DAY(8), progress: 0 },
    { id: "c", title: "Gamma", parent: "p", start: DAY(9), end: DAY(12), progress: 0 },
    { id: "d", title: "Delta", start: DAY(15), end: DAY(19), progress: 0 }
];

// a phase whose tasks load when it is opened
export const RING = [
    { id: "r", title: "Ring", kind: "summary", hasChildren: true, start: DAY(22), end: DAY(26) },
    { id: "h", title: "Harbour", parent: "r", start: DAY(22), end: DAY(26), progress: 0 }
];

export const row = (chart, title) => chart.locator(".wx-table .wx-row", { hasText: title }).first();
export const bar = (chart, title) => chart.locator(".wx-bars .wx-bar", { hasText: title }).first();
export const status = (chart) => chart.locator(".udgt-status");
export const saving = (chart) => chart.locator(".udgt-saving");

export async function open(page, path, example) {
    await page.goto(path);
    const chart = page.locator(`[data-example="${example}"] .udgt`);
    await expect(chart.locator(".wx-bar").first()).toBeVisible({ timeout: 30000 });
    await chart.scrollIntoViewIfNeeded();
    return chart;
}

/**
 * An editable chart with a plan of its own and an app around it that stores each change, as a script would.
 * mode says how the next scripts end ("ok", "fail": the script threw, "lost": the connection broke), how
 * long they run and whether they send the stored plan back (Set-UDGanttData). A script whose ms is "held", and
 * an answer that comes after "held", run until finish(): the test sees what is meanwhile however slow the
 * machine is, and waits no longer than that. remount() is what PSU does
 * on a theme switch: a new component with the props of the command. keeps says what the app stores besides
 * the tasks: the dates of phases that had none, and a changed dependency in the tasks' own column (dependsOn).
 */
export async function openWithStore(page) {
    const chart = await open(page, "/gantt/events/", EDITABLE);
    await chart.evaluate((root) => {
        let fiber = root[Object.keys(root).find((k) => k.startsWith("__reactFiber$"))];
        while (!fiber.memoizedProps?.setState) fiber = fiber.return;
        const { setState } = fiber.memoizedProps;
        const outer = fiber.return.memoizedProps;
        const app = window.app = { count: 0 };
        // the running scripts and answers the test ends itself
        const held = [];
        const after = (ms) => new Promise((done) => { if (ms === "held") held.push(done); else setTimeout(done, ms); });
        app.finish = () => held.splice(0).forEach((done) => done());
        const failed = JSON.stringify([{ type: "error", errorRecords: [{}] }]);
        const mount = () => {
            const { Component } = outer;
            outer.Component = (props) => Component(props);
            setState(app.first);
        };
        // the tasks of a row with hasChildren come when the reader opens it
        const later = (tasks, t) => tasks.some((p) => p.hasChildren && p.id === t.parent);
        const rows = (tasks) => structuredClone(tasks.filter((t) => !later(tasks, t)));
        app.rows = rows;
        app.send = () => {
            app.left = app.tasks.filter((t) => t.kind === "summary" && !t.start && !app.tasks.some((k) => k.parent === t.id)).map((t) => t.id);
            setState({ tasks: rows(app.tasks), links: structuredClone(app.links) });
        };
        const script = (store, sends) => async () => {
            const { end, ms, rows } = app.mode;
            app.running += 1;
            app.most = Math.max(app.most, app.running);
            app.calls += 1;
            await after(ms);
            app.running -= 1;
            if (end === "lost") throw new Error("offline");
            if (end === "ok") store();
            if (sends || rows) app.send();
            return end === "ok" ? "[]" : failed;
        };
        const keep = (changes) => {
            // an app that stores no dates of a phase leaves them to the chart
            const dates = (t, { start, end }) => (t.start || app.keeps.phases ? { start, end } : {});
            for (const c of changes) app.tasks = app.tasks.map((t) => (t.id === c.id ? { ...t, title: c.title, parent: c.parent, progress: c.progress, type: c.type, ...dates(t, c) } : t));
        };
        const known = (id) => app.tasks.some((t) => t.id === id);
        const place = ({ id, index }) => {
            const task = app.tasks.find((t) => t.id === id);
            const rest = app.tasks.filter((t) => t !== task);
            // a phase without dates that lost its last task left the chart with the tasks sent since: it has no place there
            const shown = (t) => !app.left.includes(t.id);
            const next = rest.filter((t) => shown(t) && (t.parent || "") === (task.parent || ""))[index];
            rest.splice(next ? rest.indexOf(next) : rest.length, 0, task);
            app.tasks = rest;
        };
        // answers with what was stored when the chart asked, however late
        const answer = async (read) => {
            const [now, late] = [JSON.stringify(read()), app.late.shift() ?? 0];
            app.asks += 1;
            app.waiting += 1;
            await after(late);
            app.waiting -= 1;
            return now;
        };
        const loadTasks = () => answer(() => rows(app.tasks));
        const handlers = {
            loadChildren: ({ id }) => answer(() => app.tasks.filter((t) => t.parent === id)),
            onChange: (e) => script(() => {
                keep(e.changes);
                if (e.change === "order") place(e);
            })(),
            onDelete: (e) => script(() => {
                app.tasks = app.tasks.filter((t) => t.id !== e.id && !e.children.includes(t.id));
                app.links = app.links.filter((l) => known(l.source) && known(l.target));
                keep(e.changes);
            })(),
            onLinkChange: (e) => script(() => {
                app.links = app.links.filter((l) => l.source !== e.source || l.target !== e.target);
                if (app.keeps.columns) app.tasks = app.tasks.map((t) => (t.id === e.target && t.dependsOn ? { ...t, dependsOn: t.dependsOn.filter((id) => id !== e.source) } : t));
                if (e.change !== "delete") app.links.push({ source: e.source, target: e.target, type: e.type });
            })(),
            onCreate: (e) => script(() => {
                app.count += 1;
                app.tasks = [...app.tasks, { id: `n${app.count}`, title: e.title, parent: e.parent || "", start: e.start, end: e.end || e.start, progress: 0 }];
            }, true)()
        };
        app.mode = { end: "ok", ms: 20, rows: false };
        app.start = (tasks, links = [], { load, detail, keeps, ...more } = {}) => {
            app.count += 1;
            Object.assign(app, { id: `gantt-${app.count}`, tasks: structuredClone(tasks), links: structuredClone(links), running: 0, most: 0, calls: 0, asks: 0, waiting: 0, late: [], left: [], keeps: { phases: true, columns: true, ...keeps } });
            // the same rows again on a remount, as PSU passes the props of the command
            app.first = { tasks: rows(tasks), links: structuredClone(links), markers: more.markers };
            setState({ ...handlers, loadTasks: load ? loadTasks : undefined, detailContent: detail === undefined ? undefined : async () => structuredClone(detail), id: app.id, confirmDelete: false, ...more });
            mount();
        };
        app.remount = mount;
        app.only = (change) => setState(structuredClone(change));
        app.reload = (late) => {
            app.late = late;
            app.count += 1;
            setState({ reload: String(app.count) });
        };
    });
    const app = {
        start: async (tasks = TASKS, links, more) => {
            await page.evaluate((a) => window.app.start(...a), [tasks, links, more]);
            // until then a click would go to the chart before it
            await page.waitForFunction(() => document.getElementById(window.app.id)?.querySelector(".wx-bar, [data-empty]"));
        },
        mode: (mode) => page.evaluate((m) => { window.app.mode = { end: "ok", ms: 20, rows: false, ...m }; }, mode),
        /** Ends the scripts and answers that are held. */
        finish: () => page.evaluate(() => window.app.finish()),
        /** Set-UDGanttData -Reload; the next answers come after so many milliseconds each. */
        reload: (late = []) => page.evaluate((l) => window.app.reload(l), late),
        /** The stored tasks as the app sends them: those of a phase that loads on demand are not in it. */
        rows: () => page.evaluate(() => window.app.rows(window.app.tasks)),
        /** Set-UDGanttData with one of its parameters. */
        only: (change) => page.evaluate((c) => window.app.only(c), change),
        remount: () => remounted(chart, () => page.evaluate(() => window.app.remount())),
        send: (change, late) => page.evaluate(([c, l]) => {
            if (l) window.app.late.push(...l);
            if (c) window.app.tasks = window.app.tasks.map((t) => (t.id === c.id ? { ...t, ...c } : t));
            window.app.send();
        }, [change, late]),
        read: () => page.evaluate(() => ({ tasks: window.app.tasks, links: window.app.links, most: window.app.most, running: window.app.running, calls: window.app.calls, asks: window.app.asks, waiting: window.app.waiting }))
    };
    await app.start();
    await expect(bar(chart, "Alpha")).toBeVisible();
    return { chart, app };
}

/** Scrolls the chart to a row as the wheel does. Playwright's own scrolling moves a container inside SVAR's that no reader can move. */
export const reach = (chart, title) => row(chart, title).evaluate(async (el) => {
    const box = el.closest(".wx-gantt");
    const below = el.getBoundingClientRect().bottom - box.getBoundingClientRect().top - box.clientHeight;
    if (below <= 0) return;
    box.scrollTop += below;
    // SVAR moves the rows after the event of the scroll
    for (let frame = 0; frame < 3; frame++) await new Promise((done) => requestAnimationFrame(done));
}, null, { timeout: 2000 });

export async function drag(page, chart, title, from = 0.5) {
    let box;
    // new rows may replace the bar just now
    await expect(async () => { box = await bar(chart, title).boundingBox(); expect(box).not.toBeNull(); }).toPass({ timeout: 5000 });
    const [x, y] = [box.x + (from === 1 ? box.width - 3 : box.width * from), box.y + box.height / 2];
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 90, y, { steps: 4 });
    await page.mouse.up();
}

/** Opens the phase of RING, whose tasks load then. */
export async function openRing(page, chart, app) {
    // a sequence can have deleted the only task in it, or is just storing that
    const stored = async () => !app || (await app.read()).tasks.some((t) => t.id === "h");
    if (!(await stored())) return;
    if (await row(chart, "Harbour").count()) return;
    await row(chart, "Ring").click();
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => await row(chart, "Harbour").count() > 0 || !(await stored())).toBe(true);
}

/** The table's rows as text and the number of dependency lines, with the whole plan in view. */
export async function shown(page, chart) {
    await chart.getByRole("button", { name: "Fit to width" }).click();
    return chart.evaluate((root) => ({
        rows: [...root.querySelectorAll(".wx-table .wx-row")].map((r) => r.innerText.replace(/\s+/g, " ").trim()),
        links: root.querySelectorAll(".wx-links polyline").length
    }));
}

/** Saves the form with a title, or with the first dependency it offers. */
export async function save(page, chart, title) {
    const form = chart.getByRole("dialog");
    if (!(await form.count())) return;
    const links = form.getByRole("combobox", { name: "Add a dependency" });
    if (title) await form.getByLabel("Title").fill(title);
    else if (await links.count()) await links.selectOption({ index: 1 });
    await send(page, chart);
}

/** Saves the open form; one that fails is closed. */
export async function send(page, chart) {
    const form = chart.getByRole("dialog");
    if (!(await form.count())) return;
    await form.locator("button[type=submit]").click();
    await expect(form.locator("button[type=submit][aria-disabled]")).toHaveCount(0);
    await expect(async () => {
        if (await form.count()) await page.keyboard.press("Escape");
        const discard = chart.locator("dialog .udgt-button-danger");
        if (await discard.count()) await discard.click();
        expect(await chart.locator("dialog").count()).toBe(0);
    }).toPass();
}

/** The plan the reader sees, as the chart's JSON export has it. */
export async function file(page, chart) {
    await chart.getByRole("button", { name: "Export" }).click();
    const [download] = await Promise.all([page.waitForEvent("download"), chart.getByRole("menuitem", { name: /JSON/ }).click()]);
    return JSON.parse(await readFile(await download.path(), "utf8"));
}
