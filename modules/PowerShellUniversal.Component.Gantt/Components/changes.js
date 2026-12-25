import { placesOf, taskPayload } from "./tasks.js";

/*
 * What a reader's edit changed: the plan before and after it, compared. SVAR reports one edit in several
 * steps (a moved task, its summary, the tasks below it); the comparison gives the script one report with
 * all of them.
 */

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** What the reader did: progress, move, resize, order (another place or parent) or edit. */
function kindOfChange(old, now, moved) {
    const changed = Object.keys(now).filter((k) => now[k] !== old[k]);
    if (moved) return "order";
    if (changed.every((k) => k === "progress")) return "progress";
    if (changed.some((k) => k !== "start" && k !== "end")) return "edit";
    return changed.length === 2 || now.end === null ? "move" : "resize";
}

/** The tasks of both plans whose dates or other values differ, by id. */
export function changedIds(before, after) {
    const was = new Map(before.map((t) => [t.id, taskPayload(t)]));
    return after.filter((t) => was.has(t.id) && !same(was.get(t.id), taskPayload(t))).map((t) => t.id);
}

/** The row of siblings a task stands in: two changes of one row wait for each other, since each sends a place in it. */
export const rowOf = (tasks, id) => `siblings:${tasks.find((t) => t.id === id)?.parent || ""}`;

/** What $EventData carries about the tasks with these ids: `index` is the place among the siblings. */
export function payloads(tasks, ids) {
    const place = placesOf(tasks);
    const byId = new Map(tasks.map((t) => [t.id, t]));
    return ids.map((id) => ({ ...taskPayload(byId.get(id)), index: place.get(id).index }));
}

/**
 * The report of one edit for -OnChange, or null when it changed nothing.
 * @param {object[]} before the tasks before it (plainTasks)
 * @param {object[]} after the tasks after it
 * @param {string} id the task the reader edited
 * @returns {null | object} the task as it is now, with kind of change, `index` among its siblings, `old`
 *   (the values it had) and `changes` (every task the edit changed, this one first)
 */
export function changeReport(before, after, id) {
    const was = new Map(before.map((t) => [t.id, taskPayload(t)]));
    const wasPlace = placesOf(before);
    const place = placesOf(after);
    const moved = !same(wasPlace.get(id), place.get(id));
    const changed = changedIds(before, after);
    if (!place.has(id) || !was.has(id)) return null;
    if (!changed.length && !moved) return null;
    // the task the reader took hold of may be unchanged: a summary's bar moves the tasks below it
    const main = moved || changed.includes(id) ? id : changed[0];
    const ids = [main, ...changed.filter((c) => c !== main)];
    const old = { ...was.get(main), index: wasPlace.get(main).index };
    return { change: kindOfChange(was.get(main), taskPayload(after.find((t) => t.id === main)), moved && main === id), ...payloads(after, [main])[0], old, changes: payloads(after, ids) };
}

/**
 * The plan with an edit taken back whose script failed: the edited tasks as they were, everything the
 * reader did since then kept, their order too. Deleted and moved tasks return to their place.
 * @param {object[]} before the tasks before the edit
 * @param {object[]} now the tasks now
 * @param {string[]} ids the tasks the edit changed or deleted
 * @param {string | null} moved the task it gave another place
 */
export function takeBack(before, now, ids, moved = null) {
    const was = new Map(before.filter((t) => ids.includes(t.id)).map((t) => [t.id, t]));
    const there = new Set(now.map((t) => t.id));
    const tasks = now.filter((t) => t.id !== moved).map((t) => was.get(t.id) ?? t);
    const parentOf = (t) => t.parent || 0;
    before.forEach((task, i) => {
        if (!was.has(task.id) || (there.has(task.id) && task.id !== moved)) return;
        // after the sibling it stood behind, else first below its parent
        const earlier = before.slice(0, i).filter((t) => parentOf(t) === parentOf(task)).map((t) => t.id);
        const behind = tasks.findLastIndex((t) => earlier.includes(t.id) && parentOf(t) === parentOf(task));
        tasks.splice(1 + (behind >= 0 ? behind : tasks.findIndex((t) => t.id === task.parent)), 0, task);
    });
    return tasks;
}
