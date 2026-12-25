import { takeBack } from "./changes.js";
import { below, taskPayload } from "./tasks.js";

/*
 * Deleting from the plan (plan.js): the question first, then the task and everything below it leave the
 * chart and -OnDelete runs; when its script fails, they return to their place.
 */
export function deletion({ latest, read, remember, quietly, can, save }) {
    const remove = (ids) => {
        for (const id of ids) {
            const { now: before } = remember();
            const task = before.tasks.find((t) => t.id === id);
            if (!task) continue;
            const children = below(before.tasks, id);
            const gone = new Set([id, ...children]);
            quietly("delete-task", { id, sure: true });
            remember();
            latest.current.removed(gone);
            save("onDelete", { ...taskPayload(task), children }, latest.current.text("deleteFailed", { title: task.text }), (later) => ({
                tasks: takeBack(before.tasks, later.tasks, [...gone]),
                links: [...later.links, ...before.links.filter((l) => (gone.has(l.source) || gone.has(l.target)) && !later.links.some((n) => n.id === l.id))]
            }));
        }
    };

    // SVAR deletes several selected tasks one by one: the question comes once, for all of them
    let asked = null;
    const ask = (id) => {
        if (asked) {
            asked.push(id);
            return;
        }
        asked = [id];
        queueMicrotask(() => {
            const { tasks } = read();
            const inside = new Set(asked.flatMap((a) => below(tasks, a)));
            const ids = asked.filter((a) => !inside.has(a) && tasks.some((t) => t.id === a));
            asked = null;
            if (!ids.length) return;
            if (latest.current.props.confirmDelete === false) remove(ids);
            else latest.current.ask({ ids, title: tasks.find((t) => t.id === ids[0]).text, count: ids.length, children: ids.reduce((n, i) => n + below(tasks, i).length, 0) });
        });
    };

    const listen = (svar) => svar.intercept("delete-task", (e) => {
        if (!e.sure && can("onDelete")) ask(e.id);
        return e.sure === true;
    });
    return { remove, listen };
}
