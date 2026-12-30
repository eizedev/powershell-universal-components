import { deletion } from "./planDelete.js";
import { brokenTasks } from "./links.js";
import { branches } from "./planBranches.js";
import { edits } from "./planEdits.js";
import { loading } from "./planLoad.js";
import { planOrder } from "./planOrder.js";
import { saving } from "./planSave.js";
import { drawnLinks } from "./given.js";
import { phasesAround, phaseSpans, summaryProgress } from "./phases.js";
import { plainTasks } from "./tasks.js";

/*
 * The plan as SVAR holds it, for the component and for what changes it: the reader's edits
 * (planEdits.js), deleting (planDelete.js), saving both (planSave.js), the order of the tasks
 * (planOrder.js), branches (planBranches.js) and those loaded on demand (planLoad.js). Created once per mount; it reads the latest props and state through `latest` (a ref).
 */
export function createPlan(latest) {
    let api = null;
    let known = { tasks: [], links: [] };
    // the dependencies as they were given, with the reader's changes (given.js)
    let given = null;
    const order = planOrder();
    let quiet = false;

    /** The plan in its own order, also while a column sorts the table. */
    const read = () => {
        const tasks = order.own(plainTasks(api.serialize({ data: "tasks" })));
        return { tasks, links: drawnLinks(given, tasks), given };
    };
    /** Takes SVAR's state as the known one, for the whole chart: every change ends here. @returns the one known before and the new one */
    const remember = () => {
        const before = known;
        known = read();
        latest.current.known(known);
        return { before, now: known };
    };
    /** An action of the module's own: the interceptors let it pass and nothing is reported. */
    const quietly = (action, data) => {
        quiet = true;
        try {
            return api.exec(action, data);
        } finally {
            quiet = false;
        }
    };
    /** A task as the module keeps it; null when the plan has none under the id. */
    const task = (id) => {
        const found = id && api?.getTask(id);
        return found ? plainTasks([found])[0] : null;
    };
    /** After a change: the progress of the summaries that take it from their tasks, and the sign of dates that do not fit. */
    const derive = () => {
        const { tasks, links } = read();
        const progress = summaryProgress(tasks);
        const broken = brokenTasks(tasks, links);
        const now = (t) => ({ progress: progress.get(t.id) ?? t.progress, broken: broken.has(t.id) });
        const changed = tasks.filter((t) => now(t).progress !== t.progress || now(t).broken !== Boolean(t.broken));
        changed.forEach((t) => quietly("update-task", { id: t.id, task: now(t) }));
        if (changed.length) remember();
    };
    /**
     * The dates of the phases around what changed since `before`. SVAR works them out too, but takes a milestone's
     * day for the one after it. "remote" writes them and moves no task along.
     */
    const fit = (before) => {
        const { tasks } = read();
        const around = phasesAround(before.tasks, tasks);
        const spans = phaseSpans(tasks, (t) => around.has(t.id));
        tasks.filter((t) => spans.has(t.id)).forEach((t) => {
            const { start, end } = spans.get(t.id);
            if (+t.start !== +start || +t.end !== +end) quietly("update-task", { id: t.id, task: { start, end, duration: undefined }, eventSource: "remote" });
        });
    };
    /** The plan with the reader's finished changes: a bar in the reader's hand is still where it was. */
    const settled = () => {
        settle();
        return known;
    };
    const saves = saving({ latest, settle: () => settle(), forget: () => awaiting(null) });
    const context = {
        latest, task, read, remember, quietly, derive, fit, regive: (change) => { given = change(given); }, sorted: () => order.sorting().length > 0,
        begin: saves.begin, allowed: saves.allowed, step: saves.step, run: saves.run, idle: saves.idle, begun: saves.begun,
        api: () => api,
        quiet: () => quiet,
        can: (name) => !latest.current.roadmap && typeof latest.current.props[name] === "function"
    };
    const { open, applyOpen, openAll, wait, choose, loaded } = branches(context);
    const { add, create, awaiting, arrived, settle, listen: listenEdits } = edits(context);
    const { confirmed, listen: listenDelete } = deletion(context);
    const load = loading({ ...context, open, loaded });

    return {
        read, settled, sorted: context.sorted, open, openAll, add, create, awaiting, confirmed, run: saves.run, handOver: saves.handOver, adopt: saves.adopt, load,
        api: () => api,
        init: (svar) => {
            api = svar;
            given = latest.current.given;
            listenEdits(api);
            listenDelete(api);
            load.listen(api);
            // -NoZoom: also not with Ctrl and the wheel
            api.intercept("zoom-scale", () => latest.current.props.zoom !== false);
            // a created task is not there yet, and SVAR would select it
            api.intercept("select-task", (e) => Boolean(e.id && api.getTask(e.id)));
            api.on("select-task", () => {
                const chosen = task(api.getState().selected.at(-1));
                if (!quiet) choose();
                latest.current.select(chosen);
                if (!quiet) latest.current.reveal(chosen);
            });
            api.on("open-task", ({ id, mode }) => { if (id) open.set(id, mode); });
            order.listen(api, context);
            remember();
        },
        detach: () => { api = null; },
        /** After new rows: SVAR closed, unsorted and deselected everything. */
        resume: ({ selected, sorting }) => {
            if (!api) return;
            given = latest.current.given;
            const columns = sorting ?? order.sorting();
            order.sortBy([]);
            // the new rows' own order, before a column sorts them
            read();
            applyOpen();
            order.sortBy(columns);
            columns.forEach((s, i) => quietly("sort-tasks", { ...s, add: i > 0 }));
            const created = arrived();
            const id = created ?? selected;
            if (id && api.getTask(id)) quietly("select-task", { id, ...(created ? { show: true } : {}) });
            remember();
            derive();
            wait(id);
            if (created) latest.current.created(task(created));
            latest.current.changed(task);
        },
        sorting: order.sorting,
        task,
        /** Shows the tasks with these ids, with their branches open; null shows every task, with the branches as the reader had them. */
        filter: (ids, opened) => {
            quietly("filter-tasks", { filter: ids ? (t) => ids.has(t.id) : undefined, open: Boolean(ids) && opened });
            if (!ids) applyOpen();
        },
        /** No task is selected any more: the reader selected a dependency. */
        deselect: () => api.getState().selected.slice().forEach((id) => quietly("select-task", { id, toggle: true, show: false })),
        /** Selects a task and brings it into view, with the branches above it opened. */
        show: (id) => {
            for (let up = task(id)?.parent; up; up = task(up)?.parent) api.exec("open-task", { id: up, mode: true });
            api.exec("select-task", { id, show: true });
        },
    };
}
