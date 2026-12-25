import { useEffect, useMemo, useRef, useState } from "react";
import { answerRows, isError, notRun, parseAnswer } from "../../../shared/js/answer.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { typeList } from "../../../shared/js/typeList.js";
import { linksSince, linksWith, toLinks, toTasks } from "./tasks.js";

// milliseconds after which a question to -LoadTasks counts as lost once there is another one
const LOST = 10000;

const same = (a, b) => a.rows === b.rows && a.links === b.links;

/** What PowerShell sent last: the rows of New-UDGantt or Set-UDGanttData, or what -LoadTasks answered since. */
function useIncoming(props, loaded) {
    return useMemo(() => ({
        // rows that Set-UDGanttData sends replace the loaded ones
        rows: loaded && loaded.sent.tasks === props.tasks ? loaded.rows : props.tasks,
        links: loaded?.links && loaded.sent.links === props.links ? loaded.links : props.links
    }), [loaded, props.tasks, props.links]);
}

/*
 * The plan's rows as SVAR's tasks and links. SVAR then holds the plan and the reader's edits; `commit`
 * gives it a plan of the module's own (an edit taken back, the plan after PSU's remount or another view),
 * which holds until PowerShell sends new rows. Rows that come while a change is saved (`busy`) wait for its
 * end: they are the plan then, whether the script failed or not. `data` is what SVAR was given, `current` what
 * SVAR has made of it since (`note`, from plan.js after every change): everything that reads the plan reads
 * `current`, and links that come without tasks, or tasks without links, go on from it.
 */
export function useRows(props, busy) {
    const [loaded, setLoaded] = useState(null);
    const [state, setState] = useState("");
    const [own, setOwn] = useState(null);
    // counts what asks for -LoadTasks
    const [asked, setAsked] = useState(0);
    const incoming = useIncoming(props, loaded);
    const [source, setSource] = useState(incoming);
    const [noted, setNoted] = useState(null);
    const types = useMemo(() => typeList(props.types, source.rows), [props.types, source]);
    const rows = useMemo(() => {
        const tasks = toTasks(source.rows, types, () => props.collapsed !== true);
        return { tasks, links: toLinks(source.changed ?? source.links, source.rows, tasks) };
    }, [source, props.collapsed, types]);
    const data = own && same(own.source, source) ? own : rows;
    const current = noted?.of === data ? noted : data;
    if (!busy && !same(source, incoming)) {
        setSource(source.links === incoming.links ? { ...incoming, changed: linksSince(source.changed ?? source.links, current) } : incoming);
        if (source.rows === incoming.rows) setOwn({ tasks: current.tasks, links: linksWith(incoming.links, current), source: incoming });
    }
    const now = useLatest({ sent: { tasks: props.tasks, links: props.links } });
    // counts the saves
    const saves = useRef(0);
    useEffect(() => { if (busy) saves.current += 1; }, [busy]);

    const load = () => setAsked((n) => n + 1);
    const answered = useRef(0);
    // one question at a time, and none during a save: the next one waits for the answer, or takes the place of
    // one without an answer for so long (a broken connection)
    const open = useRef(null);
    const [free, setFree] = useState(0);
    useEffect(() => {
        if (busy || asked === answered.current || typeof props.loadTasks !== "function") return undefined;
        const next = () => {
            open.current = null;
            setFree((n) => n + 1);
        };
        if (open.current) {
            const timer = setTimeout(next, Math.max(0, open.current.since + LOST - Date.now()));
            return () => clearTimeout(timer);
        }
        answered.current = asked;
        setState("loading");
        const { sent } = now.current;
        const question = { since: Date.now() };
        open.current = question;
        const before = saves.current;
        const end = (failed, answer) => {
            if (open.current !== question) return;
            next();
            // a save began since: perhaps read before that change was stored, so once more after it
            if (saves.current !== before) {
                load();
                return;
            }
            setState(failed ? "loadFailed" : "");
            if (!failed) setLoaded({ rows: answerRows(answer), sent });
        };
        props.loadTasks({}).then((answer) => {
            const parsed = parseAnswer(answer);
            end(isError(parsed) || notRun(parsed), answer);
        }, () => end(true));
        return undefined;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [asked, busy, free]);
    // Set-UDGanttData -Reload sends a new value each time
    const reload = useRef(props.reload);
    useEffect(() => {
        if (props.reload === reload.current) return;
        reload.current = props.reload;
        load();
    }, [props.reload]);
    return {
        types, taskRows: source.rows, data, current, links: source.changed ?? source.links, load,
        note: ({ tasks, links }) => setNoted({ tasks, links, of: data }),
        /** loading, loadFailed or nothing */
        state,
        commit: ({ tasks, links }) => setOwn({ tasks, links, source }),
        /** What a remount keeps: PSU passes the props of the command again, so the plan holds while they are the same. */
        keep: (mounted, plan) => ({ plan, source, incoming, sent: { tasks: mounted.tasks, links: mounted.links }, loading: state === "loading" }),
        resume: (kept) => {
            // the answer to the chart before went nowhere
            if (kept.loading) load();
            setLoaded({ ...kept.incoming, sent: kept.sent });
            setSource(kept.source);
            setOwn({ tasks: kept.plan.tasks, links: kept.plan.links, source: kept.source });
        }
    };
}
