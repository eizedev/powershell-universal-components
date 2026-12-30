import { useEffect, useRef, useState } from "react";
import { useLatest } from "../../../shared/js/useLatest.js";
import { callEndpoint, isFailure } from "../../../shared/js/endpointAnswer.js";
import { timeZoneOf } from "./dates.js";
import { eventPayload, overlaps } from "./events.js";
import { isSpacer } from "./spacers.js";

/*
 * Delete in the panel: the event leaves the calendar at once, then -OnDelete runs. When its script
 * fails, the event goes back to its place and the status line over the grid names it (EventCalendar.jsx),
 * until the reader clicks or deletes an event or PowerShell sends new events or a reload. `rows` are
 * the rows PowerShell sent last: newer ones show what is stored, so they win over an event put back.
 */
export function useDelete({ props, rows, calendar, root, selected, setSelected, labels }) {
    // the id of the event the panel says "Deleted." about
    const [deleted, setDeleted] = useState(null);
    const [failures, setFailures] = useState([]);
    // the event selected again after a failure: a new object each time, for the effect below
    const [returned, setReturned] = useState(null);
    const pending = useRef(new Set());
    const latest = useLatest({ rows, reload: props.reload, deleted, selected });

    const undo = ({ event, order, rows: before, reload }) => {
        const ec = calendar.current;
        const now = latest.current;
        const back = ec.getEventById(event.id) ?? (now.rows === before ? putBack(ec, event, order) : null);
        // newer rows without the event: it is deleted
        if (!back) return;
        setFailures((list) => [...list, { title: event.title, rows: now.rows, reload: now.reload }]);
        // a -Reload from the script may have been answered before it failed: ask for what is stored now
        if (now.reload !== reload) ec.refetchEvents();
        if (now.deleted !== event.id || now.selected) return;
        setDeleted(null);
        const view = ec.getView();
        if (!overlaps(back, view.activeStart, view.activeEnd)) return;
        setSelected(back);
        setReturned({ id: event.id });
    };
    const watch = (entry) => {
        pending.current.add(entry);
        entry.failed.then((failed) => {
            // after PSU's remount the new component watches the entry (resume)
            if (!calendar.current) return;
            pending.current.delete(entry);
            if (failed) undo(entry);
        });
    };
    const onDelete = () => {
        const ec = calendar.current;
        if (!ec) return;
        // while an earlier delete is pending the calendar misses its event: the order from before it holds
        const earlier = [...pending.current].find((entry) => entry.rows === rows && entry.order.includes(selected.id));
        const order = earlier?.order ?? ec.getEvents().filter((e) => !isSpacer(e)).map((e) => e.id);
        ec.removeEventById(selected.id);
        setSelected(null);
        setDeleted(selected.id);
        setFailures([]);
        const failed = callEndpoint(props.onDelete, { ...eventPayload(selected), timeZone: timeZoneOf(props.timeZone) }).then(isFailure);
        watch({ event: selected, order, rows, reload: props.reload, failed });
    };
    // the reader is where they pressed Delete, and the button took the focus with it: the event's title
    // gets it, not the button, where a key pressed to scroll would delete again. The message comes into
    // view where the panel is below the calendar
    useEffect(() => {
        const frame = returned && root.current;
        if (!frame) return;
        const { activeElement, body } = frame.ownerDocument;
        if (!activeElement || activeElement === body) frame.querySelector(".udec-panel-title")?.focus({ preventScroll: true });
        const status = frame.querySelector(".udec-status");
        const { top, bottom } = status.getBoundingClientRect();
        if (top < 0 || bottom > frame.ownerDocument.defaultView.innerHeight) status.scrollIntoView({ block: "center" });
    }, [returned, root]);

    return {
        onDelete,
        notice: deleted ? labels.deleted : null,
        failed: failures.filter((f) => f.rows === rows && f.reload === props.reload)
            .map((f) => labels.deleteFailed.replace("{title}", () => f.title)).join(" "),
        /** The reader clicked or closed an event. */
        forget: () => {
            setDeleted(null);
            setFailures([]);
        },
        /** "Deleted." goes when the event is there again, such as when the script sent the stored events. */
        sync: () => {
            if (deleted && calendar.current?.getEventById(deleted)) setDeleted(null);
        },
        readState: () => ({ pending: [...pending.current], failures }),
        resume: (state) => {
            setFailures(state?.failures ?? []);
            state?.pending.forEach(watch);
        }
    };
}

/**
 * Adds an event at its place in `order`: EventCalendar adds at the end, so those that stand after it follow
 * again. The spacers only go: they stand at the end, and handlers.js makeRoom adds those needed now.
 */
function putBack(ec, event, order) {
    const after = new Set(order.slice(order.indexOf(event.id) + 1));
    const moved = ec.getEvents().filter((e) => after.has(e.id) || isSpacer(e));
    // the last first: each removal moves what follows it in the calendar's list
    for (const next of [...moved].reverse()) ec.removeEventById(next.id);
    const back = ec.addEvent(event);
    for (const next of moved) if (!isSpacer(next)) ec.addEvent(next);
    return back;
}
