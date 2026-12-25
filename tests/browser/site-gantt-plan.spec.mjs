// How the Gantt chart holds, loads and saves its plan, on the documentation site in a real browser: the chart
// shows what the app's script stored, however the script ends and whatever comes meanwhile. Build the site
// first (see site.spec.mjs).
import { test, expect } from "@playwright/test";
import { DAY, TASKS, RING, row, bar, status, saving, openWithStore, drag, openRing, shown, save, file } from "./gantt-store.mjs";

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

/** The dependencies the reader sees, by the file: source, target and kind. */
const links = async (page, chart) => (await file(page, chart)).links.map((l) => `${l.source}>${l.target} ${l.type}`).sort();
const JSON_ONLY = { export: ["json"] };
/** The tasks with ids that a task depends on, as in a column of the app's table. */
const waiting = (tasks, waits) => tasks.map((t) => (waits[t.id] ? { ...t, dependsOn: waits[t.id] } : t));
/** Saves a task's form with another kind of its first dependency. */
async function retype(chart, title, type) {
    await row(chart, title).dblclick();
    const form = chart.getByRole("dialog");
    await form.getByRole("combobox", { name: /^Depends on: / }).first().selectOption(type);
    await form.locator("button[type=submit]").click();
    await expect(form).toHaveCount(0);
}

test("Gantt: a dependency in -Links and in DependsOn stays while one of them names it", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(waiting(TASKS, { b: ["a"] }), [{ source: "a", target: "b" }], JSON_ONLY);
    expect(await links(page, chart)).toEqual(["a>b FinishToStart"]);
    await app.only({ tasks: TASKS });
    expect(await links(page, chart)).toEqual(["a>b FinishToStart"]);
    await app.only({ links: [] });
    await expect.poll(() => links(page, chart)).toEqual([]);
});

test("Gantt: a dependency of DependsOn with another kind stays when the tasks come without it, and across a remount", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(waiting(TASKS, { b: ["a"], c: ["b"] }), [], JSON_ONLY);
    await retype(chart, "Beta", "s2s");
    await expect.poll(async () => (await app.read()).links).toEqual([{ source: "a", target: "b", type: "StartToStart" }]);
    const now = ["a>b StartToStart", "b>c FinishToStart"];
    expect(await links(page, chart)).toEqual(now);
    await app.remount();
    await expect(bar(chart, "Beta")).toBeVisible();
    expect(await links(page, chart)).toEqual(now);
    // the script took it out of the tasks' column, and sends the tasks alone
    await app.only({ tasks: (await app.read()).tasks });
    expect(await links(page, chart)).toEqual(now);
    // the next one fails: the kind before it is back
    await app.mode({ end: "fail" });
    await retype(chart, "Gamma", "e2e").catch(() => {});
    await expect(chart.locator("dialog").getByRole("alert")).toBeVisible();
    expect((await app.read()).links).toHaveLength(1);
});

test("Gantt: a phase counts a milestone with its own day, when it opens and after a change", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const phase = async () => { const { start, end } = (await file(page, chart)).tasks.find((t) => t.id === "p"); return [start, end]; };
    const tasks = [TASKS[0], { id: "m", title: "Mark", parent: "p", start: DAY(1), progress: 0 }, { ...TASKS[2] }, TASKS[4]];
    for (const dates of [{}, { start: DAY(1), end: DAY(8) }]) {
        await app.start([{ ...tasks[0], ...dates }, ...tasks.slice(1)], [], JSON_ONLY);
        await expect(bar(chart, "Beta")).toBeVisible();
        expect(await phase()).toEqual([DAY(1), DAY(8)]);
        await drag(page, chart, "Beta", 1);
        await expect.poll(async () => (await app.read()).tasks.find((t) => t.id === "b").end > DAY(8)).toBe(true);
        const { tasks: stored } = await app.read();
        const beta = stored.find((t) => t.id === "b");
        expect(await phase()).toEqual([DAY(1), beta.end]);
        expect(stored.find((t) => t.id === "p")).toMatchObject({ start: DAY(1), end: beta.end });
    }
});

test("Gantt: a phase whose last task goes keeps its dates until the app sends the tasks", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start([TASKS[0], TASKS[1], TASKS[4]], [], { ...JSON_ONLY, keeps: { phases: false } });
    await row(chart, "Alpha").click();
    await page.keyboard.press("Delete");
    await expect.poll(async () => (await app.read()).tasks.length).toBe(2);
    expect((await file(page, chart)).tasks.find((t) => t.id === "p")).toMatchObject({ start: DAY(1), end: DAY(3) });
    await app.send();
    await expect(row(chart, "Phase")).toHaveCount(0);
});

