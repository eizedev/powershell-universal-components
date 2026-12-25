import { isError, notRun, parseAnswer } from "../../../shared/js/answer.js";

const same = (a, b) => Boolean(a && b) && a.tasks === b.tasks && a.links === b.links;

/*
 * How the reader's changes reach the app's handlers (plan.js). The chart shows a change at once. Its script
 * runs after those of earlier changes to the same tasks, since it saves the values they left. When a script
 * fails, the chart takes the change back with the ones that waited for it, which never reach the app, and
 * says so. PSU can mount the chart again while a script runs (useRemount.js): the changes go over to the
 * new chart, which takes a failed one back.
 */
export function saving({ latest, shown }) {
    const running = new Set();
    let started = null;

    /** Calls a handler. @returns {Promise<boolean>} whether its script ran without an error */
    const call = (handler, payload) => Promise.resolve(latest.current.props[handler](payload)).then((answer) => {
        const parsed = parseAnswer(answer);
        return !isError(parsed) && !notRun(parsed);
    }, () => false);

    /** The changes that waited for a failed one, in the order the reader made them. */
    const waitingFor = (entry) => [...running].reduce((found, other) => (other.after.some((e) => found.includes(e)) ? [...found, other] : found), [entry]);
    const failed = (entry) => {
        const { roadmap, rows, source, commit, say } = latest.current;
        // the roadmap shows a part of the plan only, and a new chart is not there at once
        const now = (!roadmap && shown()) || rows;
        const lost = waitingFor(entry);
        lost.forEach((e) => {
            e.lost = true;
            running.delete(e);
        });
        say([...new Set(lost.map((e) => e.message))].join(" "));
        // rows a script sent since then show what is stored: they stay
        const undo = lost.filter((e) => same(e.source, source)).reverse();
        if (undo.length) commit(undo.reduce((plan, e) => e.undo(plan), now));
    };
    const own = (save) => {
        Object.assign(save, { failed, running });
        running.add(save);
    };
    /**
     * Calls a handler for a change the chart shows already.
     * @param {{handler: string, payload: object, message: string, ids: string[], undo: (plan: object) => object}} change
     *   `ids`: the tasks, links and rows of siblings it touched; `undo` gives the plan without it; `message` says that it failed
     */
    const save = ({ handler, payload, message, ids, undo }) => {
        latest.current.say("");
        const entry = { message, undo, ids, source: latest.current.source, after: [...running].filter((e) => e.ids.some((id) => ids.includes(id))) };
        own(entry);
        const before = Promise.all(entry.after.map((e) => e.done));
        entry.done = before.then((saved) => saved.every(Boolean) && call(handler, payload)).then((saved) => {
            // a failed one leaves with the changes that wait for it
            if (saved) entry.running.delete(entry);
            else if (!entry.lost) entry.failed(entry);
            return saved;
        });
        started?.push(entry.done);
    };
    /** Makes changes as the reader would. @returns {Promise<boolean>} whether all their scripts ran without an error */
    const run = (changes) => {
        const mine = [];
        started = mine;
        changes();
        // a task's change is reported once the action is over (planEdits.js)
        return new Promise((over) => setTimeout(over, 0)).then(() => {
            started = null;
            return Promise.all(mine);
        }).then((saved) => saved.every(Boolean));
    };
    return {
        call, save, run,
        /** The saves still running, for the chart that takes this one's place and shows the rows of `source`. */
        handOver: (source) => [...running].map((entry) => Object.assign(entry, { source: same(entry.source, latest.current.source) ? source : null })),
        adopt: (entries) => entries.forEach(own)
    };
}
