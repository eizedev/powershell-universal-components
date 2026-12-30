import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { fill } from "./labels.js";
import { createPlan } from "./plan.js";
import { createTaskBar } from "./TaskBar";
import { formOf, newForm } from "./formValues.js";
import { taskPayload, toTasks, visibleIds } from "./tasks.js";
import { saveForm } from "./saveForm.js";
import { revealBar } from "./timeline.js";
import { useKept, useRemount } from "./useRemount.js";

// how long a new task may take to arrive after its script ended, in ms
const LATE = 2000;

/*
 * Creates the plan (plan.js) once per mount and gives it this render's values. `svar` is what SVAR's
 * chart is created with, `api` its API once it is there; `resumed` the state a remount brought.
 */
export function usePlan({ props, roadmap, rows, reader, frame, scale, labels, locale, host, mounted }) {
    const [api, setApi] = useState(null);
    const [resumed, setResumed] = useState(null);
    // what the reader typed into the form so far
    const draftRef = useRef(null);
    // of -LoadTasks: loading, loadFailed or nothing
    const [loadState, setLoadState] = useState("");
    const [markers, keepMarkers] = useKept(props.markers);
    const { types, data } = rows;
    // `plan` is there once a handler runs
    const latest = useLatest({
        props, roadmap, types, labels, locale, reader, frame, selectedId: reader.selected?.id ?? null,
        say: reader.setMessage,
        text: (key, values = {}) => fill(labels[key], values),
        began: (since) => {
            reader.setMessage("");
            reader.saving.began(since);
        },
        refused: reader.saving.refused,
        /** The save is over; `before`: the plan to go back to. Drawn at once: the reader's next change starts from it. */
        ended: ({ before, message, unknown, saved, created, deleted }) => {
            flushSync(() => {
                if (before) rows.commit(before);
                reader.saving.ended(saved);
                if (message) reader.setMessage(message);
                // in the panel, or below the rows where that is collapsed or left out
                if (deleted) (frame.collapsed || props.panel === false ? reader.setMessage : reader.setNotice)(labels.deleted);
            });
            // shows what the script stored, where that can be asked
            if (unknown) plan.load.loadTasks();
            if (created !== undefined) setTimeout(() => {
                // the script stored it and sent no tasks back
                if (plan.awaiting()) latest.current.say(latest.current.text("createdLater", { title: created }));
            }, LATE);
        },
        select: (task) => {
            reader.setSelected(task);
            if (task) reader.setNotice("");
            if (task) reader.link.clear();
        },
        /** The plan is another one now, whatever changed it; the roadmap has only a part of it and no edits. */
        known: (now) => { if (!roadmap) rows.note(now); },
        /** Gives SVAR the plan anew; the roadmap has only a part of it. */
        again: (now) => flushSync(() => rows.commit(roadmap ? { ...data } : now)),
        /** Before tasks with far dates come in. */
        makeRoom: (tasks) => { if (!roadmap) scale.makeRoom(tasks, () => rows.commit(plan.settled())); },
        changed: (taskOf) => reader.setSelected((now) => (now ? taskOf(now.id) : null)),
        removed: (ids) => reader.setSelected((now) => (now && ids.has(now.id) ? null : now)),
        reveal: (task) => plan.api() && revealBar(plan.api(), task, host.current),
        // the task form, for a task of the plan and for a new one
        edit: (task) => reader.setForm(formOf(task, plan.read(), typeof props.onLinkChange === "function")),
        askNew: (wish) => reader.setForm(newForm(wish, plan.read())),
        /** A new task is there: selected, and in sight or named as hidden. */
        created: (task) => {
            const ids = visibleIds(plan.read().tasks, reader.needle, reader.hidden, types);
            if (ids && !ids.has(task.id)) reader.setMessage(fill(labels.createdHidden, { title: task.text }));
            else {
                reader.setMessage("");
                if (plan.api()) revealBar(plan.api(), task, host.current);
            }
        },
        ask: reader.setQuestion,
        convert: (children) => toTasks(children, types, () => props.collapsed !== true),
        given: data.given, sent: rows.sent, loaded: rows.loaded, loading: setLoadState
    });
    const [plan] = useState(() => createPlan(latest));
    const [svar] = useState(() => ({
        init: (a) => {
            plan.init(a);
            setApi(a);
        },
        taskBar: createTaskBar(() => ({ ...barSizes(host.current), width: plan.api()?.getState()._scales?.width ?? Infinity, links: plan.api()?.getState().links ?? [] }), () => latest.current)
    }));

    const reload = useReload(props.reload, plan);
    useRemount(props.id, () => {
        const state = plan.api()?.getState();
        return {
            view: reader.view, query: reader.query, hidden: [...reader.hidden], selected: reader.selected?.id ?? null, message: reader.message,
            enlarged: frame.enlarged, collapsed: frame.collapsed, open: [...plan.open], sorting: plan.sorting(),
            markers, rows: rows.keep(mounted, roadmap || !state ? data : plan.settled()), save: plan.handOver(), questions: plan.load.handOver(), reload: reload.last(), awaiting: plan.awaiting(),
            form: reader.form && { ...reader.form, draft: draftRef.current }, question: reader.question,
            scroll: state ? { left: state.scrollLeft, top: state.scrollTop } : null,
            zoom: state?.zoom ? { level: state.zoom.level, cellWidth: state.cellWidth } : null
        };
    }, (before) => {
        if (!before) {
            plan.load.loadTasks();
            return;
        }
        reader.setView(before.view);
        reader.setQuery(before.query);
        reader.setHidden(new Set(before.hidden));
        reader.setMessage(before.message);
        frame.setEnlarged(before.enlarged);
        frame.setCollapsed(before.collapsed);
        before.open.forEach(([id, mode]) => plan.open.set(id, mode));
        rows.resume(before.rows);
        keepMarkers(before.markers);
        plan.adopt(before.save);
        plan.awaiting(before.awaiting);
        reader.setForm(before.form);
        reader.setQuestion(before.question);
        if (before.zoom) scale.choose(before.zoom, before.view);
        setResumed(before);
        plan.load.adopt(before.questions, true);
        reload.resume(before.reload);
    });
    useEffect(() => {
        if (api && resumed) plan.load.adopt(resumed.questions, false);
    }, [api, resumed, plan]);

    useEffect(() => answerStateRequests(window.UniversalDashboard, props.id, () => {
        const { reader: now, frame: shown, selectedId } = latest.current;
        const state = plan.api()?.getState();
        return {
            view: now.view, scale: state?.zoom?.levels?.[state.zoom.level]?.name ?? null, selected: taskPayload(plan.task(selectedId)),
            search: now.query, hiddenTypes: [...now.hidden], enlarged: shown.enlarged, panelCollapsed: shown.collapsed
        };
    }), [props.id, latest, plan]);

    return {
        plan, api, svar, latest, resumed, draftRef, loadState, markers,
        save: (form, values) => saveForm(plan, form, values, latest.current),
        /** Another view gets a chart of its own; the plan with the reader's edits comes back with its view. */
        switchView: (next) => {
            if (next === reader.view) return;
            if (!roadmap && plan.api()) rows.commit(plan.settled());
            plan.detach();
            setApi(null);
            reader.setView(next);
        }
    };
}

/** Asks -LoadTasks again when Set-UDGanttData -Reload sends a new value. */
function useReload(value, plan) {
    const asked = useRef(value);
    useEffect(() => {
        if (value === asked.current) return;
        asked.current = value;
        plan.load.loadTasks();
    }, [value, plan]);
    return {
        last: () => asked.current,
        /** One that came together with a remount. */
        resume: (before) => { if (value && value !== before) plan.load.loadTasks(); }
    };
}

/** The font of the bars' titles and the room around them, from the tokens. */
function barSizes(host) {
    if (!host) return { font: "13px sans-serif", strong: "13px sans-serif", sign: 0, room: 0, gap: 0 };
    const css = getComputedStyle(host);
    const pixels = (name) => parseFloat(css.getPropertyValue(name)) || 0;
    const font = `${css.getPropertyValue("--udgt-font-size-bar").trim()} ${css.fontFamily}`;
    return { font, strong: `${css.getPropertyValue("--udgt-weight-strong").trim()} ${font}`, sign: pixels("--udgt-icon-size") + pixels("--udgt-space-1"), room: pixels("--udgt-space-2") + pixels("--udgt-space-1") + 2 * pixels("--udgt-line-width"), gap: pixels("--udgt-title-gap") };
}
