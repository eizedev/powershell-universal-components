// Random sequences of a reader's changes and of what an app does around the Gantt chart, compared with a model
// that is written from the documentation (gantt-model.mjs). Build the site first (see site.spec.mjs).
import { test, expect } from "@playwright/test";
import { documented, fromFile } from "./gantt-model.mjs";
import { TASKS, RING, DAY, reach, row, bar, saving, openWithStore, drag, openRing, save, send, file } from "./gantt-store.mjs";

/** Numbers that look random and are the same in every run. */
function numbers(seed) {
    let state = seed;
    return (below) => {
        state = (state * 1103515245 + 12345) % 2147483648;
        return Math.floor(state / 65536) % below;
    };
}

const NAMES = ["Alpha", "Beta", "Gamma", "Delta", "Mark", "Nova", "Harbour"];
const ACTIONS = ["drag", "resize", "order", "delete", "form", "add", "link", "kind", "unlink", "phase", "rows", "tasks", "links", "remount", "branch", "search", "sort", "reload", "late", "both"];

/** A plan with every kind of phase, milestones at a phase's edges, and dependencies from both sources. */
function planOf(next) {
    const dates = next(2) ? { start: DAY(1), end: DAY(12) } : {};
    const waits = { b: ["a"], c: next(2) ? ["a", "b"] : ["b"], d: next(2) ? ["c"] : ["h"] };
    const tasks = [
        ...TASKS.map((t) => ({ ...t, ...(t.id === "p" ? { kind: "summary", ...dates } : {}), ...(waits[t.id] && next(3) ? { dependsOn: waits[t.id] } : {}) })),
        { id: "m", title: "Mark", parent: "p", start: DAY([1, 6, 12][next(3)]) },
        { id: "q", title: "Quarter", kind: "summary" }, { id: "n", title: "Nova", parent: "q", start: DAY(17) },
        ...RING
    ];
    if (next(2)) tasks.at(-1).dependsOn = ["n"];
    const all = [["a", "b"], ["b", "c"], ["a", "m"], ["n", "h"], ["c", "d"]].filter(() => next(2));
    // the same dependency as in the tasks, or one of another kind
    return { tasks, links: all.map(([source, target]) => ({ source, target, type: next(4) ? "FinishToStart" : "StartToStart" })) };
}

/** What an app does around the chart. An app that sends rows while its own script stores them would read half of them. */
const APP = {
    remount: async ({ app, chart }) => {
        await app.remount();
        await expect(chart.locator(".wx-bar").first()).toBeVisible();
    },
    rows: async ({ app, idle }) => { if (await idle()) await app.send(); },
    tasks: async ({ app, idle }) => { if (await idle()) await app.only({ tasks: await app.rows() }); },
    links: async ({ app, idle }) => { if (await idle()) await app.only({ links: (await app.read()).links }); },
    reload: ({ app, next }) => app.reload([[0, 150, 400][next(3)], [0, 300][next(2)]]),
    // the phase loads twice: the first answer may come last
    late: async ({ app, idle, next }) => {
        const late = [150, 400][next(2)];
        if (!await idle()) return;
        await app.send(undefined, [late, 0]);
        await app.send();
    },
    // a theme switch while a question is open or waits
    both: async ({ app, chart, next }) => {
        await app.reload([[150, 400][next(2)]]);
        await APP.remount({ app, chart });
    }
};

/** What a reader does with the task `name`, whose row is there; `there` clicks it. */
const READER = {
    drag: ({ page, chart, name }) => drag(page, chart, name),
    resize: ({ page, chart, name }) => drag(page, chart, name, 1),
    form: async ({ page, chart, name, next, there }) => { if (await there("dblclick")) await save(page, chart, `${name} ${next(9)}`); },
    link: async ({ page, chart, there }) => { if (await there("dblclick")) await save(page, chart, null); },
    kind: async ({ page, chart, next, there }) => {
        if (!await there("dblclick")) return;
        const kinds = chart.getByRole("dialog").getByRole("combobox", { name: /^Depends on: / });
        if (await kinds.count()) await kinds.first().selectOption({ index: next(4) });
        await send(page, chart);
    },
    unlink: async ({ page, chart, there }) => {
        if (!await there("dblclick")) return;
        const remove = chart.getByRole("dialog").getByRole("button", { name: /^Remove: / });
        if (await remove.count()) await remove.first().click();
        await send(page, chart);
    },
    delete: async ({ page, there }) => { if (await there("click")) await page.keyboard.press("Delete"); },
    order: async ({ page, next, there }) => { if (await there("click")) await page.keyboard.press(`Alt+Shift+Arrow${next(2) ? "Up" : "Down"}`); }
};
const OTHER = {
    phase: ({ page, chart }) => drag(page, chart, "Phase"),
    branch: ({ page, chart, app }) => openRing(page, chart, app),
    sort: ({ chart }) => chart.locator(".wx-table .wx-header .wx-cell").first().click(),
    search: async ({ chart, app, name, idle }) => {
        const search = chart.getByRole("searchbox");
        await search.fill(name);
        // the stored title, once nothing is saved any more
        if (await idle()) await expect(async () => {
            const { tasks, running } = await app.read();
            const there = tasks.some((t) => t.title.includes(name)) && (name !== "Harbour" || await row(chart, name).count());
            if (!running && there) expect(await row(chart, name).count()).toBe(1);
        }).toPass({ timeout: 3000 });
        await search.fill("");
    },
    add: async ({ page, chart }) => {
        const add = chart.getByRole("button", { name: "Add task" });
        if (await add.getAttribute("aria-disabled")) return;
        await add.click();
        await save(page, chart, "New");
    }
};

