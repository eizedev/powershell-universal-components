import { deletion } from "./planDelete.js";
import { brokenTasks } from "./links.js";
import { edits } from "./planEdits.js";
import { loading } from "./planLoad.js";
import { planOrder } from "./planOrder.js";
import { saving } from "./planSave.js";
import { plainTasks, summaryProgress } from "./tasks.js";

/*
 * The plan as SVAR holds it, for the component and for what changes it: the reader's edits
 * (planEdits.js), deleting (planDelete.js), saving both (planSave.js), the order of the tasks
 * (planOrder.js) and branches loaded on demand (planLoad.js). Created once per mount; it reads the latest props and state through `latest` (a ref).
 */
export function createPlan(latest) {
    let api = null;
    let known = { tasks: [], links: [] };
    const order = planOrder();
    let quiet = false;
    const open = new Map();

    /** The plan in its own order, also while a column sorts the table. */
    const read = () => {
        const links = api.getState().links.map((l) => ({ id: l.id, source: l.source, target: l.target, type: l.type }));
        return { tasks: order.own(plainTasks(api.serialize({ data: "tasks" }))), links };
    };
    /** Takes SVAR's state as the known one. @returns the one known before and the new one */
    const remember = () => {
        const before = known;
        known = read();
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
    /** The plan with the reader's finished changes: a bar in the reader's hand is still where it was. */
    const settled = () => {
        settle();
        return known;
    };
    const saves = saving({ latest, settle: () => settle(), forget: () => awaiting(null) });
    const context = {
        latest, task, read, remember, quietly, derive, open, sorted: () => order.sorting().length > 0,
        begin: saves.begin, allowed: saves.allowed, step: saves.step, run: saves.run, idle: saves.idle,
        api: () => api,
        quiet: () => quiet,
        can: (name) => !latest.current.roadmap && typeof latest.current.props[name] === "function"
    };
    const { add, create, awaiting, arrived, settle, listen: listenEdits } = edits(context);
    const { confirmed, listen: listenDelete } = deletion(context);

    /** SVAR forgets the branches a reader opened and closed with new rows, and a filter opens them. */
    const applyOpen = () => {
        for (const t of read().tasks) {
            const mode = open.get(t.id) ?? !latest.current.props.collapsed;
            if (t.type === "summary" && !t.lazy && t.open !== mode) quietly("open-task", { id: t.id, mode });
        }
    };

    return {
        read, settled, open, add, create, awaiting, confirmed, run: saves.run, handOver: saves.handOver, adopt: saves.adopt,
        api: () => api,
        init: (svar) => {
            api = svar;
            listenEdits(api);
            listenDelete(api);
            loading(context).listen(api);
            // -NoZoom: also not with Ctrl and the wheel
            api.intercept("zoom-scale", () => latest.current.props.zoom !== false);
            // a created task is not there yet, and SVAR would select it
            api.intercept("select-task", (e) => Boolean(e.id && api.getTask(e.id)));
            api.on("select-task", () => {
                const chosen = task(api.getState().selected.at(-1));
                latest.current.select(chosen);
                if (!quiet) latest.current.reveal(chosen);
            });
            api.on("open-task", ({ id, mode }) => { if (id) open.set(id, mode); });
            // the third click on a column's head: the plan's own order, with rows given anew, since SVAR has no way back
            api.intercept("sort-tasks", (e) => {
                if (quiet || !order.endsWith(e)) return true;
                const now = read();
                order.sortBy(order.after(e, true));
                latest.current.again(now);
                return false;
            });
            api.on("sort-tasks", (e) => {
                if (quiet) return;
                order.sortBy(order.after(e, false));
                remember();
            });
            remember();
        },
        detach: () => { api = null; },
        /** After new rows: SVAR closed, unsorted and deselected everything. */
        resume: ({ selected, sorting }) => {
            if (!api) return;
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
            if (created) latest.current.created(task(created));
            latest.current.changed(task);
        },
        sorting: order.sorting,
        task,
        /** Shows the tasks with these ids; null shows every task, with the branches as the reader had them. */
        filter: (ids) => {
            quietly("filter-tasks", { filter: ids ? (t) => ids.has(t.id) : undefined, open: Boolean(ids) });
            if (!ids) applyOpen();
        },
        /** No task is selected any more: the reader selected a dependency. */
        deselect: () => api.getState().selected.slice().forEach((id) => quietly("select-task", { id, toggle: true, show: false })),
        /** Selects a task and brings it into view, with the branches above it opened. */
        show: (id) => {
            for (let up = task(id)?.parent; up; up = task(up)?.parent) api.exec("open-task", { id: up, mode: true });
            api.exec("select-task", { id, show: true });
        },
        /** Opens or closes every branch; a branch that loads its tasks stays as it is. */
        openAll: (mode) => {
            const { tasks } = read();
            const branches = tasks.filter((t) => t.type === "summary" && !t.lazy);
            branches.forEach((t) => open.set(t.id, mode));
            // 0 is SVAR's root: one call for the whole plan, where a large one takes seconds branch by branch
            if (branches.length === tasks.filter((t) => t.type === "summary").length) quietly("open-task", { id: 0, mode, nested: true });
            else branches.forEach((t) => quietly("open-task", { id: t.id, mode }));
        }
    };
}
