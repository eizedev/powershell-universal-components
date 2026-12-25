import { useEffect, useState } from "react";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { fill } from "./labels.js";
import { createPlan } from "./plan.js";
import { createTaskBar } from "./TaskBar";
import { changesOf, formOf, linkChanges } from "./formValues.js";
import { taskPayload, toLinks, toTasks } from "./tasks.js";
import { revealBar } from "./timeline.js";
import { useRemount } from "./useRemount.js";

/*
 * Creates the plan (plan.js) once per mount and gives it this render's values. `svar` is what SVAR's
 * chart is created with, `api` its API once it is there; `resumed` the state a remount brought.
 */
export function usePlan({ props, roadmap, rows, reader, frame, scale, labels, host, questionId, mounted }) {
    const [api, setApi] = useState(null);
    const [resumed, setResumed] = useState(null);
    const { types, data } = rows;
    // `plan` is there once a handler runs
    const latest = useLatest({
        props, roadmap, rows: data, reader, frame, selectedId: reader.selected?.id ?? null,
        say: reader.setMessage,
        text: (key, values = {}) => fill(labels[key], values),
        commit: rows.commit,
        select: (task) => {
            reader.setSelected(task);
            if (task) reader.setNotice("");
        },
        changed: (taskOf) => reader.setSelected((now) => (now ? taskOf(now.id) : null)),
        removed: (ids) => {
            reader.setSelected((now) => (now && ids.has(now.id) ? null : now));
            reader.setNotice(labels.deleted);
        },
        reveal: (task) => plan.api() && revealBar(plan.api(), task, host.current),
        // the form: with `create` for a new task, else for one the reader edits
        edit: (task, create) => {
            if (create) {
                const parents = plan.read().tasks.filter((t) => t.type !== "milestone").map((t) => ({ id: t.id, text: t.text }));
                reader.setForm({ ...task, isNew: true, below: task.parent ?? "", parents, save: ({ title, start, end, kind, type, below }) => create({
                    ...task, title, start, end, kind, type,
                    // another parent than that of the task it was asked for: below it, as its child
                    ...(below === (task.parent ?? "") ? {} : below ? { parent: below, target: below, place: "child" } : { parent: null, target: null, place: null })
                }) });
                return;
            }
            const form = formOf(task, plan.read(), typeof props.onLinkChange === "function");
            reader.setForm({ ...form, save: (values) => {
                // the dependencies first: a task's edit is reported once the reader's action is over
                linkChanges(form, values).forEach(([action, data]) => plan.api().exec(action, data));
                const changes = changesOf(form, values, types);
                if (changes) plan.api().exec("update-task", { id: form.id, task: changes });
            } });
        },
        ask: (question) => reader.setQuestion({ ...question, id: questionId }),
        convert: (children) => toTasks(children, types, () => props.collapsed !== true),
        convertLinks: (children, tasks) => toLinks([], children, tasks)
    });
    const [plan] = useState(() => createPlan(latest));
    const [svar] = useState(() => ({
        init: (a) => {
            plan.init(a);
            setApi(a);
        },
        taskBar: createTaskBar(() => ({ ...barSizes(host.current), width: plan.api()?.getState()._scales?.width ?? Infinity }))
    }));

    useRemount(props.id, () => {
        const state = plan.api()?.getState();
        return {
            view: reader.view, query: reader.query, hidden: [...reader.hidden], selected: reader.selected?.id ?? null, message: reader.message,
            enlarged: frame.enlarged, collapsed: frame.collapsed, open: [...plan.open], sorting: plan.sorting(),
            rows: rows.keep(mounted, roadmap || !state ? data : plan.read()),
            scroll: state ? { left: state.scrollLeft, top: state.scrollTop } : null,
            zoom: state?.zoom ? { level: state.zoom.level, cellWidth: state.cellWidth } : null
        };
    }, (before) => {
        if (!before) {
            rows.load();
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
        if (before.zoom) scale.choose(before.zoom, before.view);
        setResumed(before);
    });

    useEffect(() => answerStateRequests(window.UniversalDashboard, props.id, () => {
        const { reader: now, frame: shown, selectedId } = latest.current;
        const state = plan.api()?.getState();
        return {
            view: now.view, scale: state?.zoom?.levels?.[state.zoom.level]?.name ?? null, selected: taskPayload(plan.task(selectedId)),
            search: now.query, hiddenTypes: [...now.hidden], enlarged: shown.enlarged, panelCollapsed: shown.collapsed
        };
    }), [props.id, latest, plan]);

    return {
        plan, api, svar, latest, resumed,
        /** Another view gets a chart of its own; the plan with the reader's edits comes back with its view. */
        switchView: (next) => {
            if (next === reader.view) return;
            if (!roadmap && plan.api()) rows.commit(plan.read());
            plan.detach();
            setApi(null);
            reader.setView(next);
        }
    };
}

/** The font of the bars' titles and the room around them, from the tokens. */
function barSizes(host) {
    if (!host) return { font: "13px sans-serif", sign: 0, room: 0, gap: 0 };
    const css = getComputedStyle(host);
    const pixels = (name) => parseFloat(css.getPropertyValue(name)) || 0;
    return { font: `${css.getPropertyValue("--udgt-font-size-small").trim()} ${css.fontFamily}`, sign: pixels("--udgt-icon-size") + pixels("--udgt-space-1"), room: 2 * pixels("--udgt-space-2"), gap: pixels("--udgt-title-gap") };
}
