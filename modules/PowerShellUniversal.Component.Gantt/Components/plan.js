import { isError, notRun, parseAnswer } from "../../../shared/js/answer.js";
import { deletion } from "./planDelete.js";
import { brokenTasks } from "./links.js";
import { edits } from "./planEdits.js";
import { loading } from "./planLoad.js";
import { plainTasks, summaryProgress } from "./tasks.js";

/*
 * The plan as SVAR holds it, for the component and for what changes it: the reader's edits
 * (planEdits.js), deleting (planDelete.js) and branches loaded on demand (planLoad.js). Created once per
 * mount; it reads the latest props and state through `latest` (a ref).
 */
export function createPlan(latest) {
    let api = null;
    let known = { tasks: [], links: [] };
    let sort = [];
    let quiet = false;
    const open = new Map();

    const read = () => {
        const links = api.getState().links.map((l) => ({ id: l.id, source: l.source, target: l.target, type: l.type }));
        return { tasks: plainTasks(api.serialize({ data: "tasks" })), links };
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
    /** Calls a handler. @returns {Promise<boolean>} whether its script ran without an error */
    const call = (handler, payload) => Promise.resolve(latest.current.props[handler](payload)).then((answer) => {
        const parsed = parseAnswer(answer);
        return !isError(parsed) && !notRun(parsed);
    }, () => false);
    /** Calls a handler for an edit the chart shows already; when it fails, `undo` gives the plan without it. */
    const save = (handler, payload, message, undo) => {
        const { rows, say } = latest.current;
        say("");
        const failed = () => {
            if (!api) return;
            latest.current.say(message);
            // rows the script sent before it failed show what is stored: they stay
            if (latest.current.rows === rows) latest.current.commit(undo(read()));
        };
        call(handler, payload).then((saved) => { if (!saved) failed(); });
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
    const context = {
        latest, task, read, remember, quietly, call, save, derive,
        api: () => api,
        quiet: () => quiet,
        can: (name) => !latest.current.roadmap && typeof latest.current.props[name] === "function"
    };
    const { add, arrived, listen: listenEdits } = edits(context);
    const { remove, listen: listenDelete } = deletion(context);

    /** SVAR forgets the branches a reader opened and closed with new rows, and a filter opens them. */
    const applyOpen = () => {
        for (const t of read().tasks) {
            const mode = open.get(t.id) ?? !latest.current.props.collapsed;
            if (t.type === "summary" && !t.lazy && t.open !== mode) quietly("open-task", { id: t.id, mode });
        }
    };

    return {
        read, remove, open, add,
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
            api.on("sort-tasks", ({ key, order, add }) => {
                if (quiet) return;
                sort = add ? [...sort.filter((s) => s.key !== key), { key, order }] : [{ key, order }];
                remember();
            });
            remember();
        },
        detach: () => { api = null; },
        /** After new rows: SVAR closed, unsorted and deselected everything. */
        resume: ({ selected, sorting }) => {
            if (!api) return;
            if (sorting) sort = sorting;
            applyOpen();
            sort.forEach((s, i) => quietly("sort-tasks", { ...s, add: i > 0 }));
            const created = arrived();
            const id = created ?? selected;
            if (id && api.getTask(id)) quietly("select-task", { id, ...(created ? { show: true } : {}) });
            if (created) latest.current.reveal(task(created));
            remember();
            derive();
            latest.current.changed(task);
        },
        sorting: () => sort,
        task,
        /** Shows the tasks with these ids; null shows every task, with the branches as the reader had them. */
        filter: (ids) => {
            quietly("filter-tasks", { filter: ids ? (t) => ids.has(t.id) : undefined, open: Boolean(ids) });
            if (!ids) applyOpen();
        },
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
