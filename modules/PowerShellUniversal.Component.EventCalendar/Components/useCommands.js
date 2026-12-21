import { useState } from "react";
import { endpointFailed } from "./answer.js";
import { inView, passes, eventPayload } from "./events.js";
import { typeOf } from "./types.js";
import { EXPORT_FORMATS, exportEvents } from "./exportEvents.js";
import { localeOf } from "./options.js";
import { timeZoneOf } from "./dates.js";

/*
 * What the toolbar and the panel do: export the visible events, the -Actions and Delete of the
 * selected event, a type toggle. Each reports to PowerShell through the endpoints in the props.
 * `latest` holds the values of the newest render (EventCalendar.jsx useCallbackContext), for what
 * happens after an endpoint has answered.
 */
export function useCommands({ latest, props, calendar, needle, hidden, setHidden, selected, setSelected, setNotice, labels, types, resourceTitles }) {
    // a failed Delete, said while the event it was shown with stays selected
    const [deleteFailed, setDeleteFailed] = useState(null);
    const visible = () => inView(calendar.current).filter((e) => passes(e, needle, hidden));
    const onExport = (format) => exportEvents(format, visible(), {
        fileName: props.exportFileName,
        locale: localeOf(props.locale),
        timeZone: timeZoneOf(props.timeZone),
        resourceTitle: (id) => resourceTitles.get(id) ?? id,
        typeLabel: (name) => typeOf(types, name)?.label ?? name ?? ""
    });
    const onAction = (action) => props.onAction?.({ action, event: eventPayload(selected), timeZone: timeZoneOf(props.timeZone) });
    const onDelete = () => {
        const payload = eventPayload(selected);
        calendar.current?.removeEventById(selected.id);
        setSelected(null);
        setNotice(labels.deleted);
        setDeleteFailed(null);
        endpointFailed(props.onDelete?.({ ...payload, timeZone: timeZoneOf(props.timeZone) })).then((failed) => {
            if (failed) undoDelete(selected);
        });
    };
    // the script failed: the event comes back and is selected again, unless the reader opened another
    // one or PowerShell sent new events meanwhile, which show what is stored
    const undoDelete = (event) => {
        const ec = calendar.current;
        const now = latest.current;
        if (!ec) return;
        const sent = now.props.events !== props.events || now.props.reload !== props.reload;
        const back = ec.getEventById(event.id) ?? (sent ? null : ec.addEvent(event));
        if (!now.selectedId && back) setSelected(back);
        setNotice(null);
        setDeleteFailed({ at: now.selectedId ?? back?.id ?? null, text: labels.deleteFailed.replace("{title}", () => event.title) });
    };
    const toggle = (name) => setHidden((h) => {
        const next = new Set(h);
        const key = name.toLowerCase();
        if (!next.delete(key)) next.add(key);
        return next;
    });
    const formats = (Array.isArray(props.export) ? props.export : []).map((f) => String(f).toLowerCase()).filter((f) => EXPORT_FORMATS.includes(f));
    return { onExport, onAction, onDelete, deleteFailed: deleteFailed?.at === (selected?.id ?? null) ? deleteFailed.text : null, clearDeleteFailed: () => setDeleteFailed(null), toggle, formats };
}
