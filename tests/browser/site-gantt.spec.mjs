// The Gantt chart on the documentation site, in a real browser: what a reader sees, and that the chart shows
// what the app's script stored, whatever the reader does and however the script ends. Build the site first
// (see site.spec.mjs).
import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { collectPageErrors } from "./page-errors.mjs";

const PLAN = "what-has-to-happen-before-the-new-cluster-goes-live";
const EDITABLE = "what-if-the-hardware-comes-a-week-later";
const DAY = (n) => `2027-03-${String(n).padStart(2, "0")}`;
const TASKS = [
    { id: "p", title: "Phase" },
    { id: "a", title: "Alpha", parent: "p", start: DAY(1), end: DAY(3), progress: 0 },
    { id: "b", title: "Beta", parent: "p", start: DAY(4), end: DAY(8), progress: 0 },
    { id: "c", title: "Gamma", parent: "p", start: DAY(9), end: DAY(12), progress: 0 },
    { id: "d", title: "Delta", start: DAY(15), end: DAY(19), progress: 0 }
];

// a phase whose tasks load when it is opened
const RING = [
    { id: "r", title: "Ring", kind: "summary", hasChildren: true, start: DAY(22), end: DAY(26) },
    { id: "h", title: "Harbour", parent: "r", start: DAY(22), end: DAY(26), progress: 0 }
];

const row = (chart, title) => chart.locator(".wx-table .wx-row", { hasText: title }).first();
const bar = (chart, title) => chart.locator(".wx-bars .wx-bar", { hasText: title }).first();
const status = (chart) => chart.locator(".udgt-status");
const saving = (chart) => chart.locator(".udgt-saving");

async function open(page, path, example) {
    await page.goto(path);
    const chart = page.locator(`[data-example="${example}"] .udgt`);
    await expect(chart.locator(".wx-bar").first()).toBeVisible({ timeout: 30000 });
    await chart.scrollIntoViewIfNeeded();
    return chart;
}

/**
 * An editable chart with a plan of its own and an app around it that stores each change, as a script would.
 * mode says how the next scripts end ("ok", "fail": the script threw, "lost": the connection broke), how
 * long they run and whether they send the stored plan back (Set-UDGanttData). remount() is what PSU does
 * on a theme switch: a new component with the props of the command.
 */
