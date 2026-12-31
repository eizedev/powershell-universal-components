// The Gantt chart on the documentation site, in a real browser: what a reader sees and does. How the plan is
// held, loaded and saved is in site-gantt-plan.spec.mjs. Build the site first (see site.spec.mjs).
import { test, expect } from "@playwright/test";
import { DAY, TASKS, RING, row, bar, status, saving, open, openWithStore, drag, reach, openRing, shown, save, file } from "./gantt-store.mjs";
import { collectPageErrors } from "./page-errors.mjs";
import { contrast } from "../js/stylesheet.js";

const PLAN = "what-has-to-happen-before-the-new-cluster-goes-live";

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
    // SVAR gives the clicked row the focus a moment later; a reader's click on the field comes after that
    await chart.getByRole("searchbox").click();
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
    await app.mode({ ms: "held" });
    await page.keyboard.press("Delete");
    await expect(chart.getByRole("alertdialog")).toContainText("Alpha");
    await chart.getByRole("alertdialog").getByRole("button", { name: "Delete" }).press("Enter");
    await expect(saving(chart)).toHaveText("Saving…");
    await expect(chart).not.toContainText("Deleted.");
    await app.finish();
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
    const plan = await file(page, chart);
    const stored = (await app.read()).tasks.filter((t) => t.start && t.id !== "r");
    const kept = ({ id, title, start, end, type }) => ({ id, title, start, end, type });
    expect(plan.tasks.filter((t) => t.kind === "task").map(kept)).toEqual(stored.filter((t) => t.id !== "p").map(kept));
    expect(plan.links).toEqual([{ id: "a>h>FinishToStart", source: "a", target: "h", type: "FinishToStart" }]);
    // the roadmap has the phase of a task that matches
    await chart.getByRole("button", { name: "Roadmap" }).or(chart.getByRole("tab", { name: "Roadmap" })).or(chart.getByRole("radio", { name: "Roadmap" })).first().click();
    await search.fill("harbour");
    await expect.poll(titles).toEqual(["Ring"]);
    await expect(status(chart)).toHaveText("");
    expect((await file(page, chart)).tasks.map((t) => t.title)).toEqual(["Ring"]);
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
    await app.mode({ end: "fail" });
    // also where the rows are scrolled to their end, and the line gives them its height back
    await page.keyboard.press("Escape");
    await app.start([...TASKS, ...["Echo", "Foxtrot", "Golf", "Hotel"].map((title) => ({ ...TASKS[4], id: title, title }))]);
    await drag(page, chart, "Beta");
    await expect(status(chart)).toContainText("could not be saved");
    await reach(chart, "Hotel");
    await row(chart, "Golf").dblclick({ delay: 100 });
    await expect(chart.getByRole("dialog").getByLabel("Title")).toHaveValue("Golf");
});

