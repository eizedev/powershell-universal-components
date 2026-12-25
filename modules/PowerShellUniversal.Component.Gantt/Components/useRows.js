import { useEffect, useMemo, useRef, useState } from "react";
import { answerRows, isError, notRun, parseAnswer } from "../../../shared/js/answer.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { typeList } from "../../../shared/js/typeList.js";
import { toLinks, toTasks } from "./tasks.js";

/*
 * The plan's rows: those of New-UDGantt or Set-UDGanttData, or what -LoadTasks answered, as SVAR's tasks
 * and links. SVAR then holds the plan and the reader's edits; `commit` gives it a plan of the module's
 * own (an edit taken back, the plan after PSU's remount or another view), which holds until PowerShell
 * sends new rows.
 */
export function useRows(props) {
    const [loaded, setLoaded] = useState(null);
    const [state, setState] = useState("");
    const [own, setOwn] = useState(null);
    // rows that Set-UDGanttData sends replace the loaded ones
    const taskRows = loaded && loaded.sent === props.tasks ? loaded.rows : props.tasks;
    const types = useMemo(() => typeList(props.types, taskRows), [props.types, taskRows]);
    const rows = useMemo(() => {
        const tasks = toTasks(taskRows, types, () => props.collapsed !== true);
        return { tasks, links: toLinks(props.links, taskRows, tasks) };
    }, [taskRows, props.links, props.collapsed, types]);
    const data = own && own.from === props.tasks && own.fromLinks === props.links ? own : rows;
    const sent = useLatest(props.tasks);
    const load = () => {
        if (typeof props.loadTasks !== "function") return;
        setState("loading");
        props.loadTasks({}).then((answer) => {
            const parsed = parseAnswer(answer);
            const failed = isError(parsed) || notRun(parsed);
            setState(failed ? "loadFailed" : "");
            if (failed) return;
            setOwn(null);
            setLoaded({ rows: answerRows(answer), sent: sent.current });
        }, () => setState("loadFailed"));
    };
    // Set-UDGanttData -Reload sends a new value each time
    const asked = useRef(props.reload);
    useEffect(() => {
        if (props.reload === asked.current) return;
        asked.current = props.reload;
        load();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.reload]);
    return {
        types, taskRows, data, load,
        /** What PowerShell sent last: another object with every new set of rows or links. */
        source: { tasks: loaded && loaded.sent === props.tasks ? loaded : props.tasks, links: props.links },
        /** loading, loadFailed or nothing */
        state,
        commit: ({ tasks, links }) => setOwn({ tasks, links, from: props.tasks, fromLinks: props.links }),
        /** What a remount keeps: PSU passes the props of the command again, so the plan holds while they are the same. */
        keep: (mounted, plan) => ({ ...plan, loading: state === "loading", from: mounted.tasks, fromLinks: mounted.links, loaded: taskRows === mounted.tasks ? null : { rows: taskRows, sent: mounted.tasks } }),
        resume: ({ loaded: rowsBefore, loading, ...plan }) => {
            // the answer to the chart before went nowhere
            if (loading) load();
            setLoaded(rowsBefore);
            setOwn(plan);
        }
    };
}
