import { useEffect, useRef, useState } from "react";
import { useLatest } from "../../../shared/js/useLatest.js";
import { endpointFailed } from "./answer.js";
import { timeZoneOf } from "./dates.js";
import { eventPayload, overlaps } from "./events.js";

/*
 * Delete in the panel: the event leaves the calendar at once, then -OnDelete runs. When its script
 * fails, the event goes back to its place and the status line over the grid names it (EventCalendar.jsx),
 * until the reader selects or deletes an event or PowerShell sends new events. `sent` are the rows as
 * PowerShell sent them last: newer rows show what is stored, so they win over an event put back.
 */
export function useDelete({ props, sent, calendar, root, selected, setSelected, labels }) {
    // the id of the event the panel says "Deleted." about
    const [deleted, setDeleted] = useState(null);
    const [failures, setFailures] = useState([]);
    // the event selected again after a failure: a new object each time, for the effect below
    const [returned, setReturned] = useState(null);
    const pending = useRef(new Set());
    const latest = useLatest({ sent, reload: props.reload, deleted, selected });

    const undo = ({ event, after, sent: before, reload }) => {
        const ec = calendar.current;
        const now = latest.current;
        const back = ec.getEventById(event.id) ?? (now.sent === before ? putBack(ec, event, after) : null);
        // newer rows without the event: it is deleted
        if (!back) return;
        setFailures((list) => [...list, { title: event.title, sent: now.sent, reload: now.reload }]);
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
        const ids = ec.getEvents().map((e) => e.id);
        const after = ids.slice(ids.indexOf(selected.id) + 1);
        ec.removeEventById(selected.id);
        setSelected(null);
        setDeleted(selected.id);
        setFailures([]);
        const failed = endpointFailed(props.onDelete({ ...eventPayload(selected), timeZone: timeZoneOf(props.timeZone) }));
        watch({ event: selected, after, sent, reload: props.reload, failed });
    };
    // the reader is where they pressed Delete: the button that went away gets the focus again, and the
    // message comes into view where the panel is below the calendar
    useEffect(() => {
        const frame = returned && root.current;
        if (!frame) return;
        const { activeElement, body } = frame.ownerDocument;
        if (!activeElement || activeElement === body) frame.querySelector(".udec-button-danger")?.focus({ preventScroll: true });
        const status = frame.querySelector(".udec-status");
        const { top, bottom } = status.getBoundingClientRect();
        if (top < 0 || bottom > frame.ownerDocument.defaultView.innerHeight) status.scrollIntoView({ block: "center" });
    }, [returned, root]);

    return {
        onDelete,
        notice: deleted ? labels.deleted : null,
        failed: failures.filter((f) => f.sent === sent && f.reload === props.reload)
            .map((f) => labels.deleteFailed.replace("{title}", () => f.title)).join(" "),
        /** The reader selected or closed an event. */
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

/** Adds an event at its old place: EventCalendar adds at the end, so those that stood after it follow again. */
function putBack(ec, event, after) {
    const back = ec.addEvent(event);
    for (const id of after) {
        const next = ec.getEventById(id);
        if (!next) continue;
        ec.removeEventById(id);
        ec.addEvent(next);
    }
    return back;
}