async function openWithStore(page) {
    const chart = await open(page, "/gantt/events/", EDITABLE);
    await chart.evaluate((root) => {
        let fiber = root[Object.keys(root).find((k) => k.startsWith("__reactFiber$"))];
        while (!fiber.memoizedProps?.setState) fiber = fiber.return;
        const { setState } = fiber.memoizedProps;
        const outer = fiber.return.memoizedProps;
        const app = window.app = { count: 0 };
        const failed = JSON.stringify([{ type: "error", errorRecords: [{}] }]);
        const mount = () => {
            const { Component } = outer;
            outer.Component = (props) => Component(props);
            setState(app.first);
        };
        // the tasks of a row with hasChildren come when the reader opens it
        const later = (tasks, t) => tasks.some((p) => p.hasChildren && p.id === t.parent);
        const rows = (tasks) => structuredClone(tasks.filter((t) => !later(tasks, t)));
        app.send = () => {
            setState({ tasks: rows(app.tasks), links: structuredClone(app.links) });
        };
        const script = (store, sends) => async () => {
            const { end, ms, rows } = app.mode;
            app.running += 1;
            app.most = Math.max(app.most, app.running);
            app.calls += 1;
            await new Promise((done) => setTimeout(done, ms));
            app.running -= 1;
            if (end === "lost") throw new Error("offline");
            if (end === "ok") store();
            if (sends || rows) app.send();
            return end === "ok" ? "[]" : failed;
        };
        const keep = (changes) => {
            for (const { id, title, start, end, parent, progress, type } of changes) app.tasks = app.tasks.map((t) => (t.id === id ? { ...t, title, start, end, parent, progress, type } : t));
        };
        const known = (id) => app.tasks.some((t) => t.id === id);
        const place = ({ id, index }) => {
            const task = app.tasks.find((t) => t.id === id);
            const rest = app.tasks.filter((t) => t !== task);
            const next = rest.filter((t) => (t.parent || "") === (task.parent || ""))[index];
            rest.splice(next ? rest.indexOf(next) : rest.length, 0, task);
            app.tasks = rest;
        };
        // answers with what was stored when the chart asked, however late
        const answer = async (read) => {
            const [now, late] = [JSON.stringify(read()), app.late.shift() ?? 0];
            app.asks += 1;
            app.waiting += 1;
            await new Promise((done) => setTimeout(done, late));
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
                if (e.change !== "delete") app.links.push({ source: e.source, target: e.target, type: e.type });
            })(),
            onCreate: (e) => script(() => {
                app.count += 1;
                app.tasks = [...app.tasks, { id: `n${app.count}`, title: e.title, parent: e.parent || "", start: e.start, end: e.end || e.start, progress: 0 }];
            }, true)()
        };
        app.mode = { end: "ok", ms: 20, rows: false };
        app.start = (tasks, links = [], { load, ...more } = {}) => {
            app.count += 1;
            Object.assign(app, { id: `gantt-${app.count}`, tasks: structuredClone(tasks), links: structuredClone(links), running: 0, most: 0, calls: 0, asks: 0, waiting: 0, late: [] });
            // the same rows again on a remount, as PSU passes the props of the command
            app.first = { tasks: rows(tasks), links: structuredClone(links) };
            setState({ ...handlers, loadTasks: load ? loadTasks : undefined, id: app.id, confirmDelete: false, ...more });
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
        start: (tasks = TASKS, links, more) => page.evaluate((a) => window.app.start(...a), [tasks, links, more]),
        mode: (mode) => page.evaluate((m) => { window.app.mode = { end: "ok", ms: 20, rows: false, ...m }; }, mode),
        /** Set-UDGanttData -Reload; the next answers come after so many milliseconds each. */
        reload: (late = []) => page.evaluate((l) => window.app.reload(l), late),
        /** Set-UDGanttData with one of its parameters. */
        only: (change) => page.evaluate((c) => window.app.only(c), change),
        remount: () => page.evaluate(() => window.app.remount()),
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

async function drag(page, chart, title, from = 0.5) {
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
async function openRing(page, chart, app) {
    // a sequence can have deleted the only task in it, or is just storing that
    const stored = async () => !app || (await app.read()).tasks.some((t) => t.id === "h");
    if (!(await stored())) return;
    if (await row(chart, "Harbour").count()) return;
    await row(chart, "Ring").click();
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => await row(chart, "Harbour").count() > 0 || !(await stored())).toBe(true);
}

/** The table's rows as text and the number of dependency lines, with the whole plan in view. */
async function shown(page, chart) {
    await chart.getByRole("button", { name: "Fit to width" }).click();
    return chart.evaluate((root) => ({
        rows: [...root.querySelectorAll(".wx-table .wx-row")].map((r) => r.innerText.replace(/\s+/g, " ").trim()),
        links: root.querySelectorAll(".wx-links polyline").length
    }));
}

test("Gantt: a click shows a task's details, the search counts, and the roadmap holds the phases only", async ({ page }) => {
    const errors = collectPageErrors(page, test.info());
    const others = [];
    page.on("request", (r) => {
        const { hostname, protocol } = new URL(r.url());
        if (/^https?:/.test(protocol) && !["127.0.0.1", "localhost", "api.github.com"].includes(hostname)) others.push(r.url());
    });
    const chart = await open(page, "/gantt/", PLAN);
    await row(chart, "Set up the cluster").click();
    await expect(chart.locator(".udgt-panel")).toContainText("Sam Lind");
    await expect(page.locator(`[data-example="${PLAN}"]`)).toBeVisible();
    await chart.getByRole("searchbox").fill("file servers");
    await expect(row(chart, "Move the file servers")).toBeVisible();
    await expect(row(chart, "Failover test")).toHaveCount(0);
    await chart.getByRole("searchbox").fill("");
    await chart.getByRole("button", { name: "Roadmap" }).click();
    await expect(chart.locator(".wx-bars .wx-bar")).toHaveCount(3);
    // no web font of SVAR's stylesheet, nor anything else from another server
    expect(others).toEqual([]);
    expect(errors).toEqual([]);
});

for (const [end, says] of [["ok", /^"Delta": now .+, before .+\.$/], ["fail", 'The change to "Delta" could not be saved.'], ["lost", "It is not known whether the last change was saved. Reload the page to see what is stored."]]) {
    test(`Gantt: while a change is saved the next one waits, then the chart shows what is stored (${end})`, async ({ page }) => {
        const { chart, app } = await openWithStore(page);
        await app.mode({ end, ms: 1500 });
        const before = (await shown(page, chart)).rows;
        await drag(page, chart, "Delta");
        await expect(saving(chart)).toHaveText("Saving…");
        await expect(chart.getByRole("button", { name: "Add task" })).toHaveAttribute("aria-disabled", "true");
        await drag(page, chart, "Gamma");
        await expect(saving(chart)).toHaveText("Saving… You can make the next change after that.");
        // rows the app sends meanwhile show when the script has ended, also after a failure
        await app.send({ id: "a", title: "Alpha sent" });
        await expect(row(chart, "Alpha sent")).toHaveCount(0);
        await expect(saving(chart)).toHaveText("");
        await expect(status(chart)).toHaveText(says);
        await expect(row(chart, "Alpha sent")).toBeVisible();
        const { tasks, calls } = await app.read();
        expect(calls).toBe(1);
        expect(tasks.find((t) => t.id === "d").start === DAY(15)).toBe(end !== "ok");
        const gamma = (rows) => rows.find((r) => r.includes("Gamma"));
        expect(gamma((await shown(page, chart)).rows)).toBe(gamma(before));
        // the next change goes through
        await app.mode({});
        await drag(page, chart, "Gamma");
        await expect.poll(async () => (await app.read()).calls).toBe(2);
    });
}

for (const end of ["ok", "fail"]) {
    test(`Gantt: a remount while a change is saved keeps it and its outcome (${end})`, async ({ page }) => {
        const { chart, app } = await openWithStore(page);
        await app.mode({ end, ms: 3000 });
        await drag(page, chart, "Delta");
        await expect(saving(chart)).toHaveText("Saving…");
        await app.remount();
        await expect(saving(chart)).toHaveText("Saving…");
        await expect(saving(chart)).toHaveText("");
        await expect(status(chart)).toHaveText(end === "ok" ? /^"Delta": now .+, before .+\.$/ : 'The change to "Delta" could not be saved.');
        const { tasks, calls } = await app.read();
        expect(calls).toBe(1);
        const [year, month, day] = tasks.find((t) => t.id === "d").start.split("-");
        expect((await shown(page, chart)).rows.find((r) => r.includes("Delta"))).toMatch(new RegExp(`${day}/${month}/${year}`));
    });
}

test("Gantt: the form stays open with what the reader typed until the script has stored it", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const form = chart.getByRole("dialog");
    await row(chart, "Beta").dblclick();
    await form.getByLabel("Title").fill("Beta renamed");
    await app.mode({ end: "fail", ms: 700 });
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form.getByRole("button", { name: "Cancel" })).toHaveAttribute("aria-disabled", "true");
    await page.keyboard.press("Escape");
    await expect(form.getByRole("alert")).toBeVisible();
    await expect(form.getByLabel("Title")).toHaveValue("Beta renamed");
    await app.mode({});
    await form.getByRole("button", { name: "Save" }).click();
    await expect(form).toHaveCount(0);
    await expect(row(chart, "Beta renamed")).toBeVisible();
    expect((await app.read()).tasks.find((t) => t.id === "b").title).toBe("Beta renamed");
});

