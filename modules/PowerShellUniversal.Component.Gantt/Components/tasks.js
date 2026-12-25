import { blockText, normalizeBlocks } from "../../../shared/js/blockData.js";
import { typeOf } from "../../../shared/js/typeList.js";
import { brokenTasks } from "./links.js";
import { datesOf, isDay, parseDate, parseEnd } from "./dates.js";

/*
 * Tasks and links between PowerShell and SVAR. Rows come from ConvertTo-UDGanttData (camelCased by
 * PSU): id, title, start, end, progress, parent, type, kind, dependsOn, hasChildren, fields, details.
 * SVAR's own `type` is the kind of a task (task, summary, milestone); the app's type of -Types is
 * `category` here, its detail blocks `blocks`, and what the search reads `search`.
 */
export const KINDS = Object.freeze(["task", "summary", "milestone"]);

/** The names -Links takes and $EventData gives, and SVAR's names. */
export const LINK_TYPES = Object.freeze({ FinishToStart: "e2s", StartToStart: "s2s", FinishToFinish: "e2e", StartToFinish: "s2e" });

const str = (v) => (v === null || v === undefined ? "" : String(v));
const rowsOf = (rows) => (Array.isArray(rows) ? rows : []).filter((r) => r && typeof r === "object");
const clamp = (n) => Math.min(100, Math.max(0, Math.round(Number(n)) || 0));

/** The rows' parents as a Map id → parent id; a parent that is not in the plan, or is a row below it, counts as none. */
function parentsOf(rows) {
    const ids = new Set(rows.map((r) => str(r.id)));
    const parents = new Map(rows.map((r) => [str(r.id), ids.has(str(r.parent)) ? str(r.parent) : ""]));
    for (const id of parents.keys()) {
        const seen = new Set([id]);
        for (let up = parents.get(id); up; up = parents.get(up)) {
            if (seen.has(up)) {
                parents.set(id, "");
                break;
            }
            seen.add(up);
        }
    }
    return parents;
}

/** A row's kind: as given, a parent is a summary, and a row without an end is a milestone. */
function kindOf(row, isParent) {
    const given = str(row.kind).toLowerCase();
    if (KINDS.includes(given)) return given;
    if (isParent || row.hasChildren === true) return "summary";
    return row.end ? "task" : "milestone";
}

/** What the search looks through besides the title and the type, which a reader can change: the extra columns and the details. */
function searchText(row, details) {
    return [...Object.values(row.fields || {}).map(str), blockText(details)].join(" ").toLowerCase();
}

function toTask(row, { parents, summaries, types, open }) {
    const id = str(row.id);
    const kind = kindOf(row, summaries.has(id));
    const start = parseDate(row.start);
    const end = parseEnd(row.end);
    // a summary without dates gets those of its tasks (withSpans)
    if (!start && !(kind === "summary" && summaries.has(id))) return null;
    const type = typeOf(types, row.type);
    const details = normalizeBlocks(row.details);
    const task = {
        id, text: str(row.title) || id, type: kind, parent: parents.get(id) || 0,
        category: type ? type.name : str(row.type), slot: type ? type.slot : 0,
        progress: clamp(row.progress), derived: kind === "summary" && (row.progress ?? "") === "", blocks: details, fields: row.fields || {}, search: searchText(row, details),
        waits: [row.dependsOn ?? []].flat().map(str)
    };
    if (kind === "milestone") task.start = isDay(row.start) ? parseEnd(row.start) : start;
    else if (start) {
        task.start = start;
        // an end before the start, or none: one day
        task.end = end && end > start ? end : parseEnd(row.start.slice(0, 10));
    }
    if (kind === "summary") {
        task.open = open(id);
        if (row.hasChildren === true && !summaries.has(id)) Object.assign(task, { lazy: true, open: false });
    }
    return task;
}

/** The tasks, where a summary without dates spans the tasks below it: also in the roadmap, where SVAR sees none of them. */
function withSpans(tasks) {
    const byId = new Map(tasks.map((t) => [t.id, t]));
    const spans = new Map();
    for (const t of tasks) {
        if (!t.start) continue;
        const last = t.end ?? t.start;
        // a summary with dates of its own stands for the tasks below it
        for (let up = byId.get(t.parent); up && !(up.type === "summary" && up.start); up = byId.get(up.parent)) {
            if (up.start) continue;
            const { start, end } = spans.get(up.id) ?? { start: t.start, end: last };
            spans.set(up.id, { start: t.start < start ? t.start : start, end: last > end ? last : end });
        }
    }
    return tasks.map((t) => (spans.has(t.id) ? { ...t, ...spans.get(t.id) } : t)).filter((t) => t.start);
}

