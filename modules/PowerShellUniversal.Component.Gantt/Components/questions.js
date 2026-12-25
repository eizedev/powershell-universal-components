/*
 * The questions to -LoadTasks and -LoadChildren, one line of them per key (the whole plan, or a branch).
 *
 * - One question of a key is open at a time; any number asked meanwhile become one, which goes out after it.
 * - A question goes out when no change is being saved. An answer from before a change may hide it: it is not
 *   shown, and one more question follows after the last save.
 * - A question without an answer for LOST milliseconds (a broken connection) no longer holds up the next one.
 *   Its answer still counts while no newer one was shown.
 */
const LOST = 10000;

/**
 * @param {{idle: () => Promise<void>, begun: () => number, clock?: {now: () => number, after: (run: () => void, ms: number) => unknown, stop: (timer: unknown) => void}}} context
 *   `idle` ends when no change is being saved, `begun` counts the saves
 */
export function createQuestions({ idle, begun, clock = { now: () => Date.now(), after: (run, ms) => setTimeout(run, ms), stop: (timer) => clearTimeout(timer) } }) {
    const lines = new Map();
    let stopped = false;

    const ended = (line, question, outcome) => {
        if (stopped) return;
        if (line.open === question) line.open = null;
        if (question.number > line.shown) {
            // a question that failed after this one went out is over too
            const last = !line.open && !line.waiting;
            if (begun() !== question.saves) line.waiting ||= question.number === line.number;
            else if (outcome.failed) {
                if (last) line.loader.fail();
            }
            else {
                line.shown = question.number;
                line.loader.show(outcome.answer, last);
            }
        }
        next(line);
    };
    const send = (line) => {
        line.waiting = false;
        const call = line.loader.ask();
        // nobody needs it any more
        if (!call) return;
        const question = { number: ++line.number, saves: begun(), since: clock.now() };
        line.open = question;
        call.then((answer) => ended(line, question, { answer }), () => ended(line, question, { failed: true }));
    };
    const next = (line) => {
        clock.stop(line.timer);
        if (!line.waiting) return;
        if (line.open) {
            line.timer = clock.after(() => {
                line.open = null;
                next(line);
            }, Math.max(0, line.open.since + LOST - clock.now()));
            return;
        }
        idle().then(() => { if (!stopped && line.waiting && !line.open) send(line); });
    };
    return {
        /**
         * @param {string} key
         * @param {{ask: () => Promise<unknown> | null, show: (answer: unknown, last: boolean) => void, fail: () => void}} loader
         *   `last`: no other question of the key is open or waits; `fail` only runs for the last one
         */
        ask: (key, loader) => {
            const line = lines.get(key) ?? { number: 0, shown: 0, open: null, waiting: false };
            lines.set(key, line);
            Object.assign(line, { loader, waiting: true });
            next(line);
        },
        /** The keys with a question that is open or waits. */
        pending: () => [...lines].filter(([, line]) => line.open || line.waiting).map(([key]) => key),
        /** For a chart PSU takes away: the next one asks. */
        stop: () => {
            stopped = true;
            lines.forEach((line) => clock.stop(line.timer));
        }
    };
}