test("Gantt: with the keyboard alone, a task moves and is deleted after a question; Deleted shows only when it is", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(TASKS, [], { confirmDelete: true });
    await row(chart, "Alpha").click();
    await page.keyboard.press("Alt+Shift+ArrowDown");
    await expect.poll(async () => (await app.read()).tasks.map((t) => t.id).join("")).toBe("pbacd");
    await expect(saving(chart)).toHaveText("");
    await app.mode({ ms: 3000 });
    await page.keyboard.press("Delete");
    await expect(chart.getByRole("alertdialog")).toContainText("Alpha");
    await chart.getByRole("alertdialog").getByRole("button", { name: "Delete" }).press("Enter");
    await expect(saving(chart)).toHaveText("Saving…");
    await expect(chart).not.toContainText("Deleted.");
    await expect(chart).toContainText("Deleted.");
    expect((await app.read()).tasks.map((t) => t.id).join("")).toBe("pbcd");
});

/** The middle of an element, as the pointer finds it. */
const middle = async (element) => {
    const box = await element.boundingBox();
    return [box.x + box.width / 2, box.y + box.height / 2];
};
/** A point on the line of a dependency. */
const onLine = (chart) => chart.locator(".wx-links .wx-line-hitbox").first().evaluate((line) => {
    const { x, y } = line.getPointAtLength(line.getTotalLength() / 2);
    const m = line.getScreenCTM();
    return [x * m.a + m.e, y * m.d + m.f];
});
const pull = async (page, from, to) => {
    await page.mouse.move(...from);
    await page.mouse.down();
    await page.mouse.move(...to, { steps: 5 });
    await page.mouse.up();
};

test("Gantt: a task or a dependency is selected, and Delete takes that one", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(TASKS, [{ source: "a", target: "b", type: "FinishToStart" }], { confirmDelete: true });
    await chart.getByRole("button", { name: "Fit to width" }).click();
    for (const key of ["Backspace", "Delete"]) {
        await row(chart, "Gamma").click();
        await page.mouse.click(...await onLine(chart));
        await expect(chart.locator(".udgt-panel")).toContainText("Dependency");
        await expect(chart.locator(".wx-table .wx-row.wx-selected")).toHaveCount(0);
        await page.keyboard.press(key);
        await expect(chart.getByRole("alertdialog")).toContainText('Delete the dependency between "Alpha" and "Beta"?');
        await page.keyboard.press("Escape");
    }
    // a task again: the keys take the task
    await row(chart, "Gamma").click();
    await expect(chart.locator(".wx-line-selected")).toHaveCount(0);
    await page.keyboard.press("Backspace");
    await expect(chart.getByRole("alertdialog")).toContainText('Delete "Gamma"?');
    await page.keyboard.press("Escape");
    await page.mouse.click(...await onLine(chart));
    await chart.locator(".udgt-panel").getByRole("button", { name: "Delete" }).click();
    await chart.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect.poll(async () => (await app.read()).links).toEqual([]);
    expect((await app.read()).tasks).toHaveLength(TASKS.length);
});

test("Gantt: a drag from a point draws a dependency and resizes nothing", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await chart.getByRole("button", { name: "Fit to width" }).click();
    const point = async (title) => {
        await bar(chart, title).hover();
        return middle(bar(chart, title).locator(".wx-link.wx-right"));
    };
    await pull(page, await point("Alpha"), await middle(bar(chart, "Delta")));
    await expect.poll(async () => (await app.read()).links).toEqual([{ source: "a", target: "d", type: "FinishToStart" }]);
    await expect(saving(chart)).toHaveText("");
    // beside every bar: nothing, and nothing waits for a second point
    const from = await point("Beta");
    await pull(page, from, [from[0] + 60, from[1] + 120]);
    await expect(chart.locator(".wx-link.wx-selected, .udgt-drawing")).toHaveCount(0);
    const { tasks, links, calls } = await app.read();
    expect([tasks.map((t) => [t.start, t.end]), links.length, calls]).toEqual([TASKS.map((t) => [t.start, t.end]), 1, 1]);
});