/**
 * SVAR's tasks of the rows. Rows without an id or a start are left out, and so is a second row with the
 * same id; a child whose parent is left out stands at the top.
 * @param {unknown} rows
 * @param {Array<{name: string, label: string, slot: number}>} types
 * @param {(id: string) => boolean} open whether a branch starts open
 */
export function toTasks(rows, types, open = () => true) {
    const seen = new Set();
    const usable = rowsOf(rows).filter((r) => {
        const id = str(r.id);
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
    });
    const parents = parentsOf(usable);
    const summaries = new Set(parents.values());
    const tasks = withSpans(usable.map((row) => toTask(row, { parents, summaries, types, open })).filter(Boolean));
    const kept = new Set(tasks.map((t) => t.id));
    const placed = tasks.map((t) => (t.parent && !kept.has(t.parent) ? { ...t, parent: 0 } : t));
    const progress = summaryProgress(placed);
    return placed.map((t) => (progress.has(t.id) ? { ...t, progress: progress.get(t.id) } : t));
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

/** The type name of -Links or SVAR's own, as SVAR's; anything else is finish to start. */
function linkType(value) {
    const name = Object.keys(LINK_TYPES).find((k) => k.toLowerCase() === str(value).toLowerCase());
    return name ? LINK_TYPES[name] : LINK_TYPES.FinishToStart;
}

const linkName = (type) => Object.keys(LINK_TYPES).find((k) => LINK_TYPES[k] === type) ?? "FinishToStart";

/** The id of a dependency that has none of its own, which none of the ids in `taken` is. */
export function linkId({ source, target, type }, taken) {
    let id = `${source}>${target}>${linkName(type)}`;
    while (taken.has(id)) id += "+";
    return id;
}

/**
 * SVAR's links: those of -Links and one finish-to-start link per -DependsOn of a row. Links to a task
 * that is not in the plan, to itself, and a second one between the same ends are left out. `fromTask`: the
 * link came with a row.
 */
export function toLinks(links, rows, tasks) {
    const known = new Set(tasks.map((t) => t.id));
    const out = new Map();
    const taken = new Set(rowsOf(links).map((l) => str(l.id)));
    const add = (id, source, target, type, more) => {
        if (source === target || !known.has(source) || !known.has(target)) return;
        const key = JSON.stringify([source, target, type]);
        const link = out.get(key) ?? { id: id || linkId({ source, target, type }, taken), source, target, type };
        taken.add(link.id);
        out.set(key, { ...link, ...more });
    };
    for (const l of rowsOf(links)) add(str(l.id), str(l.source), str(l.target), linkType(l.type));
    for (const r of rowsOf(rows)) for (const from of [r.dependsOn ?? []].flat()) add("", str(from), str(r.id), LINK_TYPES.FinishToStart, { fromTask: true });
    return [...out.values()];
}

/** The links of -Links and of the tasks' -DependsOn that reach into a branch whose tasks came just now. */
export function linksInto(given, tasks, come) {
    const now = new Set(come.map((t) => t.id));
    return toLinks(given, tasks.map((t) => ({ id: t.id, dependsOn: t.waits })), tasks).filter((l) => now.has(l.source) || now.has(l.target));
}

/**
 * The rows of -Links with what the reader changed since: for new tasks that come without links. A link to a
 * task the plan does not have (yet) stays as it was given.
 * @param {unknown} given the rows of -Links
 * @param {{tasks: object[], links: object[]}} plan as the reader sees it
 */
export function linksSince(given, plan) {
    const known = new Set(plan.tasks.map((t) => t.id));
    const now = plan.links.filter((l) => !l.fromTask).map(linkPayload);
    return [...rowsOf(given).filter((l) => !known.has(str(l.source)) || !known.has(str(l.target))), ...now];
}

/** The links of a plan after new ones for -Links: those that came with a row stay, each dependency once. */
export function linksWith(given, { tasks, links }) {
    const same = (a) => (b) => a.source === b.source && a.target === b.target && a.type === b.type;
    const come = toLinks(given, [], tasks);
    const kept = links.filter((l) => l.fromTask);
    return [...come.map((l) => (kept.some(same(l)) ? { ...l, fromTask: true } : l)), ...kept.filter((l) => !come.some(same(l)))];
}

/** Whether every date of the plan is a whole day; a time of day anywhere makes hours the unit. */
export function isWholeDays(rows) {
    return rowsOf(rows).every((r) => (!r.start || isDay(r.start)) && (!r.end || isDay(r.end)));
}

/** What $EventData carries about a task: no details and no extra columns, they came from PowerShell. */
export function taskPayload(task) {
    if (!task) return null;
    return {
        id: str(task.id), title: str(task.text), ...datesOf(task),
        // a summary that takes it from the tasks below it has none of its own to save
        progress: task.derived ? null : clamp(task.progress),
        kind: KINDS.find((k) => k === (task.kind ?? task.type)) ?? "task", type: str(task.category) || null, parent: task.parent ? str(task.parent) : null
    };
}

/** What $EventData carries about a link. */
export function linkPayload(link) {
    return { id: str(link.id), source: str(link.source), target: str(link.target), type: linkName(link.type) };
}

/** Whether a task passes the search, which finds the type's label of `types` too, and the type filter. */
export function passes(task, query, hidden, types = []) {
    if (hidden.size && hidden.has(str(task.category).toLowerCase())) return false;
    return !query || [task.text, typeOf(types, task.category)?.label ?? task.category, task.search].some((text) => str(text).toLowerCase().includes(query));
}

/**
 * The tasks of the Roadmap: the top `depth` levels. A branch of the last shown level becomes a plain
 * bar with the dates and progress it has; `kind` keeps what it is in the plan.
 */
export function roadmapTasks(tasks, depth = 1) {
    const byId = new Map(tasks.map((t) => [t.id, t]));
    const level = (t) => (t.parent ? 1 + level(byId.get(t.parent)) : 1);
    return tasks.filter((t) => level(t) <= depth).map((t) => {
        const last = level(t) === depth;
        const [copy] = plainTasks([t]);
        delete copy.lazy;
        return { ...copy, type: t.type === "summary" && last ? "task" : t.type, kind: t.type, open: !last };
    });
}

// what the module keeps of a task; the rest is SVAR's own ($x, $y, data, duration, ...)
const KEPT = ["id", "text", "type", "parent", "start", "end", "progress", "category", "slot", "blocks", "fields", "search", "open", "lazy", "kind", "derived", "broken", "waits"];

/** SVAR's tasks as toTasks makes them, to give them back to SVAR later. */
export function plainTasks(tasks) {
    return tasks.map((t) => Object.fromEntries(KEPT.filter((k) => t[k] !== undefined).map((k) => [k, t[k]])));
}

let given = 0;
/**
 * The tasks for SVAR, marked as new. SVAR keeps its own where the content equals what it was given last,
 * so an edit taken back, or rows PowerShell sends again after one, would change nothing in the chart.
 */
export function newTasks(tasks, links) {
    given += 1;
    const broken = brokenTasks(tasks, links);
    return tasks.map((t) => ({ ...t, given, broken: broken.has(t.id) }));
}

/**
 * The parent and the place among its siblings of every task, by id.
 * @returns {Map<string, {parent: string | number, index: number}>}
 */
export function placesOf(tasks) {
    const count = new Map();
    return new Map(tasks.map((t) => {
        const parent = t.parent || 0;
        const index = count.get(parent) ?? 0;
        count.set(parent, index + 1);
        return [t.id, { parent, index }];
    }));
}

/** The ids of every task below one. */
export function below(tasks, id) {
    const inside = new Set([id]);
    // a parent stands before its children
    for (const t of tasks) if (inside.has(t.parent)) inside.add(t.id);
    inside.delete(id);
    return [...inside];
}

/** The first branch, a task itself or one below it, whose tasks -LoadChildren has not loaded yet; SVAR's task. */
export function firstUnloaded(task) {
    if (task?.lazy) return task;
    for (const child of task?.data ?? []) {
        const found = firstUnloaded(child);
        if (found) return found;
    }
    return null;
}

/** What $EventData carries as `notLoaded`: the ids of all such branches, for the script that finds the rest. */
export const unloadedIds = (tasks, id) => {
    const inside = new Set([id, ...below(tasks, id)]);
    return tasks.filter((t) => t.lazy && inside.has(t.id)).map((t) => t.id);
};

/**
 * The ids the search and the type filter leave: the tasks that match, the ones below a match of the
 * search, and every parent of one, so no task stands without its branch.
 * @returns {Set<string> | null} null without a search or filter
 */
export function visibleIds(tasks, query, hidden, types) {
    if (!query && !hidden.size) return null;
    const visible = new Set();
    const parents = new Map(tasks.map((t) => [t.id, t.parent]));
    const found = new Set();
    for (const t of tasks) {
        if (passes(t, query, hidden, types) || (query && found.has(t.parent) && passes(t, "", hidden))) {
            found.add(t.id);
            for (let id = t.id; id && !visible.has(id); id = parents.get(id)) visible.add(id);
        }
    }
    return visible;
}
