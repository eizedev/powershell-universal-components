import { useMemo, useState } from "react";
import { typeList } from "../../../shared/js/typeList.js";
import { planAfter } from "./given.js";

/** The links of the loaded rows while the app sent no others since. */
const linksOf = (loaded, links) => (loaded && loaded.sent.links === links ? loaded.links : links);

/** What PowerShell sent last: the rows of New-UDGantt or Set-UDGanttData, or what -LoadTasks answered since. */
function useIncoming(props, loaded) {
    return useMemo(() => ({
        // rows that Set-UDGanttData sends replace the loaded ones
        rows: loaded && loaded.sent.tasks === props.tasks ? loaded.rows : props.tasks,
        links: linksOf(loaded, props.links)
    }), [loaded, props.tasks, props.links]);
}

/*
 * The plan as React knows it: { tasks, links, given } (given.js). `data` is what SVAR was given last; SVAR
 * then holds the plan and the reader's edits. `current` is what became of it (`note`, from plan.js after
 * every change), and what PowerShell sends next goes on from there. `commit` gives SVAR a plan of the module's
 * own: an edit taken back, or the plan after another view. Rows that come while a change is saved (`busy`)
 * wait for its end: they are the plan then, whether the script failed or not.
 */
export function useRows(props, busy) {
    const [loaded, setLoaded] = useState(null);
    const incoming = useIncoming(props, loaded);
    const [held, setHeld] = useState(null);
    const source = busy && held ? held.sent : incoming;
    // a page that renders again sends the same types and colours as new lists
    const given = JSON.stringify([props.types, props.colorMap]);
    const types = useMemo(() => {
        const [declared, colorMap] = JSON.parse(given);
        return typeList(declared, source.rows, colorMap);
    }, [given, source.rows]);
    let now = held;
    if (!now || (!busy && ["rows", "links"].some((key) => now.sent[key] !== incoming[key])) || now.sent.types !== types) {
        const sent = { ...source, types };
        const plan = planAfter(sent, now && { sent: now.sent, plan: now.current }, () => props.collapsed !== true);
        now = { sent, data: plan, current: plan };
        setHeld(now);
    }
    const { sent, data, current } = now;
    return {
        types, taskRows: sent.rows, data, current,
        /** What the props are, for the rows -LoadTasks answers: they count until the app sends others. */
        sent: { tasks: props.tasks, links: props.links },
        // an answer can come before the render that has what a remount kept
        loaded: (rows, asked) => setLoaded((before) => ({ rows, links: linksOf(before, asked.links), sent: asked })),
        note: (plan) => setHeld((h) => (h.data === data ? { ...h, current: plan } : h)),
        commit: (plan) => setHeld((h) => ({ ...h, data: plan, current: plan })),
        /** What a remount keeps: PSU passes the props of the command again, so the plan holds while they are the same. */
        keep: (mounted, plan) => ({ held: { sent, data: plan, current: plan }, loaded: { ...incoming, sent: { tasks: mounted.tasks, links: mounted.links } } }),
        resume: (kept) => {
            setLoaded(kept.loaded);
            setHeld(kept.held);
        }
    };
}