test("Gantt: -Reload while a change is saved is asked after a remount too", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(TASKS, [], { load: true });
    await expect.poll(async () => (await app.read()).asks).toBe(1);
    await app.mode({ ms: 1500 });
    await drag(page, chart, "Delta");
    await expect(saving(chart)).toHaveText("Saving…");
    await app.reload();
    await app.remount();
    await page.evaluate(() => { window.app.tasks[1].title = "Alpha later"; });
    await expect(row(chart, "Alpha later")).toBeVisible();
    expect((await app.read()).asks).toBe(2);
});

for (const asked of [true, false]) {
    test(`Gantt: an answer of -LoadTasks right after a remount keeps the dependencies sent before it (${asked ? "asked before the remount" : "-Reload came with it"})`, async ({ page }) => {
        const { chart, app } = await openWithStore(page);
        await app.start(TASKS, [], { ...JSON_ONLY, load: true });
        await expect.poll(async () => (await app.read()).asks).toBe(1);
        await app.only({ links: [{ source: "a", target: "d" }] });
        expect(await links(page, chart)).toEqual(["a>d FinishToStart"]);
        // the question before the remount is slow, the one after it is answered at once
        await page.evaluate((late) => { window.app.reload(late); if (!late.length) window.app.remount(); }, asked ? [300] : []);
        await expect.poll(async () => (await app.read()).asks).toBe(2);
        if (asked) await app.remount();
        await expect.poll(async () => { const { asks, waiting } = await app.read(); return [asks, waiting]; }).toEqual([asked ? 3 : 2, 0]);
        await expect(bar(chart, "Alpha")).toBeVisible();
        expect(await links(page, chart)).toEqual(["a>d FinishToStart"]);
    });
}

test("Gantt: marked dates sent before a remount stay, until the app sends others", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const first = [{ date: DAY(5), text: "First" }];
    await app.start(TASKS, [], { ...JSON_ONLY, markers: first });
    const markers = async () => (await file(page, chart)).markers.map((m) => m.text);
    expect(await markers()).toEqual(["First"]);
    await app.only({ markers: [{ date: DAY(9), text: "Sent" }] });
    expect(await markers()).toEqual(["Sent"]);
    await app.remount();
    await expect(bar(chart, "Alpha")).toBeVisible();
    expect(await markers()).toEqual(["Sent"]);
    await app.only({ markers: [] });
    expect(await markers()).toEqual([]);
});

test("Gantt: a phase that is not open takes no new task, in the menu and in the form", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start([...TASKS, ...RING]);
    await row(chart, "Ring").click({ button: "right" });
    await page.locator(".wx-menu").getByText("Add task", { exact: true }).hover();
    await page.locator(".wx-menu").getByText("Add below as a child").click();
    await expect(status(chart)).toHaveText('Open "Ring" first: the tasks below it are not loaded yet.');
    await expect(chart.getByRole("dialog")).toHaveCount(0);
    const parents = async () => {
        await chart.getByRole("button", { name: "Add task" }).click();
        const names = await chart.getByRole("dialog").getByLabel("Parent").locator("option").allInnerTexts();
        await page.keyboard.press("Escape");
        return names;
    };
    expect(await parents()).not.toContain("Ring");
    await openRing(page, chart);
    expect(await parents()).toContain("Ring");
});

test("Gantt: the file from a roadmap of two levels says that tasks of a closed phase are missing", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start([...TASKS, ...RING], [], { ...JSON_ONLY, views: ["Roadmap"], roadmapDepth: 2 });
    await expect(bar(chart, "Ring")).toBeVisible();
    await file(page, chart);
    await expect(status(chart)).toHaveText("The file has no tasks of branches that were never opened.");
});

test("Gantt: a far date from a phase loaded on demand, or from the form, leaves the finer scales out", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const cells = () => chart.evaluate((root) => root.querySelector(".wx-bars").getBoundingClientRect().width);
    const zoomIn = chart.getByRole("button", { name: "Zoom in" });
    const checkScale = async () => {
        // as far in as it goes: with days, the scale would be millions of pixels wide
        for (let n = 0; n < 12; n++) await zoomIn.click();
        expect(await cells()).toBeLessThan(100000 * 160);
    };
    const far = RING.map((t) => (t.id === "h" ? { ...t, end: "9999-12-31", dependsOn: ["d"] } : t));
    await app.start([...TASKS, ...far], [{ source: "a", target: "b" }], { scale: "Day", ...JSON_ONLY });
    await openRing(page, chart);
    await expect(row(chart, "Harbour")).toBeVisible();
    await expect(row(chart, "Alpha")).toBeVisible();
    // the plan has the dependency that came with the phase
    expect(await links(page, chart)).toEqual(["a>b FinishToStart", "d>h FinishToStart"]);
    await checkScale();
    expect((await app.read()).tasks).toHaveLength(TASKS.length + 2);
    await app.start(TASKS, [], { scale: "Day" });
    await row(chart, "Delta").dblclick();
    await chart.getByRole("dialog").getByLabel("End", { exact: true }).fill("9999-12-31");
    await save(page, chart, "Delta far");
    await expect(row(chart, "Delta far")).toBeVisible();
    await checkScale();
    expect((await app.read()).tasks.find((t) => t.id === "d").end).toBe("9999-12-31");
});