/** One step of a reader, or of the app around the chart. */
async function step(page, chart, app, next) {
    const [name, action] = [NAMES[next(NAMES.length)], ACTIONS[next(ACTIONS.length)]];
    // the script of the step before has begun, and with its own mode
    await page.waitForTimeout(50);
    const mode = { end: ["ok", "ok", "ok", "fail", "lost"][next(5)], ms: [10, 120, 350][next(3)], rows: next(3) === 0 };
    await app.mode(mode);
    const said = `${action} ${name} ${mode.end} ${mode.ms}${mode.rows ? " rows" : ""}`;
    // a delete stored only now, or tasks sent, can take the row away; a busy machine needs seconds for a double click
    const there = (click) => reach(chart, name).then(() => row(chart, name)[click]({ timeout: 8000 })).then(() => true, async (error) => {
        if (await row(chart, name).count()) throw error;
        return false;
    });
    const context = { page, chart, app, next, name, there, idle: async () => !(await app.read()).running };
    if (READER[action] && !(await bar(chart, name).count())) return `${said} (gone)`;
    if (action === "phase" && !(await bar(chart, "Phase").count())) return `${said} (gone)`;
    await (APP[action] ?? OTHER[action] ?? READER[action])(context);
    await page.waitForTimeout(next(3) * 40);
    return said;
}

/** Waits until no script runs and nothing is loaded. */
async function quiet(page, chart, app) {
    // a script starts a moment after the reader's last step
    await page.waitForTimeout(100);
    await expect.poll(async () => { const { running, waiting } = await app.read(); return running + waiting; }).toBe(0);
    await expect(saving(chart)).toHaveText("");
}

for (const first of [1, 6, 11]) {
    test(`Gantt: whatever is changed, saved, failed or sent, the chart shows what the docs say of the stored plan (sequences ${first} to ${first + 4})`, async ({ page }) => {
        test.setTimeout(180000);
        const { chart, app } = await openWithStore(page);
        for (let seed = first; seed < first + 5; seed++) {
            const next = numbers(seed * 7919);
            const { tasks, links } = planOf(next);
            const keeps = { phases: next(2) === 0, columns: next(3) > 0 };
            const steps = [`${keeps.phases ? "" : "no "}phases`, `${keeps.columns ? "" : "no "}columns`];
            await app.start(tasks, links, { search: true, export: ["json"], load: seed % 2 === 0, keeps });
            await expect(row(chart, "Alpha")).toBeVisible();
            for (let i = 0; i < 8; i++) steps.push(await step(page, chart, app, next));
            await quiet(page, chart, app);
            const story = `sequence ${seed}: ${steps.join(", ")}`;
            expect((await app.read()).most, story).toBeLessThanOrEqual(1);
            const compare = async (part) => expect(async () => {
                await openRing(page, chart, app);
                const { tasks: stored, links: storedLinks } = await app.read();
                expect(part(fromFile(await file(page, chart))), story).toEqual(part(documented(stored, storedLinks)));
            }).toPass({ timeout: 5000 });
            // before the app sends anything again: an emptied phase still shows, and a dependency the script left in the tasks' column does not
            const { tasks: left } = await app.read();
            const emptied = ["p", "q"].filter((id) => !left.some((t) => t.parent === id));
            await compare((plan) => ({ tasks: plan.tasks.filter((t) => !emptied.includes(t.id)), links: keeps.columns ? plan.links : [] }));
            await app.send();
            await quiet(page, chart, app);
            await compare((plan) => plan);
        }
    });
}
