import { endOf, startOf } from "./dates.js";

/*
 * What a phase takes from the tasks below it: its dates, and its progress where it has none of its own.
 */
const clamp = (n) => Math.min(100, Math.max(0, Math.round(n) || 0));

/**
 * The dates of phases that span the tasks below them, a milestone with its own day.
 * @param {object[]} tasks SVAR's tasks
 * @param {(phase: object) => boolean} wanted which phases; the others count with the dates they have
 * @returns {Map<string, {start: Date, end: Date}>} by id; a phase without a dated task below it is not in it
 */
export function phaseSpans(tasks, wanted) {
    const children = new Map();
    for (const t of tasks) {
        if (!children.has(t.parent)) children.set(t.parent, []);
        children.get(t.parent).push(t);
    }
    const spans = new Map();
    const datesOf = (t) => (t.type === "summary" && wanted(t) && inside(t)) || (t.start ? { start: startOf(t), end: endOf(t) } : null);
    const inside = (parent) => {
        if (spans.has(parent.id)) return spans.get(parent.id);
        // a task with tasks below it counts with them, a phase stands for its own
        const all = (children.get(parent.id) ?? []).flatMap((t) => [datesOf(t), t.type !== "summary" && inside(t)]).filter(Boolean);
        const span = all.length ? { start: new Date(Math.min(...all.map((d) => +d.start))), end: new Date(Math.max(...all.map((d) => +d.end))) } : null;
        spans.set(parent.id, span);
        return span;
    };
    return new Map(tasks.filter((t) => t.type === "summary" && wanted(t)).map((t) => [t.id, inside(t)]).filter(([, span]) => span));
}

/** The phases above every task that has other dates, another place or another kind than before, came or went. */
export function phasesAround(before, after) {
    const [was, now] = [before, after].map((tasks) => new Map(tasks.map((t) => [t.id, t])));
    const same = (a, b) => a && b && +a.start === +b.start && +(a.end ?? 0) === +(b.end ?? 0) && a.parent === b.parent && a.type === b.type;
    const around = new Set();
    for (const id of new Set([...was.keys(), ...now.keys()])) {
        if (same(was.get(id), now.get(id))) continue;
        for (const plan of [was, now]) for (let up = plan.get(id)?.parent; up; up = plan.get(up)?.parent) around.add(up);
    }
    return around;
}

/**
 * The progress of the summaries whose rows give none (`derived`): that of the tasks below them, each
 * weighted by its length. Milestones have no length and do not count.
 * @returns {Map<string, number>} by id
 */
export function summaryProgress(tasks) {
    const byId = new Map(tasks.map((t) => [t.id, t]));
    const sums = new Map();
    for (const t of tasks) {
        if (!t.start || !t.end || t.type === "milestone" || t.derived) continue;
        const length = t.end - t.start;
        // a summary with a progress of its own stands for the tasks below it
        for (let up = byId.get(t.parent); up?.derived; up = byId.get(up.parent)) {
            const sum = sums.get(up.id) ?? { done: 0, all: 0 };
            sums.set(up.id, { done: sum.done + length * t.progress, all: sum.all + length });
        }
    }
    return new Map([...sums].map(([id, { done, all }]) => [id, clamp(done / all)]));
}
