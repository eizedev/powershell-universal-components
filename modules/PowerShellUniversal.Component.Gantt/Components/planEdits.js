import { changeReport, rowOf, takeBack } from "./changes.js";
import { datesAs, datesOf } from "./dates.js";
import { closesCircle } from "./links.js";
import { below, linkPayload, taskPayload } from "./tasks.js";

/*
 * What a reader changes in the plan (plan.js) and how it reaches PowerShell. Every action that changes it
 * passes an interceptor here, whether it comes from a drag, the edit form, the context menu or a key, so
 * nothing is changed that no handler saves.
 */

// SVAR's actions → the handler that saves them. Creating never reaches SVAR: the script sends the new
// rows, with the ids of its own store.
const TASK_ACTIONS = ["update-task", "move-task", "indent-task"];
const LINK_CHANGE = { "add-link": "add", "update-link": "update", "delete-link": "delete" };

export function edits({ latest, api, task, read, remember, quiet, can, call, save, derive, quietly }) {
    // the task the reader edits: the first one SVAR asks for, since it reports the tasks around it first
    let touched = null;
    // the tasks before one was added, until the new one is there
    let awaited = null;

    // one edit runs through several actions (a task, its summary, the tasks below): they are reported as one
    const settle = () => {
        const id = touched;
        touched = null;
        if (id === null || !api()) return;
        const { before } = remember();
        // a summary whose progress a reader set no longer takes it from its tasks
        const was = new Map(before.tasks.map((t) => [t.id, t.progress]));
        const own = read().tasks.filter((t) => t.derived && was.has(t.id) && was.get(t.id) !== t.progress);
        own.forEach((t) => quietly("update-task", { id: t.id, task: { derived: false } }));
        const { now } = remember();
        const report = changeReport(before.tasks, now.tasks, id);
        if (!report) return;
        derive();
        latest.current.changed(task);
        const ids = [id, ...report.changes.map((c) => c.id)];
        const moved = report.change === "order" ? id : null;
        save({
            handler: "onChange", payload: report, message: latest.current.text("saveFailed", { title: report.title }),
            ids: moved ? [...ids, rowOf(before.tasks, id), rowOf(now.tasks, id)] : ids,
            undo: (later) => ({ tasks: takeBack(before.tasks, later.tasks, ids, moved), links: later.links })
        });
    };
    const touch = (id) => {
        if (touched !== null) return;
        touched = id;
        setTimeout(settle, 0);
    };

    const reportLink = (change, id) => {
        const { before, now } = remember();
        const link = now.links.find((l) => l.id === id) ?? before.links.find((l) => l.id === id);
        if (!link) return;
        save({
            handler: "onLinkChange", payload: { change, ...linkPayload(link) }, message: latest.current.text("linkFailed"), ids: [id],
            undo: (later) => ({ tasks: later.tasks, links: [...later.links.filter((l) => l.id !== id), ...before.links.filter((l) => l.id === id)] })
        });
        derive();
        latest.current.changed(task);
    };

    /** -OnCreate: what the reader asked for; the chart shows the task once the script sent it. */
    const create = (wish) => {
        awaited = new Set(read().tasks.map((t) => t.id));
        return call("onCreate", wish).then((created) => {
            if (!created) awaited = null;
            return created;
        });
    };
    /** Asks for a new task: with the form where there is one, a copy and -NoEditor without. */
    const add = ({ target = latest.current.selectedId, place = "after", copyOf } = {}) => {
        const { props, text, say, askNew: edit } = latest.current;
        const source = task(copyOf);
        const at = task(target);
        const today = datesOf({ start: new Date(new Date().setHours(0, 0, 0, 0)), type: "task" }).start;
        const like = source ?? at;
        const dates = like ? datesOf(like) : { start: today, end: today };
        const { kind, type } = source ? taskPayload(source) : { kind: "task", type: at ? taskPayload(at).type : "" };
        const wish = {
            title: source ? source.text : text("newTask"), start: dates.start, end: source ? dates.end : dates.start, kind, type,
            parent: (place === "child" ? target : at?.parent) || null, target: at ? at.id : null, place: at ? place : null, copyOf: copyOf ?? null
        };
        say("");
        if (!source && props.editor !== false) edit(wish);
        else create(wish).then((created) => { if (!created) latest.current.say(text("createFailed")); });
    };
    /** The task a script added after `create`; null while none is there. */
    const arrived = () => {
        const id = awaited && read().tasks.find((t) => !awaited.has(t.id))?.id;
        if (id) awaited = null;
        return id || null;
    };

    /** An edit passes; the first one names the task the reader took. A change of its kind keeps its dates. */
    const pass = (e) => {
        if (quiet()) return true;
        if (!can("onChange")) return false;
        if (e.inProgress) return true;
        const now = e.task?.type && task(e.id);
        if (now && now.type !== e.task.type) {
            if (below(read().tasks, e.id).length) return false;
            if (!e.task.start) e.task = { ...e.task, ...datesAs(e.task.type, now) };
        }
        touch(e.id);
        return true;
    };
    const newLink = ({ link }) => {
        if (quiet()) return true;
        const { links } = read();
        if (links.some((l) => l.source === link.source && l.target === link.target && l.type === link.type)) return false;
        const circle = closesCircle(links, link.source, link.target);
        if (circle) latest.current.say(latest.current.text("linkCircle"));
        return !circle;
    };

    const listen = (svar) => {
        for (const action of TASK_ACTIONS) svar.intercept(action, pass);
        svar.intercept("drag-task", () => quiet() || can("onChange"));
        for (const action of Object.keys(LINK_CHANGE)) svar.intercept(action, () => quiet() || can("onLinkChange"));
        svar.intercept("add-link", newLink);
        // the module's own form (TaskForm.jsx) in place of SVAR's
        svar.intercept("show-editor", (e) => {
            if (e.id && can("onChange") && latest.current.props.editor !== false) latest.current.edit(task(e.id));
            return false;
        });
        svar.intercept("add-task", (e) => {
            if (!quiet() && can("onCreate")) add({ target: e.target, place: e.mode ?? "after" });
            return quiet();
        });
        svar.intercept("copy-task", (e) => {
            // the tasks below a copied one come as copies of their own (eventSource): the script copies the branch
            if (!quiet() && can("onCreate") && !e.eventSource) add({ target: e.target, place: e.mode ?? "after", copyOf: e.id });
            return quiet();
        });
        for (const [action, change] of Object.entries(LINK_CHANGE)) svar.on(action, (e) => { if (!quiet()) reportLink(change, e.id); });
    };
    /** The tasks before one was added, which a chart mounted again still waits for. */
    const awaiting = (ids) => {
        if (ids) awaited = ids;
        return awaited;
    };
    return { add, create, awaiting, arrived, settle, listen };
}
