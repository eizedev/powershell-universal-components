/*
 * The plan's own order of the tasks (plan.js). A column that sorts the table reorders SVAR's tasks too;
 * the place a script gets (`index`) and the plan given back to SVAR never follow that.
 */
export function planOrder() {
    let sorting = [];
    let places = new Map();
    /** The tasks as SVAR has them, in the plan's order; those that came while a column sorts stand last below their parent. */
    const own = (tasks) => {
        if (!sorting.length) {
            places = new Map(tasks.map((t, i) => [t.id, i]));
            return tasks;
        }
        for (const t of tasks) if (!places.has(t.id)) places.set(t.id, places.size);
        const below = new Map();
        for (const t of [...tasks].sort((a, b) => places.get(a.id) - places.get(b.id))) {
            const parent = t.parent || 0;
            if (!below.has(parent)) below.set(parent, []);
            below.get(parent).push(t);
        }
        const walk = (id) => (below.get(id) ?? []).flatMap((t) => [t, ...walk(t.id)]);
        return walk(0);
    };
    return {
        own,
        sorting: () => sorting,
        /** The columns that sort the table, the first one first: [{ key, order }]. */
        sortBy: (columns) => { sorting = columns; },
        /** A click on a column's head: ascending, descending, then the plan's own order again. */
        endsWith: ({ key, order }) => order === "asc" && sorting.some((s) => s.key === key && s.order === "desc"),
        after: ({ key, order, add }, ends) => [...(add ? sorting.filter((s) => s.key !== key) : []), ...(ends ? [] : [{ key, order }])]
    };
}
