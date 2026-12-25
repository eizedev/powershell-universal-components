import { linkId, linkType, rowsOf, str, toTasks } from "./tasks.js";
import { typeOf } from "../../../shared/js/typeList.js";

/*
 * The dependencies as they were given: `links`, the rows of -Links, and `waits`, the ids each task names in
 * -DependsOn (a Map by the task's id). What a reader changes is changed here. The lines of the chart are only
 * ever worked out from it (`drawnLinks`), never the other way round: so new tasks bring their own -DependsOn
 * and leave -Links alone, and new -Links leave the tasks' alone. A dependency the reader drew is in `links`
 * (`own`) until tasks come that name it: then the app keeps it in their column, and it goes when they do.
 */
const E2S = "e2s";

function linksOf(rows) {
    return rowsOf(rows).map((l) => ({ id: str(l.id), source: str(l.source), target: str(l.target), type: linkType(l.type) }));
}

function waitsOf(rows) {
    const waits = new Map();
    // the first row of an id counts, as in toTasks
    for (const r of rowsOf(rows)) if (!waits.has(str(r.id))) waits.set(str(r.id), [r.dependsOn ?? []].flat().map(str));
    return waits;
}

export const givenOf = (links, rows) => ({ links: linksOf(links), waits: waitsOf(rows) });

/** What makes two dependencies the same one. */
export const keyOf = ({ source, target, type }) => JSON.stringify([source, target, type]);

/** Every dependency the app or the reader gave, also of tasks the chart does not know yet. */
export const givenLinks = ({ links, waits }) => [...links, ...[...waits].flatMap(([target, sources]) => sources.map((source) => ({ source, target, type: E2S })))];

/** SVAR's links: every dependency between two of the tasks, once, whichever of the two ways it came. */
export function drawnLinks({ links, waits }, tasks) {
    const known = new Set(tasks.map((t) => t.id));
    const taken = new Set(links.map((l) => l.id));
    const out = new Map();
    const add = (link) => {
        const { id, source, target, type } = link;
        if (source === target || !known.has(source) || !known.has(target) || out.has(keyOf(link))) return;
        const own = id || linkId(link, taken);
        taken.add(own);
        out.set(keyOf(link), { id: own, source, target, type });
    };
    links.forEach(add);
    for (const [target, sources] of waits) for (const source of sources) add({ source, target, type: E2S });
    return [...out.values()];
}

/** After a reader's change: `was` is the dependency before it, `now` the one after it; null where there is none. */
export function relinked({ links, waits }, was, now) {
    const rest = { links, waits };
    if (was) {
        rest.links = links.filter((l) => keyOf(l) !== keyOf(was));
        if (was.type === E2S && waits.get(was.target)?.includes(was.source)) rest.waits = new Map(waits).set(was.target, waits.get(was.target).filter((id) => id !== was.source));
    }
    // the id stays with another type: it is the one the event names and the script knows
    return now ? { ...rest, links: [...rest.links, { id: now.id, source: now.source, target: now.target, type: now.type, own: true }] } : rest;
}

/** Without the dependencies of tasks the reader deleted. */
export function unlinked({ links, waits }, gone) {
    return {
        links: links.filter((l) => !gone.has(l.source) && !gone.has(l.target)),
        waits: new Map([...waits].filter(([id]) => !gone.has(id)).map(([id, sources]) => [id, sources.filter((s) => !gone.has(s))]))
    };
}

/** The rows of -Links and the reader's own dependencies, without those the tasks name by now. */
const notNamed = (links, waits) => links.filter((l) => !l.own || l.type !== E2S || !waits.get(l.target)?.includes(l.source));

/** With the tasks of a branch that loaded just now. */
export function withBranch(given, rows) {
    const waits = new Map([...given.waits, ...waitsOf(rows)]);
    return { links: notNamed(given.links, waits), waits };
}

/**
 * The plan after PowerShell sent something: only what is new replaces what the reader sees.
 * @param {{rows: unknown, links: unknown, types: object[]}} sent
 * @param {null | {sent: object, plan: {tasks: object[], given: object}}} before what was sent before, and the plan the reader made of it
 * @param {(id: string) => boolean} open whether a branch starts open
 */
export function planAfter(sent, before, open) {
    const fresh = (key) => !before || before.sent[key] !== sent[key];
    const slot = (t) => ({ ...t, slot: typeOf(sent.types, t.category)?.slot ?? 0 });
    const tasks = fresh("rows") ? toTasks(sent.rows, sent.types, open) : fresh("types") ? before.plan.tasks.map(slot) : before.plan.tasks;
    const waits = fresh("rows") ? waitsOf(sent.rows) : before.plan.given.waits;
    const given = { links: fresh("links") ? linksOf(sent.links) : notNamed(before.plan.given.links, waits), waits };
    return { tasks, given, links: drawnLinks(given, tasks) };
}
