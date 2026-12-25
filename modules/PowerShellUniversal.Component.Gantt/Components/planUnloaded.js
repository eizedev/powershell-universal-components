import { firstUnloaded } from "./tasks.js";

/**
 * Edits that need the tasks of a branch nobody opened yet (-LoadChildren): they wait until it is open, and the
 * chart says which one.
 */
export function unloadedGuard({ latest, api, task, read, quiet, allowed }) {
    const isOpen = (closed) => {
        if (closed) latest.current.say(latest.current.text("notLoaded", { title: closed.text }));
        return !closed;
    };
    /** SVAR moves a phase with the tasks it knows: the others would stay behind. */
    const drag = ({ id }) => quiet() || (allowed() && isOpen(firstUnloaded(api().getTask(id))));
    /** A phase that gets a task before its own are loaded would shrink to that one. */
    const into = (branch) => !branch?.lazy || isOpen(branch);
    const above = (id) => {
        const beside = read().tasks.filter((t) => t.parent === task(id)?.parent);
        return beside[beside.findIndex((t) => t.id === id) - 1];
    };
    return (svar) => {
        svar.intercept("drag-task", drag);
        svar.intercept("move-task", ({ target, mode }) => quiet() || mode !== "child" || into(task(target)));
        svar.intercept("indent-task", ({ id, mode }) => quiet() || !mode || into(above(id)));
    };
}
