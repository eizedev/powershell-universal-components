import { overlaps, passes, eventPayload } from "./events.js";
import { typeOf } from "./types.js";
import { EXPORT_FORMATS, exportEvents } from "./exportEvents.js";
import { localeOf } from "./options.js";

/*
 * What the toolbar and the panel do: export the visible events, the -Actions and Delete of the
 * selected event, a type toggle. Each reports to PowerShell through the endpoints in the props.
 */
export function useCommands({ props, calendar, needle, hidden, setHidden, selected, setSelected, setNotice, labels, types, resourceTitles }) {
    const visible = () => {
        const ec = calendar.current;
        if (!ec) return [];
        const view = ec.getView();
        return ec.getEvents().filter((e) => passes(e, needle, hidden) && overlaps(e, view.activeStart, view.activeEnd));
    };
    const onExport = (format) => exportEvents(format, visible(), {
        fileName: props.exportFileName,
        locale: localeOf(props.locale),
        timeZone: props.timeZone,
        resourceTitle: (id) => resourceTitles.get(id) ?? id,
        typeLabel: (name) => typeOf(types, name)?.label ?? name ?? ""
    });
    const onAction = (action) => props.onAction?.({ action, event: eventPayload(selected), timeZone: props.timeZone || "local" });
    const onDelete = () => {
        const payload = eventPayload(selected);
        calendar.current?.removeEventById(selected.id);
        setSelected(null);
        setNotice(labels.deleted);
        props.onDelete?.({ ...payload, timeZone: props.timeZone || "local" });
    };
    const toggle = (name) => setHidden((h) => {
        const next = new Set(h);
        const key = name.toLowerCase();
        if (!next.delete(key)) next.add(key);
        return next;
    });
    const formats = (Array.isArray(props.export) ? props.export : []).map((f) => String(f).toLowerCase()).filter((f) => EXPORT_FORMATS.includes(f));
    return { onExport, onAction, onDelete, toggle, formats };
}
