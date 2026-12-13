import React, { useEffect, useMemo, useRef, useState } from "react";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { labelsOf } from "./labels.js";
import { typeList, typeOf } from "./types.js";
import { currentRows, eventPayload, overlaps, passes, toCalendarEvents, toCalendarResources } from "./events.js";
import { calendarOptions } from "./options.js";
import { eventContent } from "./content.js";
import { createEventSource, createHandlers } from "./handlers.js";
import { EXPORT_FORMATS, exportEvents } from "./exportEvents.js";
import { useCalendar } from "./useCalendar.js";
import { useDetailContent } from "./useDetailContent.js";
import Toolbar from "./Toolbar";
import Panel from "./Panel";

/*
 * New-UDEventCalendar: EventCalendar (vkurko/calendar) with a toolbar (search, type filter, export)
 * and a detail panel. The props are those of New-UDEventCalendar, camelCased by PSU.
 */
export default function EventCalendar(props) {
    const host = useRef(null);
    const [query, setQuery] = useState("");
    const [hidden, setHidden] = useState(() => new Set());
    // the selected event's id and a copy of it for the panel; after a remount the id alone until the
    // calendar has the event again (handlers.js eventAllUpdated)
    const [selection, setSelection] = useState({ id: null, event: null });
    const selected = selection.event;
    const selectedId = selection.id;
    const setSelected = (event) => setSelection(event ? { id: event.id, event: { ...event } } : { id: null, event: null });
    const [notice, setNotice] = useState(null);
    const range = useRef({ view: null, start: null, end: null });
    // the rows of the mount, and those Set-UDEventCalendarData sent before a remount (events.js currentRows)
    const [mounted] = useState(() => ({ events: props.events, resources: props.resources }));
    const [handedRows, setHandedRows] = useState(null);
    const rows = currentRows(handedRows, props);

    const labels = useMemo(() => labelsOf(props.labels), [props.labels]);
    const types = useMemo(() => typeList(props.types, rows.events), [props.types, rows.events]);
    const events = useMemo(() => toCalendarEvents(rows.events, types), [rows.events, types]);
    const resources = useMemo(() => toCalendarResources(rows.resources), [rows.resources]);
    const resourceTitles = useMemo(() => new Map(resources.flatMap((r) => [r, ...(r.children || [])]).map((r) => [r.id, r.title])), [resources]);
    const needle = query.trim().toLowerCase();

    const calendar = useRef(null);
    const latest = useLatest({ props, types, needle, query, hidden, selectedId, calendar, select: setSelected, range: (view, start, end) => { range.current = { view, start, end }; } });
    const callbacks = useMemo(() => ({
        ...createHandlers(latest),
        eventContent,
        eventFilter: ({ event }) => passes(event, latest.current.needle, latest.current.hidden),
        ...(props.loadEvents ? { eventSources: [createEventSource(latest, (rows) => toCalendarEvents(rows, latest.current.types))] } : { events })
        // created once: they read the latest props through `latest`
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }), []);
    const options = { ...calendarOptions(props, labels, resources), ...callbacks };
    const resume = (state, ec) => {
        const from = state.rows && state.rows.from;
        if (from && from.events === mounted.events && from.resources === mounted.resources) setHandedRows(state.rows);
        setQuery(state.query ?? "");
        setHidden(new Set(state.hidden ?? []));
        const event = state.selectedId ? ec.getEventById(state.selectedId) : null;
        setSelection(event ? { id: event.id, event: { ...event } } : { id: state.selectedId ?? null, event: null });
    };
    const attach = (ec) => {
        calendar.current = ec;
        // on its element for the browser tests, as the ECharts module does
        if (host.current) host.current.calendar = ec;
    };
    const changedRows = rows.events !== mounted.events || rows.resources !== mounted.resources;
    const readState = () => ({ query, hidden: [...hidden], selectedId, rows: changedRows ? { from: mounted, events: rows.events, resources: rows.resources } : null });
    useCalendar(props.id, host, attach, options, readState, resume);

    // new rows from Set-UDEventCalendarData; with -LoadEvents, its -Reload asks the endpoint again
    useEffect(() => { if (!props.loadEvents) calendar.current?.setOption("events", events); }, [events, props.loadEvents, calendar]);
    useEffect(() => { if (props.reload) calendar.current?.refetchEvents(); }, [props.reload, calendar]);
    // a new filter function makes EventCalendar filter again
    useEffect(() => { calendar.current?.setOption("eventFilter", ({ event }) => passes(event, needle, hidden)); }, [needle, hidden, calendar]);

    const detail = useDetailContent(props.detailContent, selected ? eventPayload(selected) : null);
    useEffect(() => answerStateRequests(window.UniversalDashboard, props.id, () => ({
        view: range.current.view,
        start: range.current.start,
        end: range.current.end,
        selected: eventPayload(latest.current.selectedId ? latest.current.calendar.current?.getEventById(latest.current.selectedId) ?? null : null),
        search: latest.current.query,
        hiddenTypes: [...latest.current.hidden]
    })), [props.id, latest]);

    const visible = () => {
        const ec = calendar.current;
        if (!ec) return [];
        const view = ec.getView();
        return ec.getEvents().filter((e) => passes(e, needle, hidden) && overlaps(e, view.activeStart, view.activeEnd));
    };
    const onExport = (format) => exportEvents(format, visible(), {
        fileName: props.exportFileName,
        locale: props.locale,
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

    return (
        <div id={props.id} className={["ud-eventcalendar", "udec", props.className].filter(Boolean).join(" ")} style={props.style || undefined}>
            <Toolbar labels={labels} search={props.search === true} query={query} onQuery={setQuery} types={props.typeFilter === true ? types : []} hidden={hidden} onToggle={toggle} formats={formats} onExport={onExport} />
            <div className="udec-body">
                <div className="udec-calendar" style={props.height ? { height: props.height } : undefined} ref={host} />
                {props.panel !== false && (
                    <Panel event={selected} type={selected ? typeOf(types, selected.extendedProps?.type) : null} notice={notice} labels={labels} locale={props.locale}
                        actions={Array.isArray(props.actions) ? props.actions.filter((a) => a && a.name) : []} canDelete={typeof props.onDelete === "function"}
                        detail={detail} render={props.render} onAction={onAction} onDelete={onDelete} onClose={() => { setSelected(null); setNotice(null); }} />
                )}
            </div>
        </div>
    );
}
