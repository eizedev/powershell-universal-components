/*
 * The branches of the plan (plan.js) a reader opened and closed. SVAR forgets them with new rows, and a
 * filter opens them.
 */
export function branches({ latest, api, read, quietly }) {
    const open = new Map();
    // the selected task of a branch that loads again
    let wanted = null;

    const applyOpen = () => {
        for (const t of read().tasks) {
            const mode = open.get(t.id) ?? !latest.current.props.collapsed;
            if (t.type === "summary" && !t.lazy && t.open !== mode) quietly("open-task", { id: t.id, mode });
        }
    };
    /** Branches the reader had open and new rows brought without their tasks load again. @returns whether there are any */
    const reopen = () => {
        const closed = read().tasks.filter((t) => t.lazy && open.get(t.id) && !api().getTask(t.id).open);
        closed.forEach((t) => quietly("open-task", { id: t.id, mode: true }));
        return closed.length > 0;
    };
    return {
        open, applyOpen,
        /** After new rows; `selected` is selected again once its branch has loaded. */
        wait: (selected) => { wanted = reopen() && selected && !api().getTask(selected) ? selected : null; },
        /** The reader selected another task. */
        choose: () => { wanted = null; },
        /** A branch has its tasks. */
        loaded: () => {
            reopen();
            if (!wanted || !api().getTask(wanted)) return;
            quietly("select-task", { id: wanted });
            wanted = null;
        },
        /** Opens or closes every branch; a branch that loads its tasks stays as it is. */
        openAll: (mode) => {
            const { tasks } = read();
            const known = tasks.filter((t) => t.type === "summary" && !t.lazy);
            known.forEach((t) => open.set(t.id, mode));
            // 0 is SVAR's root: one call for the whole plan, where a large one takes seconds branch by branch
            if (known.length === tasks.filter((t) => t.type === "summary").length) quietly("open-task", { id: 0, mode, nested: true });
            else known.forEach((t) => quietly("open-task", { id: t.id, mode }));
        }
    };
}