test("Gantt: the page scrolls to the panel only after a double-click, which opens the task under the pointer", async ({ page }) => {
    const { chart } = await openWithStore(page);
    // the panel starts below the window's edge
    const panel = chart.locator(".udgt-panel");
    await chart.evaluate((el) => window.scrollBy(0, el.querySelector(".udgt-panel").getBoundingClientRect().top - window.innerHeight));
    await row(chart, "Beta").dblclick({ delay: 100 });
    await expect(chart.getByRole("dialog").getByLabel("Title")).toHaveValue("Beta");
    await page.keyboard.press("Escape");
    // a press that follows at once keeps the page where it is
    await chart.evaluate((el) => window.scrollBy(0, el.querySelector(".udgt-panel").getBoundingClientRect().top - window.innerHeight));
    await row(chart, "Alpha").click();
    await page.mouse.down();
    const at = await page.evaluate(() => window.scrollY);
    await page.waitForTimeout(700);
    expect(await page.evaluate(() => window.scrollY)).toBe(at);
    await page.mouse.up();
    await row(chart, "Gamma").click();
    await expect(panel).toBeInViewport({ ratio: 0.95 });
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

test("Gantt: a drag is saved also when press, move and release come before the chart is drawn again", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const beta = async () => (await app.read()).tasks.find((t) => t.id === "b");
    for (const at of ["start", "middle", "end", "handle"]) {
        await app.start(TASKS, [], { scale: "Day" });
        await expect(bar(chart, "Beta")).toBeVisible();
        const before = await beta();
        // as on a slow computer, where the browser hands over all of them at once
        await bar(chart, "Beta").evaluate(async (el, place) => {
            const box = el.getBoundingClientRect();
            const target = place === "handle" ? el.querySelector(".wx-progress-marker") : el.querySelector(".wx-content") ?? el;
            const x = box.left + { start: 3, middle: box.width / 2, end: box.width - 3, handle: 0 }[place];
            const fire = async (type, by, buttons) => {
                target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, view: window, clientX: x + by, clientY: box.top + box.height / 2, buttons, detail: 1 }));
                // the microtasks a browser runs after each event, in the same task
                for (let n = 0; n < 5; n++) await null;
            };
            const by = place === "start" ? -60 : 60;
            await fire("mousedown", 0, 1);
            for (const part of [0.25, 0.5, 1]) await fire("mousemove", by * part, 1);
            await fire("mouseup", by, 0);
            await fire("click", by, 0);
        }, at);
        await expect.poll(async () => (await app.read()).calls, at).toBe(1);
        await expect.poll(async () => JSON.stringify(await beta()) !== JSON.stringify(before), at).toBe(true);
        const now = await beta();
        expect([now.start !== before.start, now.end !== before.end, now.progress > 0], at).toEqual({ start: [true, false, false], middle: [true, true, false], end: [false, true, false], handle: [false, false, true] }[at]);
        const box = await bar(chart, "Beta").boundingBox();
        await page.mouse.move(box.x + 200, box.y + 60);
        expect(await bar(chart, "Beta").boundingBox(), at).toEqual(box);
        // and the next click counts
        await bar(chart, "Delta").click();
        await expect(chart.locator(".udgt-panel")).toContainText("Delta");
    }
});

for (const id of ["O'Brien", 'say "hi"', "DOMAIN\\user", "c:\\"]) {
    test(`Gantt: a task with the id ${id} takes the focus, moves and comes back in the export`, async ({ page }) => {
        const errors = [];
        page.on("pageerror", (e) => errors.push(e.message));
        const { chart, app } = await openWithStore(page);
        await app.start([{ id: "x", title: "First" }, { id, title: "Second" }, { id: "z", title: "Third" }].map((t, i) => ({ ...t, start: DAY(i + 1), end: DAY(i + 3) })), [], { export: ["json"] });
        await bar(chart, "First").click();
        await page.keyboard.press("ArrowDown");
        await expect(bar(chart, "Second")).toBeFocused();
        await drag(page, chart, "Second");
        await expect.poll(async () => (await app.read()).tasks.find((t) => t.id === id).start).not.toBe(DAY(2));
        await bar(chart, "Second").click({ button: "right" });
        await expect(chart.locator(".wx-menu")).toBeVisible();
        await page.keyboard.press("Escape");
        expect((await file(page, chart)).tasks.map((t) => t.id)).toEqual(["x", id, "z"]);
        expect(errors).toEqual([]);
    });
}

test("Gantt: a collapsed panel stays so until its button opens it, and nothing is lost meanwhile", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(TASKS, [{ source: "a", target: "b" }], { confirmDelete: true });
    await chart.getByRole("button", { name: "Fit to width" }).click();
    const panel = chart.locator(".udgt-panel");
    const collapsed = () => expect(panel.getByRole("button", { name: "Show details" })).toHaveAttribute("aria-expanded", "false");
    await panel.getByRole("button", { name: "Hide details" }).click();
    await bar(chart, "Alpha").click();
    await collapsed();
    await row(chart, "Beta").click();
    await collapsed();
    // a dependency: the line is selected, and Delete asks for it
    await page.mouse.click(...await onLine(chart));
    await collapsed();
    await page.keyboard.press("Delete");
    await expect(chart.getByRole("alertdialog")).toContainText("Alpha");
    await chart.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
    await expect(status(chart)).toHaveText("Deleted.");
    expect((await shown(page, chart)).links).toBe(0);
    // a failed save says so
    await app.mode({ end: "fail" });
    await drag(page, chart, "Delta");
    await expect(status(chart)).toHaveText('The change to "Delta" could not be saved.');
    await collapsed();
    await app.mode({});
    await app.remount();
    await expect(bar(chart, "Alpha")).toBeVisible();
    await collapsed();
    // a new task
    await chart.getByRole("button", { name: "Add task" }).click();
    await save(page, chart, "Echo");
    await expect(row(chart, "Echo")).toBeVisible();
    await collapsed();
    await panel.getByRole("button", { name: "Show details" }).click();
    await expect(chart.locator(".udgt-panel-title")).toHaveText("Echo");
});

