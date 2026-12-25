import { datesOf, parseDate, parseEnd } from "./dates.js";
import { closesCircle, dependencies } from "./links.js";
import { typeOf } from "../../../shared/js/typeList.js";
import { below, taskPayload } from "./tasks.js";

/*
 * What the task form (TaskForm.jsx) starts with, and what SVAR gets from it.
 */

/** The form's values of a task the reader edits. */
export function formOf(task, { tasks, links }, withLinks) {
    const { title, kind, type, progress } = taskPayload(task);
    const inside = new Set([task.id, ...below(tasks, task.id)]);
    const byId = new Map(tasks.map((t) => [t.id, t]));
    const above = new Set();
    for (let up = task.parent; up; up = byId.get(up)?.parent) above.add(up);
    return {
        id: task.id, title, kind, type, ...datesOf(task), progress: progress ?? "", summed: inside.size > 1,
        ...(withLinks ? {
            links: dependencies(task.id, links, (id) => byId.get(id)).before.map((l) => ({ id: l.link, source: l.id, text: l.text, type: l.type })),
            others: tasks.filter((t) => !inside.has(t.id) && !above.has(t.id) && !closesCircle(links, t.id, task.id)).map((t) => ({ id: t.id, text: t.text }))
        } : {})
    };
}

/** The values the reader changed, as SVAR's update-task takes them; null without a change. */
export function changesOf(form, values, types) {
    const task = {};
    if (values.title !== form.title) task.text = values.title;
    if (values.type !== form.type) Object.assign(task, { category: values.type, slot: typeOf(types, values.type)?.slot ?? 0 });
    if (values.kind !== form.kind) task.type = values.kind;
    if (!form.summed && (values.start !== form.start || values.end !== form.end || values.kind !== form.kind)) {
        // SVAR holds a whole day's milestone at the end of the day (dates.js)
        if (values.kind === "milestone") task.start = values.start.length > 10 ? parseDate(values.start) : parseEnd(values.start);
        else Object.assign(task, { start: parseDate(values.start), end: parseEnd(values.end) });
    }
    const progress = String(values.progress).trim();
    if (progress !== String(form.progress)) {
        // an emptied progress of a summary is that of the tasks below it again
        if (values.kind === "summary" && progress === "") task.derived = true;
        else Object.assign(task, { progress: Math.min(100, Math.max(0, Math.round(Number(progress)) || 0)), derived: false });
    }
    return Object.keys(task).length ? task : null;
}

/** SVAR's actions for the dependencies the reader changed in the form. */
export function linkChanges(form, values) {
    if (!form.links) return [];
    const kept = new Map(values.links.filter((l) => l.id).map((l) => [l.id, l]));
    return [
        ...form.links.filter((l) => !kept.has(l.id)).map((l) => ["delete-link", { id: l.id, sure: true }]),
        ...form.links.filter((l) => kept.has(l.id) && kept.get(l.id).type !== l.type).map((l) => ["update-link", { id: l.id, link: { type: kept.get(l.id).type } }]),
        ...values.links.filter((l) => !l.id).map((l) => ["add-link", { link: { source: l.source, target: form.id, type: l.type } }])
    ];
}