test("Gantt: the browser asks before the page is left only while a change is saved", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const asks = () => page.evaluate(() => !window.dispatchEvent(new Event("beforeunload", { cancelable: true })));
    expect(await asks()).toBe(false);
    await app.mode({ ms: 1500 });
    await drag(page, chart, "Delta");
    await expect(saving(chart)).toHaveText("Saving…");
    expect(await asks()).toBe(true);
    await expect.poll(async () => (await app.read()).running).toBe(0);
    await expect.poll(asks).toBe(false);
});

test("Gantt: Get-UDElement gets the view and the selected task, never its fields, its details or the other tasks", async ({ page }) => {
    await page.addInitScript(() => {
        const topics = new Map();
        window.UniversalDashboard = {
            subscribe: (topic, run) => { const token = { topic, run }; topics.set(token, topic); return token; },
            unsubscribe: (token) => topics.delete(token),
            publish: (topic, event) => [...topics.keys()].filter((t) => t.topic === topic).forEach((t) => t.run(topic, event))
        };
    });
    const { chart, app } = await openWithStore(page);
    await app.start(TASKS.map((t) => ({ ...t, fields: { salary: "secret-field" }, details: [{ label: "Note", kind: "text", value: "secret-detail" }] })), [], { columns: [{ name: "title" }, { name: "salary", label: "Salary" }] });
    await row(chart, "Beta").click();
    const state = () => page.evaluate(() => {
        let answer;
        window.UniversalDashboard.publish(window.app.id, { type: "requestState", callback: (s) => { answer = s; } });
        return answer;
    });
    await expect.poll(async () => (await state()).selected?.id).toBe("b");
    const now = await state();
    expect(Object.keys(now).sort()).toEqual(["enlarged", "hiddenTypes", "panelCollapsed", "scale", "search", "selected", "view"]);
    expect(JSON.stringify(now)).not.toMatch(/secret|Alpha/);
});

test("Gantt: the export holds the tasks the search shows, and the roadmap offers no edit", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(TASKS, [{ source: "a", target: "b" }], { ...JSON_ONLY, search: true, views: ["plan", "roadmap"] });
    await expect(chart.getByRole("button", { name: "Add task" })).toBeVisible();
    await chart.getByRole("searchbox").fill("Beta");
    await expect(row(chart, "Alpha")).toHaveCount(0);
    const { tasks, links: lines } = await file(page, chart);
    expect([tasks.map((t) => t.id), lines]).toEqual([["p", "b"], []]);
    await chart.getByRole("searchbox").fill("");
    await chart.getByRole("button", { name: "Roadmap" }).click();
    await expect(chart.getByRole("button", { name: "Add task" })).toHaveCount(0);
    await bar(chart, "Delta").click();
    await page.keyboard.press("Delete");
    await bar(chart, "Delta").dblclick();
    await expect(chart.locator("dialog")).toHaveCount(0);
    expect((await app.read()).calls).toBe(0);
});

test("Gantt: the form refuses a date that is none", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await row(chart, "Delta").dblclick();
    const form = chart.getByRole("dialog");
    const end = form.getByLabel("End", { exact: true });
    // what a browser's date field gives for a year of five digits
    await end.evaluate((el) => {
        el.type = "text";
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, "12027-03-19");
        el.dispatchEvent(new Event("input", { bubbles: true }));
    });
    await form.locator("button[type=submit]").click();
    await expect(end).toHaveAttribute("aria-invalid", "true");
    // a year typed half
    await end.fill("0202-03-19");
    await form.locator("button[type=submit]").click();
    await expect(end).toHaveAttribute("aria-invalid", "true");
    expect((await app.read()).calls).toBe(0);
});

test("Gantt: a year typed digit by digit into the start keeps the length, also over a remount after another start", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await row(chart, "Delta").dblclick();
    const form = chart.getByRole("dialog");
    const [start, end] = ["Start", "End"].map((name) => form.getByLabel(name, { exact: true }));
    const [from, to] = [await start.inputValue(), await end.inputValue()];
    // what a browser's date field gives on the way to 2028
    for (const year of ["0002", "0020", "0202", "2028"]) await start.fill(year + from.slice(4));
    const days = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
    expect(days(await start.inputValue(), await end.inputValue())).toBe(days(from, to));
    expect((await end.inputValue()).slice(0, 4)).toBe("2028");
    await start.fill("0002-03-20");
    await app.remount();
    await expect(start).toHaveValue("0002-03-20");
    await start.fill("2029-03-20");
    expect(days(await start.inputValue(), await end.inputValue())).toBe(days(from, to));
});