test("Gantt: the frame's buttons share the row of the tools while nothing stands at the start of the first row", async ({ page, browserName }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    const { chart, app } = await openWithStore(page);
    const rows = chart.locator(".udgt-bar");
    const tools = chart.locator(".udgt-view-bar");
    const buttons = ["Export", "Enlarge", "Full screen"];
    const props = { export: ["Csv"], views: ["Plan", "Roadmap"], search: false, typeFilter: false, panel: false, onCreate: null };
    // every button of the row whole inside the frame
    const whole = () => tools.evaluate((el) => {
        const frame = el.getBoundingClientRect();
        return [...el.querySelectorAll("button")].filter((b) => {
            const box = b.getBoundingClientRect();
            return box.left < frame.left || box.right > frame.right || box.top < frame.top || box.bottom > frame.bottom;
        }).length === 0;
    });
    const lines = () => tools.evaluate((el) => new Set([...el.children].map((c) => Math.round(c.getBoundingClientRect().top))).size);
    await app.start(TASKS, [], props);
    await expect(rows).toHaveCount(1);
    for (const name of buttons) await expect(tools.getByRole("button", { name })).toBeVisible();
    expect(await whole()).toBe(true);
    expect(await lines()).toBe(1);
    // the keyboard goes through the row from its start to its end; Safari on a Mac takes buttons only with Alt
    const tab = browserName === "webkit" && process.platform === "darwin" ? "Alt+Tab" : "Tab";
    await tools.getByRole("button", { name: "Roadmap" }).focus();
    for (const name of buttons) {
        await page.keyboard.press(tab);
        await expect(tools.getByRole("button", { name })).toBeFocused();
    }
    // Enlarge and Reduce are the same button, which keeps the focus
    await tools.getByRole("button", { name: "Enlarge" }).press("Enter");
    await expect(tools.getByRole("button", { name: "Reduce" })).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(tools.getByRole("button", { name: "Enlarge" })).toBeVisible();
    // the menu opens over the chart and inside the frame
    await tools.getByRole("button", { name: "Export" }).click();
    await expect(chart.getByRole("menuitem", { name: "CSV" })).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Escape");
    // too narrow for the texts: they stay, and the frame's buttons take a line of their own at the row's end
    await tools.evaluate((el) => { el.style.maxWidth = "700px"; });
    // the row is measured in the frame after its change
    await expect(tools).toHaveAttribute("data-wrapped", "");
    expect(await lines()).toBe(2);
    await expect(tools).not.toHaveAttribute("data-compact");
    expect(await whole()).toBe(true);
    const box = (name) => tools.getByRole("button", { name }).boundingBox();
    const [plan, full, frame] = [await box("Plan"), await box("Full screen"), await tools.boundingBox()];
    expect(full.y).toBeGreaterThan(plan.y + plan.height);
    expect(frame.x + frame.width - full.x - full.width).toBeLessThan(20);
    await expect(tools.getByRole("button", { name: "Enlarge" }).locator(".udgt-label")).toHaveCSS("position", "static");
    await tools.evaluate((el) => { el.style.maxWidth = ""; });
    await expect(tools).not.toHaveAttribute("data-wrapped");
    expect(await lines()).toBe(1);
    // narrower still: icons, and nothing is cut off
    for (const width of [1000, 920, 760, 620, 540]) {
        await page.setViewportSize({ width, height: 900 });
        await expect.poll(whole, { message: `at ${width}` }).toBe(true);
        for (const name of buttons) await expect(tools.getByRole("button", { name })).toBeVisible();
    }
    // a search or a filter takes the first row, with the buttons at its end
    await page.setViewportSize({ width: 1280, height: 900 });
    await app.start(TASKS, [], { ...props, search: true });
    await expect(rows).toHaveCount(2);
    await expect(tools.getByRole("button", { name: "Enlarge" })).toHaveCount(0);
    await expect(chart.locator(".udgt-data-bar").getByRole("button", { name: "Enlarge" })).toBeVisible();
    // without tools and with one view the buttons still have a row
    await app.start(TASKS, [], { toolbar: false, views: ["Plan"], search: false, typeFilter: false });
    await expect(rows).toHaveCount(1);
    await expect(tools.getByRole("button", { name: "Enlarge" })).toBeVisible();
});

