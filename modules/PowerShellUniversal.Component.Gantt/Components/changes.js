import { dateFormat, datesOf, rangeText } from "./dates.js";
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
 * What a move or another length changed, with the dates before it: a reader can put it back.
 * @param {object[]} before
 * @param {object[]} after
 * @param {object} report of changeReport
 * @param {{text: (key: string, values: object) => string, locale: string}} words
 * @returns {string} empty for an edit that left the dates of the task alone
 */
export function movedText(before, after, { id, title, changes }, { text, locale }) {
    const [old, now] = [before, after].map((tasks) => rangeText(datesOf(tasks.find((t) => t.id === id)), dateFormat(locale)));
    if (old === now) return "";
    // a phase that grew with the task did not move
    const above = new Set();
    for (let up = after.find((t) => t.id === id).parent; up; up = after.find((t) => t.id === up)?.parent) above.add(up);
    const count = changes.filter((c) => c.id !== id && !above.has(c.id)).length;
    return [text("moved", { title, now, old }), count && text("movedWith", { count })].filter(Boolean).join(" ");
}