test("Gantt: a sorted table keeps the plan's order, and the third click brings it back", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const titles = async () => (await shown(page, chart)).rows.map((r) => r.split(" ")[0]);
    const head = chart.locator(".wx-table .wx-header .wx-cell").first();
    await head.click();
    await head.click();
    await expect.poll(titles).toEqual(["Phase", "Gamma", "Beta", "Alpha", "Delta"]);
    await drag(page, chart, "Beta");
    await expect.poll(async () => (await app.read()).calls).toBe(1);
    await expect(saving(chart)).toHaveText("");
    await row(chart, "Beta").click();
    await page.keyboard.press("Alt+Shift+ArrowUp");
    await expect(status(chart)).toContainText("A column sorts the table");
    await head.click();
    await expect.poll(titles).toEqual(["Phase", "Alpha", "Beta", "Gamma", "Delta"]);
    await row(chart, "Beta").click();
    await page.keyboard.press("Alt+Shift+ArrowUp");
    await expect.poll(async () => (await app.read()).tasks.map((t) => t.id).join("")).toBe("pbacd");
});

test("Gantt: the search and the filter go by what the reader changed and by loaded tasks", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const titles = async () => (await shown(page, chart)).rows.map((r) => r.split(" ")[0]);
    const types = [{ name: "work", label: "Work" }, { name: "test", label: "Test" }];
    const tasks = [...TASKS.map((t) => (t.id === "p" ? t : { ...t, type: "work" })), ...RING.map((t) => ({ ...t, type: t.parent ? "test" : undefined }))];
    await app.start(tasks, [], { search: true, typeFilter: true, types });
    await row(chart, "Alpha").dblclick();
    const form = chart.getByRole("dialog");
    await form.getByLabel("Title").fill("Zulu");
    await form.getByLabel("Type").selectOption("test");
    await form.locator("button[type=submit]").click();
    await expect(form).toHaveCount(0);
    const search = chart.getByRole("searchbox");
    await search.fill("zulu");
    await expect.poll(titles).toEqual(["Phase", "Zulu"]);
    await search.fill("alpha");
    await expect(status(chart)).toContainText("No tasks match");
    await search.fill("");
    await openRing(page, chart);
    await search.fill("harbour");
    await expect.poll(titles).toEqual(["Ring", "Harbour"]);
    await search.fill("");
    await chart.getByRole("button", { name: "Work", exact: true }).click();
    await expect.poll(titles).toEqual(["Phase", "Zulu", "Ring", "Harbour"]);
    await chart.getByRole("button", { name: "Work", exact: true }).click();
    // links alone: the plan stays the stored one, in the chart and in the file
    await app.only({ links: [{ source: "a", target: "h" }], export: ["json"], roadmapDepth: 1, views: ["plan", "roadmap"] });
    await expect.poll(async () => (await shown(page, chart)).links).toBeGreaterThan(0);
    await search.fill("harbour");
    await expect.poll(titles).toEqual(["Ring", "Harbour"]);
    await search.fill("");
    const file = async () => {
        await chart.getByRole("button", { name: "Export" }).click();
        const [download] = await Promise.all([page.waitForEvent("download"), chart.getByRole("menuitem", { name: /JSON/ }).click()]);
        return JSON.parse(await readFile(await download.path(), "utf8"));
    };
    const plan = await file();
    const stored = (await app.read()).tasks.filter((t) => t.start && t.id !== "r");
    const kept = ({ id, title, start, end, type }) => ({ id, title, start, end, type });
    expect(plan.tasks.filter((t) => t.kind === "task").map(kept)).toEqual(stored.filter((t) => t.id !== "p").map(kept));
    expect(plan.links).toEqual([{ id: "a>h>FinishToStart", source: "a", target: "h", type: "FinishToStart" }]);
    // the roadmap has the phase of a task that matches
    await chart.getByRole("button", { name: "Roadmap" }).or(chart.getByRole("tab", { name: "Roadmap" })).or(chart.getByRole("radio", { name: "Roadmap" })).first().click();
    await search.fill("harbour");
    await expect.poll(titles).toEqual(["Ring"]);
    await expect(status(chart)).toHaveText("");
    expect((await file()).tasks.map((t) => t.title)).toEqual(["Ring"]);
});

test("Gantt: a line of text that comes or goes moves no row, so a double-click opens the task under the pointer", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const top = () => row(chart, "Alpha").evaluate((el) => el.getBoundingClientRect().top);
    const before = await top();
    await app.mode({ end: "fail" });
    await drag(page, chart, "Beta");
    await expect(status(chart)).toContainText("could not be saved");
    expect(await top()).toBe(before);
    await row(chart, "Alpha").dblclick();
    await expect(chart.getByRole("dialog").getByLabel("Title")).toHaveValue("Alpha");
    await expect(status(chart)).toHaveText("");
    expect(await top()).toBe(before);
});