test("Gantt: a phase is filled and bold, its title measured so, and the tooltip names it", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start([...TASKS, { id: "q", title: "A phase with a long name" }, { id: "q1", title: "Epsilon", parent: "q", start: DAY(8), end: DAY(9) }]);
    const style = (el) => el.evaluate((e) => ({ weight: getComputedStyle(e).fontWeight, color: getComputedStyle(e).color }));
    const title = (name) => bar(chart, name).locator(".udgt-task-title");
    const [phase, beside, task] = [await style(title("Phase")), await style(title("A phase with a long name")), await style(title("Delta"))];
    expect([phase.weight, beside.weight, task.weight]).toEqual(["600", "600", "400"]);
    // beside its bar the title has the colour of every other text
    await expect(bar(chart, "A phase with a long name").locator(".udgt-task")).toHaveClass(/udgt-outside/);
    expect(beside.color).toBe(task.color);
    expect(phase.color).not.toBe(task.color);
    expect((await style(row(chart, "Phase").locator(".udgt-phase"))).weight).toBe("600");
    await expect(row(chart, "Delta").locator(".udgt-phase")).toHaveCount(0);
    // no title that stands in its bar is cut off
    expect(await chart.locator(".wx-summary .udgt-task:not(.udgt-outside) .udgt-task-title").evaluateAll((all) => all.filter((e) => e.scrollWidth > e.clientWidth).length)).toBe(0);
    await bar(chart, "Phase").hover();
    // the text a reader sees, which is empty until the tooltip is visible
    await expect(chart.locator(".udgt-tip > *")).toHaveText(["Phase", "Phase", /./, "Progress: 0 %"], { useInnerText: true });
    await bar(chart, "Delta").hover();
    await expect(chart.locator(".udgt-tip strong")).toHaveText("Delta");
    await expect(chart.locator(".udgt-tip > *")).toHaveCount(3);
});

test("Gantt: details whose script PSU did not run could not be loaded, an empty answer is no failure", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    for (const [detail, count] of [[{}, 1], ["", 0]]) {
        await app.start(TASKS, [], { detail });
        await bar(chart, "Alpha").click();
        await expect(chart.locator(".udgt-panel-title")).toHaveText("Alpha");
        await expect(chart.getByText("The details could not be loaded")).toHaveCount(count);
    }
});

// what a browser paints for the phase of TASKS, half done, with these properties set by the app: the colours as [r, g, b]
async function phaseColours(page, chart, theme, properties) {
    return bar(chart, "Phase").evaluate((el, [mode, set]) => {
        const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
        const painted = (colour) => {
            pen.fillStyle = colour;
            pen.fillRect(0, 0, 1, 1);
            return [...pen.getImageData(0, 0, 1, 1).data].slice(0, 3);
        };
        const root = document.documentElement;
        const before = root.dataset.theme;
        root.dataset.theme = mode;
        for (const [name, value] of Object.entries(set)) root.style.setProperty(name, value);
        const progress = el.querySelector(".wx-progress-percent");
        const [title, fill, done, line] = [getComputedStyle(el.querySelector(".udgt-task")).color, getComputedStyle(el).backgroundColor, getComputedStyle(progress).backgroundColor, getComputedStyle(progress, "::after").backgroundColor].map(painted);
        for (const name of Object.keys(set)) root.style.removeProperty(name);
        root.dataset.theme = before;
        return { title, fill, done, line };
    }, [theme, properties]);
}

const rgbOf = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// light, dark, and those whose luminance is close to where the title changes from white to black
const PHASE_COLOURS = ["#ffd10a", "#b6d634", "#3fbe95", "#ffff00", "#00ffff", "#ff00ff", "#ffffff", "#ff0000", "#8b0000", "#0000ff", "#1a1a5e", "#000000", "#757575", "#767676", "#727676", "#1976d2", "#006ef7", "#db2777"];

