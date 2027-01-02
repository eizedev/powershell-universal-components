/*
 * Runs the searches of one window. Each source answers on its own, and no source waits for another:
 *   - one search per source at a time; the newest text follows when it ended
 *   - a browser opens about six connections to a server, so at most LANES searches are on their way, and at most
 *     SLOW_LANES of slow sources, which leaves some for the fast ones
 *   - the server answers "busy" while all its places are taken; the search tries again after a pause that grows
 *   - after the timeout the source says so. Its search may go on, on the server. Waiting for a place may take PATIENCE times
 *     as long
 */
export const LANES = 5;
export const SLOW_LANES = 3;
export const SLOW_MS = 1000;
const FIRST_PAUSE = 250;
const LONGEST_PAUSE = 1500;
/** A server that stays busy is asked less often. */
const OFTEN = 8;
const RARE_PAUSE = 4000;
export const PATIENCE = 6;

/** The pause before a search the server had no place for asks again. The random part keeps many windows apart. */
export const pauseAfter = (attempt, random = Math.random()) => Math.round(Math.min(attempt > OFTEN ? RARE_PAUSE : LONGEST_PAUSE, FIRST_PAUSE * 2 ** attempt) * (0.75 + random / 2));

const fresh = () => ({ wanted: null, answered: null, answer: { items: [] }, state: "idle", attempt: 0, since: null, notBefore: 0, running: null, slow: false });

/**
 * @param {{ ask: (source: string, text: string) => Promise<object>, onChange: (states: Record<string, object>) => void, timeoutMs: number }} options
 *   ask: resolves with { state: "done" | "busy" | "failed", items, totalCount, href }
 *   onChange: gets, by source, { state: "idle" | "searching" | "done" | "failed", wanted: string | null, answer: object }
 */
export function createSearches({ ask, onChange, timeoutMs }) {
    const sources = new Map();
    const timers = new Set();
    let stopped = false;
    const later = (run, ms) => {
        const timer = setTimeout(() => { timers.delete(timer); run(); }, ms);
        timers.add(timer);
        return timer;
    };
    const forget = (timer) => { clearTimeout(timer); timers.delete(timer); };

    function tell() {
        onChange(Object.fromEntries([...sources].map(([name, source]) => {
            const state = source.wanted === null ? "idle" : source.wanted !== source.answered ? "searching" : source.failed ? "failed" : "done";
            return [name, { state, wanted: source.wanted, answer: source.answer }];
        })));
    }

    function finish(source, running, result) {
        if (stopped || source.running !== running) return; // too late: the reader has been told
        running.timers.forEach(forget);
        source.running = null;
        source.slow = performance.now() - running.started > SLOW_MS;
        if (result.state === "busy" && performance.now() - source.since < PATIENCE * timeoutMs) {
            source.attempt += 1;
            const pause = pauseAfter(source.attempt);
            source.notBefore = performance.now() + pause;
            later(pump, pause);
        } else {
            source.attempt = 0;
            source.since = null;
            source.answered = running.text;
            source.answer = result.state === "done" ? result : { items: [] };
            source.failed = result.state !== "done";
        }
        pump();
        tell();
    }

    function start(name, source) {
        const running = { text: source.wanted, started: performance.now(), timers: [] };
        source.running = running;
        source.since ??= running.started;
        running.timers.push(later(() => { source.slow = true; pump(); }, SLOW_MS));
        running.timers.push(later(() => finish(source, running, { state: "late" }), timeoutMs));
        ask(name, running.text).then((result) => finish(source, running, result), () => finish(source, running, { state: "failed" }));
    }

    function pump() {
        if (stopped) return;
        const all = [...sources.entries()];
        const waiting = all.filter(([, one]) => one.wanted !== null && one.wanted !== one.answered && !one.running && one.notBefore <= performance.now() + 1);
        // fast ones first; sort keeps the order of the app among equals
        for (const [name, one] of waiting.sort(([, a], [, b]) => a.slow - b.slow)) {
            const running = all.filter(([, other]) => other.running);
            if (running.length >= LANES) return;
            if (one.slow && running.filter(([, other]) => other.slow).length >= SLOW_LANES) return;
            start(name, one);
        }
    }

    return {
        /** What each source is asked for now. Sources that are not named rest. */
        want(wanted) {
            for (const name of Object.keys(wanted)) if (!sources.has(name)) sources.set(name, fresh());
            for (const [name, source] of sources) {
                const text = Object.hasOwn(wanted, name) ? wanted[name] : null;
                // the same text after a pause asks again: what a source knows changes
                if (text === null) source.answered = null;
                // while the text before is still on its way, the wait for the new one begins now
                if (text !== source.wanted) source.since = source.running ? performance.now() : null;
                source.wanted = text;
            }
            pump();
            tell();
        },
        retry(name) {
            const source = sources.get(name);
            if (!source) return;
            source.answered = null;
            source.notBefore = 0;
            pump();
            tell();
        },
        stop() {
            stopped = true;
            timers.forEach(clearTimeout);
            timers.clear();
        }
    };
}