test("Gantt: links sent without tasks keep the reader's edits, and tasks without links the dependencies", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    // a line has one more to click on
    const lines = async () => (await shown(page, chart)).links / 2;
    await app.start(TASKS, [{ source: "a", target: "b" }]);
    await row(chart, "Alpha").dblclick();
    await save(page, chart, "Zulu");
    await expect(row(chart, "Zulu")).toBeVisible();
    await app.only({ links: [{ source: "a", target: "b" }, { source: "b", target: "c" }] });
    await expect.poll(lines).toBe(2);
    await expect(row(chart, "Zulu")).toBeVisible();
    // one the reader adds in the form
    await row(chart, "Delta").dblclick();
    await save(page, chart, null);
    await expect.poll(async () => (await app.read()).links.length).toBe(2);
    await expect.poll(lines).toBe(3);
    await app.only({ tasks: TASKS });
    await expect(row(chart, "Alpha")).toBeVisible();
    expect(await lines()).toBe(3);
});

test("Gantt: a phase that loads on demand keeps its links, and stays open when the script sends the tasks", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const tasks = [...TASKS, ...RING].map((t) => (t.id === "d" ? { ...t, dependsOn: ["h"] } : t));
    await app.start(tasks, [{ source: "a", target: "h" }]);
    await openRing(page, chart);
    // one from -Links, one from -DependsOn of a task outside
    await expect.poll(async () => (await shown(page, chart)).links / 2).toBe(2);
    await row(chart, "Harbour").click();
    await app.mode({ rows: true });
    await row(chart, "Harbour").dblclick();
    await save(page, chart, "Harbour 2");
    await expect.poll(async () => (await app.read()).calls).toBe(1);
    await expect(saving(chart)).toHaveText("");
    await expect(row(chart, "Harbour")).toBeVisible();
    await expect(row(chart, "Harbour")).toHaveClass(/wx-selected/);
    await expect(chart.locator(".udgt-panel")).toContainText("Harbour");
    expect((await shown(page, chart)).links / 2).toBe(2);
});

test("Gantt: a task goes into a phase that loads on demand only once the phase is open", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start([...TASKS.slice(0, 4), ...RING, TASKS[4]]);
    await row(chart, "Delta").click();
    await page.keyboard.press("Alt+Shift+ArrowRight");
    await expect(status(chart)).toHaveText('Open "Ring" first: the tasks below it are not loaded yet.');
    expect((await app.read()).calls).toBe(0);
    await openRing(page, chart);
    await row(chart, "Delta").click();
    await page.keyboard.press("Alt+Shift+ArrowRight");
    await expect.poll(async () => (await app.read()).tasks.find((t) => t.id === "d").parent).toBe("r");
    const { tasks } = await app.read();
    // the phase spans both of its tasks
    expect(tasks.find((t) => t.id === "r")).toMatchObject({ start: DAY(15), end: DAY(26) });
});

test("Gantt: a chart that starts in the roadmap shows a phase without dates over its tasks", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start([{ id: "p", title: "Undated", kind: "summary" }, ...TASKS.slice(0, 2).map((t) => ({ ...t, parent: "p" }))], [], { views: ["Roadmap"] });
    await expect(row(chart, "Alpha")).toHaveCount(0);
    await expect(bar(chart, "Undated")).toBeVisible();
    await bar(chart, "Undated").click();
    await expect(chart.locator(".udgt-panel")).toContainText(DAY(1).split("-").reverse().join("/"));
});

test("Gantt: -LoadTasks is asked one question at a time, and once more after the last save", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const delta = async () => (await app.read()).tasks.find((t) => t.id === "d").start;
    const asks = async () => (await app.read()).asks;
    await app.start(TASKS, [], { load: true });
    // the chart's own first question
    await expect.poll(asks).toBe(1);
    await app.reload([2500]);
    await expect.poll(asks).toBe(2);
    // two changes, and the script asks again twice, all while the answer is on its way
    for (const change of [1, 2]) {
        const was = await delta();
        await drag(page, chart, "Delta");
        await expect.poll(delta).not.toBe(was);
        await expect(saving(chart)).toHaveText("");
        await app.reload();
        expect((await app.read()).waiting, `change ${change}`).toBe(1);
    }
    expect(await asks()).toBe(2);
    const moved = (await delta()).split("-").reverse().join("/");
    // the answer from before the changes is not shown, and one question follows it
    await expect.poll(asks).toBe(3);
    await expect.poll(async () => (await app.read()).waiting).toBe(0);
    await page.waitForTimeout(300);
    expect(await asks()).toBe(3);
    await expect(row(chart, "Delta")).toContainText(moved);
});

test("Gantt: a question to -LoadTasks that gets no answer holds up the next one for ten seconds only", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(TASKS, [], { load: true });
    await expect.poll(async () => (await app.read()).asks).toBe(1);
    await app.reload([60000]);
    await expect.poll(async () => (await app.read()).asks).toBe(2);
    await page.evaluate(() => { window.app.tasks[1].title = "Alpha later"; });
    await app.reload();
    await expect(row(chart, "Alpha later")).toBeVisible({ timeout: 15000 });
});