test("Gantt: a phase has exactly the colour an app sets, and its title and done part stay readable on it", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const wrong = [];
    for (const [type, property] of [["One", "--psu-gantt-type-1"], ["One", "--psu-chart-1"], [undefined, "--psu-gantt-summary"]]) {
        await app.start(TASKS.map((t) => (t.id === "p" ? { ...t, type, progress: 50 } : t)), [], { types: null });
        await expect(bar(chart, "Phase").locator(`.udgt-type-${type ? 1 : 0}`)).toBeVisible();
        for (const theme of ["light", "dark"]) {
            for (const colour of PHASE_COLOURS) {
                const { title, fill, done, line } = await phaseColours(page, chart, theme, { [property]: colour });
                const said = `${property} ${theme} ${colour}`;
                if (String(fill) !== String(rgbOf(colour))) wrong.push(`${said}: filled with ${fill}`);
                if (!["0,0,0", "255,255,255"].includes(String(title))) wrong.push(`${said}: title ${title}`);
                if (contrast(title, fill) < 4.5) wrong.push(`${said}: title on the fill ${contrast(title, fill).toFixed(2)}`);
                if (String(done) !== String(fill) || String(line) !== String(title)) wrong.push(`${said}: the done part is ${done} with a line in ${line}`);
            }
        }
    }
    expect(wrong).toEqual([]);
});

test("Gantt: a phase without any colour of the app is grey, with a white title in the light theme and a black one in the dark", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(TASKS.map((t) => (t.id === "p" ? { ...t, progress: 50 } : t)));
    expect(await phaseColours(page, chart, "light", {})).toEqual({ title: [255, 255, 255], fill: [94, 102, 112], done: [94, 102, 112], line: [255, 255, 255] });
    expect(await phaseColours(page, chart, "dark", {})).toEqual({ title: [0, 0, 0], fill: [137, 146, 154], done: [137, 146, 154], line: [0, 0, 0] });
});

test("Gantt: the title of a phase is readable on each of the twelve default type colours, and the line of its done part visible", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const low = [];
    const types = Array.from({ length: 12 }, (_, i) => ({ name: `T${i + 1}`, label: `T${i + 1}` }));
    for (const [i, { name }] of types.entries()) {
        await app.start(TASKS.map((t) => (t.id === "p" ? { ...t, type: name, progress: 50 } : t)), [], { types });
        await expect(bar(chart, "Phase").locator(`.udgt-type-${i + 1}`)).toBeVisible();
        for (const theme of ["light", "dark"]) {
            const { title, fill, line } = await phaseColours(page, chart, theme, {});
            if (contrast(title, fill) < 4.5) low.push(`${name} ${theme} title ${contrast(title, fill).toFixed(2)}`);
            if (contrast(line, fill) < 3) low.push(`${name} ${theme} line ${contrast(line, fill).toFixed(2)}`);
        }
    }
    expect(low).toEqual([]);
});

for (const [row, line, border] of [["38px", 4], ["28px", null], ["22px", 1], ["38px", 4, "0"], ["28px", 1, "3px"]]) {
    test(`Gantt: in rows of ${row}${border ? ` and with borders of ${border}` : ""} the line for a phase's done part stays under its title`, async ({ page }) => {
        const { chart, app } = await openWithStore(page);
        await page.evaluate(([height, width]) => {
            document.documentElement.style.setProperty("--psu-gantt-row-height", height);
            if (width) document.documentElement.style.setProperty("--psu-gantt-line-width", width);
        }, [row, border]);
        await app.start(TASKS.map((t) => (t.id === "p" ? { ...t, progress: 50 } : t)));
        const { height, room } = await bar(chart, "Phase").evaluate((el) => {
            const letters = document.createRange();
            letters.selectNodeContents(el.querySelector(".udgt-task-title"));
            const progress = el.querySelector(".wx-progress-percent");
            const height = parseFloat(getComputedStyle(progress, "::after").height);
            return { height, room: progress.getBoundingClientRect().bottom - height - letters.getBoundingClientRect().bottom };
        });
        // 22px, and 28px with thick borders, leave no room at all: the thinnest line, so the done part does not vanish
        if (line) expect(height).toBe(line);
        else expect(height).toBeGreaterThanOrEqual(1);
        if (line !== 1) expect(room).toBeGreaterThanOrEqual(-0.5);
    });
}

