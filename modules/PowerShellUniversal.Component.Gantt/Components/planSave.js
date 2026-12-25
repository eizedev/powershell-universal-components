import { isError, notRun, parseAnswer } from "../../../shared/js/answer.js";

const same = (a, b) => Boolean(a && b) && a.tasks === b.tasks && a.links === b.links;

/*
 * How the reader's changes reach the app's handlers (plan.js). The chart shows a change at once; when its
 * script fails, the chart takes it back and says so. PSU can mount the chart again while a script runs
 * (useRemount.js): the saves still running go over to the new chart, which takes a failed one back.
 */
export function saving({ latest, api, read }) {
    const running = new Set();
    let started = null;

    /** Calls a handler. @returns {Promise<boolean>} whether its script ran without an error */
    const call = (handler, payload) => Promise.resolve(latest.current.props[handler](payload)).then((answer) => {
        const parsed = parseAnswer(answer);
        return !isError(parsed) && !notRun(parsed);
    }, () => false);

    const failed = ({ message, undo, source }) => {
        const { roadmap, rows, commit, say } = latest.current;
        say(message);
        // rows the script sent before it failed show what is stored: they stay
        if (!same(source, latest.current.source)) return;
        // the roadmap shows a part of the plan only, and a new chart is not there at once
        commit(undo(roadmap || !api() ? rows : read()));
    };
    const own = (save) => {
        Object.assign(save, { failed, running });
        running.add(save);
    };
    /** Calls a handler for a change the chart shows already; when it fails, `undo` gives the plan without it. */
    const save = (handler, payload, message, undo) => {
        latest.current.say("");
        const entry = { message, undo, source: latest.current.source };
        own(entry);
        entry.done = call(handler, payload).then((saved) => {
            entry.running.delete(entry);
            if (!saved) entry.failed(entry);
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
