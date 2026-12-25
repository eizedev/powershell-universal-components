/*
 * What the documentation says the Gantt chart shows of a stored plan (docs/gantt/data.md, events.md and
 * export.md), written from those pages and not from the module's code: the sequences in
 * site-gantt-sequences.spec.mjs compare the chart's JSON export with it.
 */
const DAY_MS = 86400000;
const days = (t) => (Date.parse(t.end) - Date.parse(t.start)) / DAY_MS + 1;
const milestone = (t) => t.kind !== "summary" && Boolean(t.start) && !t.end;

/** data.md, "Dependencies": the rows of -Links and the ids of -DependsOn; "a dependency in both counts once"; one without a task is left out. */
function dependencies(tasks, links) {
    const known = new Set(tasks.map((t) => t.id));
    const all = [...links.map((l) => [l.source, l.target, l.type ?? "FinishToStart"]), ...tasks.flatMap((t) => (t.dependsOn ?? []).map((id) => [id, t.id, "FinishToStart"]))];
    return [...new Set(all.filter(([source, target]) => known.has(source) && known.has(target)).map((l) => l.join(" ")))].sort();
}

/** @returns {{tasks: object[], links: string[]}} the plan as `fromFile` gives it */
export function documented(stored, links) {
    const below = (id) => stored.filter((t) => (t.parent || "") === id);
    const isPhase = (t) => t.kind === "summary" || below(t.id).length > 0;
    // "A phase without a start takes its dates from the tasks below it", a milestone being one day
    const span = (t) => {
        if (!isPhase(t) || t.start) return t.start ? [t.start, t.end ?? t.start] : null;
        const inside = below(t.id).map(span).filter(Boolean);
        return inside.length ? [inside.map((s) => s[0]).sort()[0], inside.map((s) => s[1]).sort().at(-1)] : null;
    };
    // "A phase without a -Progress shows that of its tasks, weighted by their length"
    const weigh = (t) => below(t.id).filter((k) => !milestone(k)).map((k) => {
        const [start, end] = span(k) ?? [];
        return isPhase(k) && (k.progress ?? null) === null ? weigh(k) : { all: start ? days({ start, end }) : 0, done: start ? days({ start, end }) * (k.progress ?? 0) : 0 };
    }).reduce((sum, k) => ({ all: sum.all + k.all, done: sum.done + k.done }), { all: 0, done: 0 });
    const progress = (t) => {
        if (milestone(t)) return null;
        if (!isPhase(t) || (t.progress ?? null) !== null) return t.progress ?? 0;
        const { all, done } = weigh(t);
        return all ? Math.round(done / all) : 0;
    };
    // "A parent stands before its tasks"; "without a dated task there it is left out"
    const rows = (id) => below(id).filter(span).flatMap((t) => [{
        id: t.id, title: t.title, parent: t.parent || null, start: span(t)[0], end: milestone(t) ? null : span(t)[1],
        kind: isPhase(t) ? "summary" : milestone(t) ? "milestone" : "task", progress: progress(t)
    }, ...rows(t.id)]);
    const tasks = rows("");
    return { tasks, links: dependencies(stored.filter((t) => tasks.some((s) => s.id === t.id)), links) };
}

/** The same of the chart's JSON export. */
export function fromFile({ tasks, links }) {
    return {
        tasks: tasks.map(({ id, title, parent, start, end, kind, progress }) => ({ id, title, parent, start, end, kind, progress })),
        links: links.map((l) => [l.source, l.target, l.type].join(" ")).sort()
    };
}