test("Gantt: a type of -ColorMap has its colour on its bars, phases, in the filter and the details, also after another type and new colours", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const tasks = TASKS.map((t) => ({ ...t, type: t.id === "p" ? "Build" : "Other", progress: 50 }));
    const types = [{ name: "Other", label: "Other" }, { name: "Build", label: "Build" }];
    const start = (rows, ...colours) => app.start(rows, [], { types, typeFilter: true, colorMap: colours.map(([name, light, dark]) => ({ name, light, dark })) });
    
    const theme = (mode) => page.evaluate((m) => document.documentElement.setAttribute("data-theme", m), mode);
    await start(tasks, ["build", "#123456", "#abcdef"]);
    for (const [mode, own, slot] of [["light", "rgb(18, 52, 86)", "rgb(23, 113, 190)"], ["dark", "rgb(171, 205, 239)", "rgb(113, 183, 255)"]]) {
        await theme(mode);
        await expect(bar(chart, "Phase")).toHaveCSS("background-color", own);
        await expect(bar(chart, "Alpha")).toHaveCSS("border-top-color", slot);
        await expect(chart.getByRole("button", { name: "Build", exact: true }).locator(".udgt-swatch")).toHaveCSS("background-color", own);
    }
    await theme("light");
    await bar(chart, "Phase").click();
    const tag = chart.locator(".udgt-tag", { hasText: "Build" });
    await expect.poll(() => tag.evaluate((el) => el.style.getPropertyValue("--udgt-type"))).toContain("#123456");
    // the same task with another type, then a map without its type: nothing of the old colour stays
    await start(tasks.map((t) => (t.id === "a" ? { ...t, type: "Build" } : t)), ["build", "#123456", "#abcdef"]);
    await expect(bar(chart, "Alpha")).toHaveCSS("border-top-color", "rgb(18, 52, 86)");
    await start(tasks, ["build", "#654321", "#abcdef"]);
    await expect(bar(chart, "Alpha")).toHaveCSS("border-top-color", "rgb(23, 113, 190)");
    await expect(bar(chart, "Phase")).toHaveCSS("background-color", "rgb(101, 67, 33)");
    // a colour the browser does not know leaves the colour of the position
    await start(tasks, ["build", "redd", "redd"]);
    await expect(bar(chart, "Phase")).toHaveCSS("background-color", "rgb(217, 125, 0)");
});

test("Gantt: a title colour an app sets counts for a phase of every colour", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(TASKS.map((t) => (t.id === "p" ? { ...t, type: "One", progress: 50 } : t)), [], { types: null });
    await expect(chart.locator(".wx-summary .udgt-type-1")).toBeVisible();
    for (const theme of ["light", "dark"]) {
        for (const colour of ["#ffd10a", "#1a1a5e"]) {
            for (const own of ["#fff4c2", "#20124d"]) {
                const { title, fill, done, line } = await phaseColours(page, chart, theme, { "--psu-gantt-type-1": colour, "--psu-gantt-on-summary": own, "--psu-gantt-summary-progress-tint": "50%" });
                expect(title).toEqual(rgbOf(own));
                expect(fill).toEqual(rgbOf(colour));
                expect(line).toEqual(rgbOf(own));
                // a fill the app asks for goes away from the title
                expect(contrast(title, done)).toBeGreaterThan(contrast(title, fill));
            }
        }
    }
});

for (const [where, width] of [["beside the chart", 1280], ["on a phone", 390]]) {
    test(`Gantt: with -PanelCollapsed the panel starts collapsed ${where}, and stays as the reader leaves it`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        const { chart, app } = await openWithStore(page);
        const panel = chart.locator(".udgt-panel");
        await app.start(TASKS);
        await expect(panel.getByRole("button", { name: "Hide details" })).toBeVisible();
        await app.start(TASKS, [], { panelCollapsed: true });
        const button = panel.getByRole("button", { name: "Show details" });
        await expect(button).toBeVisible();
        await bar(chart, "Alpha").click();
        await expect(button).toHaveAttribute("aria-expanded", "false");
        await expect(chart.locator(".udgt-panel-title")).toHaveCount(0);
        await button.click();
        await expect(chart.locator(".udgt-panel-title")).toHaveText("Alpha");
        // PSU's remount brings the switch again, but not the collapsed panel
        await app.remount();
        await expect(bar(chart, "Alpha")).toBeVisible();
        await expect(chart.locator(".udgt-panel-title")).toHaveText("Alpha");
        await panel.getByRole("button", { name: "Hide details" }).click();
        await app.remount();
        await expect(bar(chart, "Alpha")).toBeVisible();
        await expect(button).toBeVisible();
    });
}

