import { useRef } from "react";
import { exportPlan } from "./exportPlan.js";
import { rangeOf } from "./scales.js";
import { taskPayload } from "./tasks.js";
import { scrollToDate } from "./timeline.js";

/** What moves the rows waits this long after a click, or the second click of a double-click would open the form of another task. */
const DOUBLE_CLICK_MS = 500;

/*
 * What a click, a key and the toolbar do. Keys while the focus is in the chart or its table: the arrows
 * up and down move the selection (SVAR), right and left open and close a branch, Enter does what a click
 * does, Delete and Backspace ask to delete what is selected, a task or a dependency, and Alt+Shift with an
 * arrow moves the task. SVAR's context menu has no keys of its own.
 */
export function useCommands({ props, markers, api, plan, scale, shown, matches, reader, frame, can, roadmap, root, host, locale, labels, types, say }) {
    const { selected } = reader;
    const down = useRef({ x: 0, y: 0 });
    const settling = useRef(0);
    /** The line below the rows goes, and the page scrolls to the panel; not while the reader presses again. */
    const settle = () => {
        const { message } = reader;
        clearTimeout(settling.current);
        settling.current = setTimeout(() => {
            say((now) => (now === message ? "" : now));
            if (!frame.collapsed) revealPanel(root.current, host.current);
        }, can.onChange ? DOUBLE_CLICK_MS : 0);
    };
    /** The panel shows what was clicked, and the messages go. One the reader collapsed stays so. */
    const showPanel = () => {
        reader.setNotice("");
        settle();
    };
    const openLink = (id) => {
        plan.deselect();
        reader.setSelected(null);
        reader.link.choose(id);
        showPanel();
    };
    const open = (id) => {
        const task = plan.task(id);
        if (!task) return;
        reader.setSelected(task);
        showPanel();
        props.onTaskClick?.(taskPayload(task));
    };
    /** SVAR's own keys delete the selected tasks even while a dependency is selected. */
    const remove = () => {
        if (reader.link.id) api.exec("delete-link", { id: reader.link.id });
        else if (can.onDelete) api.getState().selected.forEach((id) => api.exec("delete-task", { id }));
    };
    return {
        /** A task the panel names. */
        show: (id) => {
            plan.show(id);
            open(id);
        },
        chart: {
            // SVAR's menu cannot show its options as disabled
            onContextMenuCapture: (e) => {
                if (!reader.saving.phase) return;
                e.preventDefault();
                e.stopPropagation();
                reader.saving.refused();
            },
            onPointerDownCapture: (e) => {
                down.current = { x: e.clientX, y: e.clientY };
                clearTimeout(settling.current);
            },
            onClick: (e) => {
                // the second click of a double-click, which opens the form
                if (e.detail > 1) {
                    settle();
                    return;
                }
                const line = can.onLinkChange && e.target.closest?.("[data-link-id]");
                if (line) {
                    openLink(idOf(line, "data-link-id"));
                    return;
                }
                const id = idOf(e.target.closest?.("[data-id]"), "data-id");
                // a drag ends with a click too, which is none
                const dragged = Math.hypot(e.clientX - down.current.x, e.clientY - down.current.y) > 4;
                if (id && !dragged && !e.target.closest("[data-action], [data-link-id], .wx-link, .wx-delete-button")) open(id);
            },
            onKeyDownCapture: (e) => {
                if (!api || e.target.closest("input, textarea, select, button, [role=menu], [role=dialog]")) return;
                if (e.key === "Delete" || e.key === "Backspace") {
                    e.stopPropagation();
                    e.preventDefault();
                    remove();
                    return;
                }
                if (!selected) return;
                // SVAR knows these with Ctrl only
                if (e.metaKey && !e.ctrlKey && ["c", "x", "v"].includes(e.key)) {
                    e.preventDefault();
                    api.exec("hotkey", { key: `ctrl+${e.key}`, event: e.nativeEvent, eventSource: "chart" });
                    return;
                }
                const branch = selected.type === "summary" && { ArrowRight: true, ArrowLeft: false }[e.key];
                if (e.altKey && e.shiftKey && e.key.startsWith("Arrow") && can.onChange) {
                    // SVAR would move the selection too
                    e.stopPropagation();
                    rearrange(api, plan, selected.id, e.key);
                }
                else if (e.key === "Enter") open(selected.id);
                else if (typeof branch === "boolean" && e.key.startsWith("Arrow")) api.exec("open-task", { id: selected.id, mode: branch });
                else return;
                e.preventDefault();
            }
        },
        toolbar: {
            add: () => plan.add(),
            openAll: plan.openAll,
            // a narrow container shows the table or the chart, a wide one both
            showTable: (show) => api?.exec("set-display-mode", { mode: show ? (api.getState()._compactMode ? "grid" : "all") : "chart" }),
            zoom: (dir) => api?.exec("zoom-scale", { dir, offset: (api.getState()._chartWidth || 0) / 2 }),
            fit: () => {
                if (!api) return;
                scale.fit(rangeOf(plan.read().tasks), api.getState()._chartWidth || scale.size.width);
                requestAnimationFrame(() => api.exec("scroll-chart", { left: 0 }));
            },
            today: () => api && scrollToDate(api, new Date(), host.current)
        },
        onExport: (format) => {
            const now = roadmap || !plan.api() ? shown : plan.read();
            if (now.tasks.some((t) => t.lazy || t.notLoaded)) say(labels.exportPartly);
            exportPlan(format, matches ? now.tasks.filter((t) => matches.has(t.id)) : now.tasks, now.links, {
                fileName: props.exportFileName, locale, labels, view: reader.view, types, columns: props.columns, markers, holidays: props.holidays, plan: now.tasks, now: new Date()
            });
        }
    };
}

/** The id on one of SVAR's rows, bars and lines, which it writes with a colon before a text. */
const idOf = (element, name) => element?.getAttribute(name)?.replace(/^:/, "");

/** Alt+Shift and an arrow, as in Microsoft Project: moves a task among its siblings, or a level down or up. */
function rearrange(api, plan, id, key) {
    if (key === "ArrowRight" || key === "ArrowLeft") {
        api.exec("indent-task", { id, mode: key === "ArrowRight" });
        return;
    }
    const { tasks } = plan.read();
    const siblings = tasks.filter((t) => (t.parent || 0) === (plan.task(id).parent || 0));
    const other = siblings.findIndex((t) => t.id === id) + (key === "ArrowUp" ? -1 : 1);
    // in a sorted table it does not move, and a line says why, also for the first and the last task
    if (siblings[other] || plan.sorted()) api.exec("move-task", { id, mode: key === "ArrowUp" ? "up" : "down" });
}

/** Below the chart (a narrow container) the panel can be out of sight: a click scrolls it into view. */
function revealPanel(root, host) {
    const panel = root?.querySelector(".udgt-panel");
    if (!panel || !host || panel.getBoundingClientRect().top < host.getBoundingClientRect().bottom - 1) return;
    panel.scrollIntoView?.({ block: "nearest" });
}