test("Gantt: a first task goes into an empty phase that has dates", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start([...TASKS, { id: "s", title: "Empty", kind: "summary", start: DAY(22), end: DAY(26) }]);
    await row(chart, "Empty").click();
    await chart.getByRole("button", { name: "Add task" }).click();
    await chart.getByRole("dialog").getByLabel("Title").fill("First");
    await chart.getByRole("dialog").getByLabel("Parent").selectOption({ label: "Empty" });
    await chart.getByRole("dialog").locator("button[type=submit]").click();
    await expect(row(chart, "First")).toBeVisible();
    expect((await app.read()).tasks.at(-1)).toMatchObject({ title: "First", parent: "s" });
});

test("Gantt: a phase without dates and its tasks are left out, and nothing else changes", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(TASKS, [{ source: "a", target: "b" }]);
    await expect(chart.locator(".wx-links polyline").first()).toBeVisible();
    const without = await shown(page, chart);
    await app.start([...TASKS, { id: "s", title: "Empty", kind: "summary" }, { id: "u", title: "Undated", parent: "s" }], [{ source: "a", target: "u" }, { source: "s", target: "b" }, { source: "a", target: "b" }]);
    await expect(chart.locator(".wx-links polyline").first()).toBeVisible();
    expect(await shown(page, chart)).toEqual(without);
    await drag(page, chart, "Beta");
    await expect.poll(async () => (await app.read()).calls).toBe(1);
});

test("Gantt: the tasks of a phase asked for before a change are asked for once more", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start([...TASKS, ...RING]);
    await page.evaluate(() => { window.app.late = [1500]; });
    await row(chart, "Ring").click();
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => (await app.read()).asks).toBe(1);
    await drag(page, chart, "Delta");
    // the script of the change stores something in the phase too
    await page.evaluate(() => { window.app.tasks.find((t) => t.id === "h").title = "Harbour later"; });
    await expect(row(chart, "Harbour later")).toBeVisible();
    expect((await app.read()).asks).toBe(2);
});

test("Gantt: a phase that is asked for twice shows the last answer, whichever comes last", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start([...TASKS, ...RING]);
    await openRing(page, chart);
    // new rows ask for the open phase again
    await app.send(undefined, [1200]);
    await expect.poll(async () => (await app.read()).asks).toBe(2);
    await app.send({ id: "h", title: "Harbour later" }, [0]);
    await expect(row(chart, "Harbour later")).toBeVisible();
    await expect.poll(async () => (await app.read()).waiting).toBe(0);
    await page.waitForTimeout(100);
    await expect(row(chart, "Harbour later")).toBeVisible();
    await expect(row(chart, "Harbour")).toHaveCount(1);
});

test("Gantt: a chart mounted again while a column sorts keeps the plan's order", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const titles = async () => (await shown(page, chart)).rows.map((r) => r.split(" ")[0]);
    const tasks = ["Delta", "Alpha", "Gamma", "Beta"].map((title, i) => ({ id: title[0], title, start: DAY(i + 1), end: DAY(i + 2), progress: 0 }));
    await app.start(tasks);
    const head = chart.locator(".wx-table .wx-header .wx-cell").first();
    await head.click();
    await expect.poll(titles).toEqual(["Alpha", "Beta", "Delta", "Gamma"]);
    await app.remount();
    await expect.poll(titles).toEqual(["Alpha", "Beta", "Delta", "Gamma"]);
    await head.click();
    await expect.poll(titles).toEqual(["Gamma", "Delta", "Beta", "Alpha"]);
    await head.click();
    await expect.poll(titles).toEqual(["Delta", "Alpha", "Gamma", "Beta"]);
    await row(chart, "Alpha").click();
    await page.keyboard.press("Alt+Shift+ArrowUp");
    await expect.poll(async () => (await app.read()).tasks.map((t) => t.id).join("")).toBe("ADGB");
});

test("Gantt: a release that SVAR misses takes no bar along", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    // as after a very short click in PSU, where SVAR listens for the release only a moment after the press
    const lose = () => page.evaluate(() => window.addEventListener("mouseup", (e) => e.stopImmediatePropagation(), { capture: true, once: true }));
    // the bar, both ends of it, and the handle of its progress, which stands at 0 %
    for (const at of [0.5, 0.05, 0.98, "handle"]) {
        const box = await bar(chart, "Beta").boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        const handle = at === "handle" && await bar(chart, "Beta").locator(".wx-progress-marker").boundingBox();
        const [x, y] = handle ? [handle.x + handle.width / 2, handle.y + handle.height / 2] : [box.x + box.width * at, box.y + box.height / 2];
        await lose();
        await page.mouse.click(x, y);
        await page.mouse.move(x + 120, y + 5, { steps: 6 });
        expect(await bar(chart, "Beta").boundingBox()).toEqual(box);
        await page.mouse.click(x + 120, y + 90);
        const { calls, tasks } = await app.read();
        expect([calls, tasks]).toEqual([0, TASKS]);
    }
    // a drag still moves it
    await drag(page, chart, "Beta");
    await expect.poll(async () => (await app.read()).calls).toBe(1);
});