test("Gantt: a plan that fits has no scrollbar, and that of a longer one stands below the names of the lines", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const own = chart.locator(".udgt-chart-scroll");
    const inner = chart.locator(".wx-chart");
    const markers = [{ date: "2027-03-05", text: "Freeze" }];
    const alpha = { id: "a", title: "Alpha", start: "2027-03-01", end: "2027-03-12" };
    for (const scale of ["Day", "Week", undefined]) {
        await app.start([alpha], [], { scale, markers });
        await expect(bar(chart, "Alpha")).toBeVisible();
        await expect(own).toHaveCount(0);
        // SVAR's divider beside the table takes a few pixels
        expect(await inner.evaluate((el) => el.scrollWidth - el.clientWidth), scale).toBeLessThan(8);
    }
    await app.start([alpha, { id: "b", title: "Beta", start: "2027-04-20", end: "2027-12-20" }], [], { scale: "Day", date: "2027-03-01", markers });
    await expect(own).toBeVisible();
    const [rows, names, scroll] = await Promise.all([inner, chart.locator(".udgt-line-names"), own].map((l) => l.boundingBox()));
    expect(names.y).toBeCloseTo(rows.y + rows.height, 0);
    expect(scroll.y).toBeCloseTo(names.y + names.height, 0);
    // both move each other
    await own.evaluate((el) => { el.scrollLeft = 500; });
    await expect.poll(() => inner.evaluate((el) => Math.round(el.scrollLeft))).toBe(500);
    await inner.evaluate((el) => { el.scrollLeft = 900; });
    await expect.poll(() => own.evaluate((el) => Math.round(el.scrollLeft))).toBe(900);
});

test("Gantt: a title stands in its bar only where all of it fits", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    // titles a few pixels longer from row to row: some just fit the bar, some just do not. The longest is
    // wider than the bar in every font, also in the narrow ones of a Linux runner
    const titles = Array.from({ length: 100 }, (_, i) => "i".repeat(i + 10));
    await app.start(titles.map((title, i) => ({ id: `t${i}`, title, start: "2027-03-01", end: "2027-03-02" })), [], { scale: "Day", height: "4200px" });
    await expect(bar(chart, titles[0])).toBeVisible();
    const seen = await chart.locator(".wx-bar .udgt-task").evaluateAll((els) => els.map((el) => {
        const title = el.querySelector(".udgt-task-title");
        return { inside: !el.classList.contains("udgt-outside"), cut: title.scrollWidth > title.clientWidth };
    }));
    expect(seen.filter((t) => t.inside).length).toBeGreaterThan(0);
    expect(seen.filter((t) => !t.inside).length).toBeGreaterThan(0);
    expect(seen.filter((t) => t.inside && t.cut)).toEqual([]);
});

test("Gantt: after a move the chart says what was there before, and how many tasks went along", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    await app.start(TASKS, [{ source: "a", target: "b" }], { scale: "Day" });
    await drag(page, chart, "Alpha");
    await expect(status(chart)).toHaveText(/^"Alpha": now .+, was .*01.*03.*\.$/);
    // the sign says what does not fit
    await row(chart, "Beta").click();
    await expect(chart.locator(".udgt-panel .udgt-broken")).toHaveText('"Beta" starts before "Alpha" ends.');
    // the page scrolls to the panel once no second click can come
    await page.waitForTimeout(600);
    await bar(chart, "Beta").hover();
    await expect(page.locator(".udgt-tip .udgt-broken")).toHaveText('"Beta" starts before "Alpha" ends.');
    await drag(page, chart, "Phase");
    await expect(status(chart)).toHaveText(/^"Phase": now .+ Tasks that moved with it: 3$/);
    // the next change takes the line away, a failed one says so instead
    await app.mode({ end: "fail" });
    await drag(page, chart, "Alpha");
    await expect(status(chart)).toHaveText('The change to "Alpha" could not be saved.');
});

