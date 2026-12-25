import { addDays, isMidnight } from "./dates.js";

/*
 * What the dependencies of the plan mean: circles, which none may close, and dates that do not keep to
 * them. The chart moves no task by itself; the detail panel names what does not fit.
 */

/** Whether a dependency from source to target would close a circle. */
export function closesCircle(links, source, target) {
    const next = new Map();
    for (const l of links) next.set(l.source, [...(next.get(l.source) ?? []), l.target]);
    const seen = new Set();
    const open = [target];
    while (open.length) {
        const id = open.pop();
        if (id === source) return true;
        if (seen.has(id)) continue;
        seen.add(id);
        open.push(...(next.get(id) ?? []));
    }
    return false;
}

// a milestone of a whole day stands at the end of its day: a task may start on the same day
const startOf = (t) => (t.type === "milestone" && isMidnight(t.start) ? addDays(t.start, -1) : t.start);
const endOf = (t) => (t.type === "milestone" ? t.start : t.end);

/** Whether the dates of two tasks break the dependency between them. */
export function isBroken(link, source, target) {
    if (!source?.start || !target?.start) return false;
    const from = link.type[0] === "s" || source.type === "milestone" ? startOf(source) : endOf(source);
    const to = link.type[2] === "s" && target.type !== "milestone" ? startOf(target) : endOf(target);
    return Boolean(from && to && to < from);
}

/**
 * The tasks a task depends on and those that need it, for the detail panel and the form.
 * @param {string} id
 * @param {object[]} links
 * @param {(id: string) => object | undefined} task
 */
export function dependencies(id, links, task) {
    const side = (own, other) => links.filter((l) => l[own] === id && task(l[other]))
        .map((l) => ({ link: l.id, type: l.type, id: l[other], text: task(l[other]).text, broken: isBroken(l, task(l.source), task(l.target)) }));
    return { before: side("target", "source"), after: side("source", "target") };
}
