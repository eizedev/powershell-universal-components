import { changedIds, payloads, rowOf, takeBack } from "./changes.js";
import { below, taskPayload } from "./tasks.js";

/*
 * Deleting from the plan (plan.js): the question first. A task leaves the chart with everything below it
 * and -OnDelete runs; when its script fails, they return to their place. A dependency goes on as an edit
 * (planEdits.js).
 */
const titleOf = (tasks, id) => tasks.find((t) => t.id === id)?.text ?? id;

/** SVAR deletes several selected tasks, or links of the edit form, one by one: one question for all of them. */
function collected(ask) {
    let ids = null;
    return (id) => {
        if (ids) {
            ids.push(id);
            return;
        }
        ids = [id];
        queueMicrotask(() => {
            const all = ids;
            ids = null;
            ask(all);
        });
    };
}

export function deletion({ latest, api, quiet, read, remember, quietly, can, save, derive }) {
    const remove = (ids) => {
        for (const id of ids) {
            const { now: before } = remember();
            const task = before.tasks.find((t) => t.id === id);
            if (!task) continue;
            const children = below(before.tasks, id);
            const gone = new Set([id, ...children]);
            quietly("delete-task", { id, sure: true });
            // the branches it stood in end earlier or start later without it
            const { tasks: after } = remember().now;
            const others = changedIds(before.tasks, after);
            const back = [...gone, ...others];
            const links = before.links.filter((l) => gone.has(l.source) || gone.has(l.target));
            derive();
            latest.current.removed(gone);
            save({
                handler: "onDelete", payload: { ...taskPayload(task), children, changes: payloads(after, others) }, message: latest.current.text("deleteFailed", { title: task.text }),
                ids: [...back, ...links.map((l) => l.id), rowOf(before.tasks, id)],
                undo: (later) => ({ tasks: takeBack(before.tasks, later.tasks, back), links: [...later.links, ...links.filter((l) => !later.links.some((n) => n.id === l.id))] })
            });
        }
    };

    const askTasks = collected((asked) => {
        const { tasks, links: all } = read();
        const inside = new Set(asked.flatMap((a) => below(tasks, a)));
        const ids = asked.filter((a) => !inside.has(a) && tasks.some((t) => t.id === a));
        if (!ids.length) return;
        if (latest.current.props.confirmDelete === false) {
            remove(ids);
            return;
        }
        const { ask, text } = latest.current;
        const children = ids.reduce((n, i) => n + below(tasks, i).length, 0);
        const gone = new Set(ids.flatMap((i) => [i, ...below(tasks, i)]));
        const links = all.filter((l) => gone.has(l.source) || gone.has(l.target)).length;
        ask({
            title: ids.length > 1 ? text("deleteMany", { count: ids.length }) : text("deleteTitle", { title: titleOf(tasks, ids[0]) }),
            text: [children && text("deleteChildren", { count: children }), links && text("deleteWithLinks", { count: links })].filter(Boolean).join("\n"), tasks: ids
        });
    });
    const askLinks = collected((ids) => {
        const { tasks, links } = read();
        const link = links.find((l) => l.id === ids[0]);
        if (!link) return;
        const { ask, text } = latest.current;
        ask({
            title: ids.length > 1 ? text("deleteLinks", { count: ids.length }) : text("deleteLink", { source: titleOf(tasks, link.source), target: titleOf(tasks, link.target) }),
            links: ids
        });
    });

    const listen = (svar) => {
        svar.intercept("delete-task", (e) => {
            if (!e.sure && can("onDelete")) askTasks(e.id);
            return e.sure === true;
        });
        svar.intercept("delete-link", (e) => {
            if (quiet() || e.sure || latest.current.props.confirmDelete === false) return true;
            if (can("onLinkChange")) askLinks(e.id);
            return false;
        });
    };
    /** The reader said yes: the question names the tasks or the dependencies. */
    const confirmed = ({ tasks, links = [] }) => {
        if (!api()) return;
        if (tasks) remove(tasks);
        links.forEach((id) => api().exec("delete-link", { id, sure: true }));
    };
    return { confirmed, listen };
}