test("Gantt: after a move the chart says what was there before, and how many tasks went along", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(TASKS, [{ source: "a", target: "b" }], { scale: "Day" });
    await drag(page, chart, "Alpha");
    await expect(status(chart)).toHaveText(/^"Alpha": now .+, before .*01.*03.*\.$/);
    // the sign says what does not fit
    await row(chart, "Beta").click();
    await expect(chart.locator(".udgt-panel .udgt-broken")).toHaveText('"Beta" starts before "Alpha" ends.');
    await bar(chart, "Beta").hover();
    await expect(page.locator(".udgt-tip .udgt-broken")).toHaveText('"Beta" starts before "Alpha" ends.');
    await drag(page, chart, "Phase");
    await expect(status(chart)).toHaveText(/^"Phase": now .+ Tasks that moved with it: 3$/);
    // the next change takes the line away, a failed one says so instead
    await app.mode({ end: "fail" });
    await drag(page, chart, "Alpha");
    await expect(status(chart)).toHaveText('The change to "Alpha" could not be saved.');
});

test("Gantt: the tooltip shows the dates a drag left", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const tip = page.locator(".udgt-tip span").first();
    await bar(chart, "Delta").hover();
    const before = await tip.textContent();
    await drag(page, chart, "Delta");
    await expect.poll(async () => (await app.read()).calls).toBe(1);
    if (await tip.count()) expect(await tip.textContent()).not.toBe(before);
});

test("Gantt: a search says that phases nobody opened were not searched", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start([...TASKS, ...RING], [], { search: true });
    await chart.getByRole("searchbox").fill("Harbour");
    await expect(status(chart)).toContainText("Not searched: tasks in phases that were never opened.");
    await chart.getByRole("searchbox").fill("");
    await expect(status(chart)).toHaveText("");
    await openRing(page, chart);
    await chart.getByRole("searchbox").fill("Harbour");
    await expect(row(chart, "Harbour")).toBeVisible();
    await expect(status(chart)).toHaveText("");
});

test("Gantt: with a finger a hold moves only the bar of the selected task", async ({ browser, browserName }) => {
    test.skip(browserName !== "chromium", "only Chromium takes touches from a script");
    const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const { chart, app } = await openWithStore(page);
    const client = await context.newCDPSession(page);
    const touch = (type, x, y) => client.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y }] });
    const hold = async () => {
        const box = await bar(chart, "Beta").boundingBox();
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        await touch("touchStart", x, y);
        await page.waitForTimeout(400);
        for (const by of [20, 40, 60]) await touch("touchMove", x + by, y);
        await touch("touchEnd");
        await page.waitForTimeout(100);
        return { x, y };
    };
    await bar(chart, "Beta").scrollIntoViewIfNeeded();
    await hold();
    expect((await app.read()).calls).toBe(0);
    await bar(chart, "Beta").tap();
    await expect(chart.locator(".udgt-panel-title")).toHaveText("Beta");
    await expect(bar(chart, "Beta")).toHaveCSS("outline-style", "solid");
    await expect(bar(chart, "Alpha")).toHaveCSS("outline-style", "none");
    await hold();
    await expect.poll(async () => (await app.read()).calls).toBe(1);
    // a finger beside a short bar takes it too
    await app.start(TASKS, [], { scale: "Month" });
    await expect(async () => {
        const box = await bar(chart, "Alpha").boundingBox();
        expect(box.width).toBeLessThan(30);
        await page.touchscreen.tap(box.x + box.width + 5, box.y + box.height / 2);
        await expect(chart.locator(".udgt-panel-title")).toHaveText("Alpha", { timeout: 500 });
    }).toPass({ timeout: 8000 });
    await context.close();
});

test("Gantt: a week starts on Monday, and a weekend is shaded over the whole chart", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(TASKS, [], { scale: "Week", highlightWeekend: true });
    // the bar of a Monday stands at the left edge of its week
    const week = chart.locator(".wx-scale .wx-cell", { hasText: /^W9$/ });
    await expect.poll(async () => Math.abs((await week.boundingBox()).x - (await bar(chart, "Alpha").boundingBox()).x)).toBeLessThan(3);
    await app.start(TASKS, [], { scale: "Day", highlightWeekend: true });
    const shaded = chart.locator(".wx-gantt-holidays > *");
    await expect(shaded.first()).toBeVisible();
    const [head, body] = [await chart.locator(".wx-scale .udgt-weekend").first().boundingBox(), await shaded.first().boundingBox()];
    expect(Math.abs(head.x - body.x)).toBeLessThan(2);
    expect(body.height).toBeGreaterThan(100);
});

/** Numbers that look random and are the same in every run. */
function numbers(seed) {
    let state = seed;
    return (below) => {
        state = (state * 1103515245 + 12345) % 2147483648;
        return Math.floor(state / 65536) % below;
    };
}

