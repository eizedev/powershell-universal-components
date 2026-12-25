import { changeReport, takeBack } from "./changes.js";
import { datesOf } from "./dates.js";
import { below, linkPayload } from "./tasks.js";

/*
 * What a reader changes in the plan (plan.js) and how it reaches PowerShell. Every action that changes it
 * passes an interceptor here, whether it comes from a drag, the edit form, the context menu or a key, so
 * nothing is changed that no handler saves.
 */

// SVAR's actions → the handler that saves them. Creating never reaches SVAR: the script sends the new
// rows, with the ids of its own store.
const TASK_ACTIONS = ["update-task", "move-task", "indent-task"];
const LINK_CHANGE = { "add-link": "add", "update-link": "update", "delete-link": "delete" };

export function edits({ latest, api, task, read, remember, quiet, can, save, summarise, quietly }) {
    let touched = null;
    // the bar a reader drags
    let held = null;

    // one edit runs through several actions (a task, its summary, the tasks below): they are reported as one
    const settle = () => {
        const id = touched;
        touched = null;
        if (!api()) return;
        const { before } = remember();
        // a summary whose progress a reader set no longer takes it from its tasks
        const was = new Map(before.tasks.map((t) => [t.id, t.progress]));
        const own = read().tasks.filter((t) => t.derived && was.has(t.id) && was.get(t.id) !== t.progress);
        own.forEach((t) => quietly("update-task", { id: t.id, task: { derived: false } }));
        const { now } = remember();
        const report = changeReport(before.tasks, now.tasks, id);
        if (!report) return;
        summarise();
        latest.current.changed(task);
        const ids = [id, ...report.changes.map((c) => c.id)];
        save("onChange", report, latest.current.text("saveFailed", { title: report.title }), (later) => ({ tasks: takeBack(before.tasks, later.tasks, ids), links: later.links }));
    };
    const touch = (id) => {
        if (touched !== null) return;
        // dragging a summary moves the tasks below it, and SVAR reports those first
        touched = held !== null && below(read().tasks, held).includes(id) ? held : id;
        setTimeout(settle, 0);
    };

    const reportLink = (change, id) => {
        const { before, now } = remember();
        const link = now.links.find((l) => l.id === id) ?? before.links.find((l) => l.id === id);
        if (!link) return;
        save("onLinkChange", { change, ...linkPayload(link) }, latest.current.text("linkFailed"), (later) => ({
            tasks: later.tasks,
            links: [...later.links.filter((l) => l.id !== id), ...before.links.filter((l) => l.id === id)]
        }));
    };

    /** -OnCreate: what the reader asked for; the chart shows the task once the script sent it. */
    const create = ({ target, place, copyOf }) => {
        const { props, text, say } = latest.current;
        const { tasks } = read();
        const at = tasks.find((t) => t.id === target);
        const source = tasks.find((t) => t.id === copyOf);
        const like = source ?? at;
        const today = datesOf({ start: new Date(new Date().setHours(0, 0, 0, 0)), type: "task" }).start;
        const dates = like ? datesOf(like) : { start: today, end: today };
        say("");
        props.onCreate({
            title: source ? source.text : text("newTask"),
            start: dates.start, end: source ? dates.end : dates.start,
            parent: (place === "child" ? target : at?.parent) || null, target: target ?? null, place: target ? place : null, copyOf: copyOf ?? null
        });
    };

    const listen = (svar) => {
        for (const action of [...TASK_ACTIONS, "drag-task"]) svar.intercept(action, () => quiet() || can("onChange"));
        for (const action of Object.keys(LINK_CHANGE)) svar.intercept(action, () => quiet() || can("onLinkChange"));
        svar.intercept("add-link", (e) => quiet() || !read().links.some((l) => l.source === e.link.source && l.target === e.link.target && l.type === e.link.type));
        svar.intercept("show-editor", (e) => e.id === null || (can("onChange") && latest.current.props.editor !== false));
        svar.intercept("add-task", (e) => {
            if (!quiet() && can("onCreate")) create({ target: e.target, place: e.mode ?? "after" });
            return quiet();
        });
        svar.intercept("copy-task", (e) => {
            // the tasks below a copied one come as copies of their own (eventSource): the script copies the branch
            if (!quiet() && can("onCreate") && !e.eventSource) create({ target: e.target, place: e.mode ?? "after", copyOf: e.id });
            return quiet();
        });
        svar.on("drag-task", (e) => {
            held = e.id;
            if (!e.inProgress) setTimeout(() => { held = null; }, 0);
        });
        for (const action of TASK_ACTIONS) svar.on(action, (e) => { if (!quiet() && !e.inProgress) touch(e.id); });
        for (const [action, change] of Object.entries(LINK_CHANGE)) svar.on(action, (e) => { if (!quiet()) reportLink(change, e.id); });
    };
    return { create, listen };
}
