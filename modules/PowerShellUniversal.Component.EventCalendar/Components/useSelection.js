import { useEffect, useState } from "react";
import { markSelected, SELECTED } from "./handlers.js";

/*
 * The selected event: its id and a copy of it for the panel; after a remount the id alone until the
 * calendar has the event again (handlers.js eventAllUpdated). Its chunks in the calendar carry a class
 * and aria-current.
 */
export function useSelection(calendar, host) {
    const [{ id, event }, setSelection] = useState({ id: null, event: null });
    const select = (event) => setSelection(event ? { id: event.id, event: { ...event } } : { id: null, event: null });
    // the chunks get their class again, and with it aria-current (handlers.js)
    useEffect(() => {
        const ec = calendar.current;
        if (!ec) return undefined;
        ec.setOption("eventClassNames", ({ event }) => (event.id === id ? [SELECTED] : []));
        const frame = requestAnimationFrame(() => host.current?.querySelectorAll(".udec-event").forEach(markSelected));
        return () => cancelAnimationFrame(frame);
    }, [id, calendar, host]);
    return {
        selected: event,
        selectedId: id,
        select,
        /** After a remount: the event the new calendar has under the id, else the id alone. */
        resume: (id, ec) => {
            const event = id ? ec.getEventById(id) : null;
            if (event) select(event);
            else setSelection({ id: id ?? null, event: null });
        }
    };
}