test("Gantt: the tooltip has inner space, and gives way to the number of the progress handle", async ({ page }) => {
    const { chart } = await openWithStore(page);
    await chart.getByRole("button", { name: "Fit to width" }).click();
    const tip = page.locator(".udgt-tip");
    const handle = bar(chart, "Delta").locator(".wx-progress-marker");
    const color = () => handle.evaluate((el) => getComputedStyle(el).color);
    await expect(async () => {
        // "Fit to width" can still move the bar away from under the pointer
        await page.mouse.move(0, 0);
        await bar(chart, "Delta").hover();
        await expect(tip).toBeVisible({ timeout: 1000 });
    }).toPass();
    await expect(tip).toHaveCSS("padding", "8px 12px");
    expect(await color()).toBe("rgba(0, 0, 0, 0)");
    const { x, y, width, height } = await handle.boundingBox();
    await page.mouse.move(x + width / 2, y + height / 2);
    await expect(tip).toBeHidden();
    expect(await color()).not.toBe("rgba(0, 0, 0, 0)");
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
    // the first tap after it counts
    await bar(chart, "Alpha").tap();
    await expect(chart.locator(".udgt-panel-title")).toHaveText("Alpha");
    // so does a tap where a bar that is not selected has its progress handle
    await app.start([{ ...TASKS[0] }, { ...TASKS[1], progress: 50 }, ...TASKS.slice(2)], [], { scale: "Day" });
    await bar(chart, "Beta").tap();
    await page.waitForTimeout(700);    // the page scrolls to the panel
    await bar(chart, "Alpha").scrollIntoViewIfNeeded();
    const [handle, alpha] = [await bar(chart, "Alpha").locator(".wx-progress-marker").boundingBox(), await bar(chart, "Alpha").boundingBox()];
    await page.touchscreen.tap(handle.x + handle.width / 2, alpha.y + alpha.height - 4);
    await expect(chart.locator(".udgt-panel-title")).toHaveText("Alpha");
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

test("Gantt: a chart whose tasks cannot be changed shows no handle on a bar", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    const alpha = bar(chart, "Alpha");
    const handle = alpha.locator(".wx-progress-marker");
    const overEnd = async () => {
        const { width, height } = await alpha.boundingBox();
        await alpha.hover({ position: { x: width - 3, y: height / 2 } });
    };
    await expect(handle).toHaveCSS("display", "block");
    await overEnd();
    await expect(alpha).toHaveCSS("cursor", "col-resize");
    await app.start(TASKS, [], { onChange: null });
    await expect(handle).toHaveCSS("display", "none");
    await overEnd();
    await expect(alpha).toHaveCSS("cursor", "pointer");
});

test("Gantt: the progress handle of a task takes no press in the row below", async ({ page }) => {
    const { chart, app } = await openWithStore(page);
    // the handle stands in the middle of the first bar, over the second
    await app.start([
        { id: "a", title: "Alpha", start: "2027-03-01", end: "2027-03-10", progress: 50 },
        { id: "b", title: "Beta", start: "2027-03-01", end: "2027-03-10", progress: 0 }
    ], [], { scale: "Day" });
    await bar(chart, "Alpha").click();
    const handle = await bar(chart, "Alpha").locator(".wx-progress-marker").boundingBox();
    const below = await bar(chart, "Beta").boundingBox();
    expect(handle.y + handle.height).toBeLessThanOrEqual(below.y);
    const x = handle.x + handle.width / 2;
    await page.mouse.move(x, below.y + 2);
    await page.mouse.down();
    await page.mouse.move(x + 60, below.y + 2, { steps: 5 });
    await page.mouse.up();
    // one save, and it is stored
    await expect.poll(async () => { const { calls, running } = await app.read(); return [calls, running]; }).toEqual([1, 0]);
    const { tasks } = await app.read();
    expect(tasks.map((t) => [t.progress, t.start === "2027-03-01"])).toEqual([[50, true], [0, false]]);
    // the handle itself still sets the progress
    await page.mouse.move(x, handle.y + handle.height / 2);
    await page.mouse.down();
    await page.mouse.move(x + 60, handle.y + handle.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect.poll(async () => (await app.read()).tasks[0].progress).toBeGreaterThan(50);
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
