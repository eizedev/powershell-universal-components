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
    /** The columns that sort the table, the first one first: [{ key, order }]. */
    const sortBy = (columns) => { sorting = columns; };
    /** A click on a column's head: ascending, descending, then the plan's own order again. */
    const ends = ({ key, order }) => order === "asc" && sorting.some((s) => s.key === key && s.order === "desc");
    const others = ({ key, add }) => (add ? sorting.filter((s) => s.key !== key) : []);
    const listen = (api, { quiet, read, remember, latest }) => {
        // the third click: the rows are given anew, since SVAR has no way back
        api.intercept("sort-tasks", (e) => {
            if (quiet() || !ends(e)) return true;
            const now = read();
            sortBy(others(e));
            latest.current.again(now);
            return false;
        });
        api.on("sort-tasks", (e) => {
            if (quiet()) return;
            sortBy([...others(e), { key: e.key, order: e.order }]);
            remember();
        });
    };
    return { own, sortBy, listen, sorting: () => sorting };
}