/** One step of a reader, or of the app around the chart. */
async function step(page, chart, app, next) {
    const name = ["Alpha", "Beta", "Gamma", "Delta", "Harbour"][next(5)];
    const action = ["drag", "resize", "order", "delete", "form", "add", "link", "rows", "remount", "links", "branch", "search", "sort", "reload", "late"][next(15)];
    // the script of the step before has begun, and with its own mode
    await page.waitForTimeout(50);
    const mode = { end: ["ok", "ok", "ok", "fail", "lost"][next(5)], ms: [10, 120, 350][next(3)], rows: next(3) === 0 };
    await app.mode(mode);
    const said = `${action} ${name} ${mode.end} ${mode.ms}${mode.rows ? " rows" : ""}`;
    // a delete stored only now, or tasks sent, can take the row away
    const there = (click) => row(chart, name)[click]({ timeout: 2000 }).then(() => true, async (error) => {
        if (await row(chart, name).count()) throw error;
        return false;
    });
    if (action === "remount") {
        await app.remount();
        await expect(chart.locator(".wx-bar").first()).toBeVisible();
    }
    else if (action === "rows") {
        // an app that sends its rows while its own script stores them would read half of them
        if (!(await app.read()).running) await app.send();
    }
    else if (action === "links") {
        if (!(await app.read()).running) await app.only({ links: (await app.read()).links });
    }
    else if (action === "reload") await app.reload([[0, 150, 400][next(3)], [0, 300][next(2)]]);
    else if (action === "late") {
        // the phase loads twice: the first answer may come last
        const late = [150, 400][next(2)];
        if (!(await app.read()).running) {
            await app.send(undefined, [late, 0]);
            await app.send();
        }
    }
    else if (action === "branch") await openRing(page, chart, app);
    else if (action === "sort") await chart.locator(".wx-table .wx-header .wx-cell").first().click();
    else if (action === "search") {
        const search = chart.getByRole("searchbox");
        await search.fill(name);
        // the stored title, once nothing is saved any more
        if (!(await app.read()).running) await expect(async () => {
            const { tasks, running } = await app.read();
            const there = tasks.some((t) => t.title.includes(name)) && (name !== "Harbour" || await row(chart, name).count());
            if (!running && there) expect(await row(chart, name).count()).toBe(1);
        }).toPass({ timeout: 3000 });
        await search.fill("");
    }
    else if (action === "add") {
        const add = chart.getByRole("button", { name: "Add task" });
        if (await add.getAttribute("aria-disabled")) return said;
        await add.click();
        await save(page, chart, "New");
    }
    else if (!(await bar(chart, name).count())) return `${said} (gone)`;
    else if (action === "drag") await drag(page, chart, name);
    else if (action === "resize") await drag(page, chart, name, 1);
    else if (action === "link" || action === "form") {
        if (!(await there("dblclick"))) return `${said} (gone)`;
        await save(page, chart, action === "form" ? `${name} ${next(9)}` : null);
    }
    else {
        if (!(await there("click"))) return `${said} (gone)`;
        await page.keyboard.press(action === "delete" ? "Delete" : `Alt+Shift+Arrow${next(2) ? "Up" : "Down"}`);
    }
    await page.waitForTimeout(next(3) * 40);
    return said;
}

/** Saves the form with a title, or with the first dependency it offers; one that fails is closed. */
async function save(page, chart, title) {
    const form = chart.getByRole("dialog");
    if (!(await form.count())) return;
    const links = form.getByRole("combobox", { name: "Add a dependency" });
    if (title) await form.getByLabel("Title").fill(title);
    else if (await links.count()) await links.selectOption({ index: 1 });
    await form.locator("button[type=submit]").click();
    await expect(form.locator("button[type=submit][aria-disabled]")).toHaveCount(0);
    await expect(async () => {
        if (await form.count()) await page.keyboard.press("Escape");
        const discard = chart.locator("dialog .udgt-button-danger");
        if (await discard.count()) await discard.click();
        expect(await chart.locator("dialog").count()).toBe(0);
    }).toPass();
}

for (const first of [1, 6, 11]) {
    test(`Gantt: whatever is changed, saved, failed or sent, the chart shows what is stored (sequences ${first} to ${first + 4})`, async ({ page }) => {
        test.setTimeout(120000);
        const { chart, app } = await openWithStore(page);
        for (let seed = first; seed < first + 5; seed++) {
            const next = numbers(seed * 7919);
            const steps = [];
            await app.start([...TASKS, ...RING], [], { search: true, load: seed % 2 === 0 });
            await expect(row(chart, "Alpha")).toBeVisible();
            for (let i = 0; i < 8; i++) steps.push(await step(page, chart, app, next));
            // a script starts a moment after the reader's last step
            await page.waitForTimeout(100);
            await expect.poll(async () => { const { running, waiting } = await app.read(); return running + waiting; }).toBe(0);
            await expect(saving(chart)).toHaveText("");
            // a third click on the head of a sorted column brings the plan's order back
            const head = chart.locator(".wx-table .wx-header .wx-cell").first();
            for (let sorted = steps.filter((s) => s.startsWith("sort")).length; sorted % 3; sorted++) await head.click();
            await openRing(page, chart, app);
            const seen = await shown(page, chart);
            const { tasks, links, most } = await app.read();
            const story = `sequence ${seed}: ${steps.join(", ")}`;
            expect(most, story).toBeLessThanOrEqual(1);
            // a chart that never saw the changes draws the stored plan
            await app.start(tasks, links);
            await expect(row(chart, "Harbour")).toHaveCount(0);
            await openRing(page, chart, app);
            await expect(async () => expect(await shown(page, chart), story).toEqual(seen)).toPass({ timeout: 5000 });
        }
    });
}
