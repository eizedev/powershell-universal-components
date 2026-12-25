import { useState } from "react";
import { hiddenByFilter, inView } from "./events.js";

/*
 * The status line over the calendar (EventCalendar.jsx): a failed -OnDelete (`deleteFailed`, the text
 * of useDelete.js), a failed -LoadEvents, or the search and type
 * filter hiding every event of the shown range, which would otherwise leave an empty grid. `sync`
 * counts again: after every render (EventCalendar.jsx: search, filter, period) and when new events
 * are drawn (handlers.js eventAllUpdated). It sets state only on a change.
 */
export function useStatus(calendar, needle, hidden, labels, deleteFailed) {
    const [loadFailed, setLoadFailed] = useState(false);
    const [count, setCount] = useState(0);
    const sync = () => {
        const n = hiddenByFilter(inView(calendar.current), needle, hidden);
        setCount((now) => (now === n ? now : n));
    };
    const view = loadFailed ? labels.loadFailed : count ? labels.noMatch.replace("{count}", String(count)) : "";
    // what the grid shows comes first, a failed delete does not hide it
    const message = [view, deleteFailed].filter(Boolean).join(" ");
    return { message, sync, setLoadFailed };
}
