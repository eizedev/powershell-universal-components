import React, { useEffect, useMemo, useRef, useState } from "react";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { labelsOf } from "./labels.js";
import { typeList, typeOf } from "./types.js";
import { currentRows, eventPayload, passes, toCalendarEvents, toCalendarResources } from "./events.js";
import { calendarOptions, viewList } from "./options.js";
import { timeZoneOf } from "./dates.js";
import { createCallbacks, markSelected, SELECTED } from "./handlers.js";
import { useCalendar } from "./useCalendar.js";
import { useDetailContent } from "./useDetailContent.js";
import { useFrame } from "./useFrame.js";
import { useCommands } from "./useCommands.js";
import { DataBar, ViewBar } from "./Toolbar";
import { useNavigation } from "./useNavigation.js";
import { useStatus } from "./useStatus.js";
import Panel from "./Panel";
import Divider from "./Divider";
import { clampSplit } from "./split.js";

/*
 * New-UDEventCalendar: EventCalendar (vkurko/calendar) with a toolbar (search, type filter, export)
 * and a detail panel. The props are those of New-UDEventCalendar, camelCased by PSU.
 */
export default function EventCalendar(props) {
    const host = useRef(null);
    const root = useRef(null);
    const frame = useFrame(root);
    const [query, setQuery] = useState("");
    const [hidden, setHidden] = useState(() => new Set());
    // the selected event's id and a copy of it for the panel; after a remount the id alone until the
    // calendar has the event again (handlers.js eventAllUpdated)
    const [selection, setSelection] = useState({ id: null, event: null });
    const selected = selection.event;
    const selectedId = selection.id;
    const setSelected = (event) => setSelection(event ? { id: event.id, event: { ...event } } : { id: null, event: null });
    const [notice, setNotice] = useState(null);
    // the calendar's share of the width once the reader moved the divider (Divider.jsx); null: the
    // panel keeps its width token. Kept while the panel is collapsed, so expanding restores it.
    const [split, setSplit] = useState(null);
    const range = useRef({ view: null, start: null, end: null });
    // the rows of the mount, and those Set-UDEventCalendarData sent before a remount (events.js currentRows)
    const [mounted] = useState(() => ({ events: props.events, resources: props.resources }));
    const [handedRows, setHandedRows] = useState(null);
    const rows = currentRows(handedRows, props);

    const labels = useMemo(() => labelsOf(props.labels), [props.labels]);
    const types = useMemo(() => typeList(props.types, rows.events), [props.types, rows.events]);
    const events = useMemo(() => toCalendarEvents(rows.events, types), [rows.events, types]);
    const resources = useMemo(() => toCalendarResources(rows.resources), [rows.resources]);
    const views = useMemo(() => viewList(props.views, resources.length > 0), [props.views, resources.length]);
    const resourceTitles = useMemo(() => new Map(resources.flatMap((r) => [r, ...(r.children || [])]).map((r) => [r.id, r.title])), [resources]);
    const needle = query.trim().toLowerCase();

    const calendar = useRef(null);
    // status and syncNav are read late: their hooks come after the callbacks that call them
    const latest = useCallbackContext({
        props, host, root, types, needle, query, hidden, selectedId, calendar, frame, setSelected,
        range: (view, start, end) => { range.current = { view, start, end }; },
        syncNav: () => syncNav(),
        status: () => status
    });
    const { nav, sync: syncNav, go } = useNavigation(calendar, timeZoneOf(props.timeZone));
    const status = useStatus(calendar, needle, hidden, labels);
    // created once: they read the latest props through `latest`
    const callbacks = useMemo(() => createCallbacks(latest, {
        loadEvents: Boolean(props.loadEvents),
        events,
        convert: (rows) => toCalendarEvents(rows, latest.current.types)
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
        frame.setEnlarged(state.enlarged === true);
        frame.setCollapsed(state.collapsed === true);
        setSplit(typeof state.split === "number" ? state.split : null);
    };
    const attach = (ec) => {
        calendar.current = ec;
        // on its element for the browser tests, as the ECharts module does
        if (host.current) host.current.calendar = ec;
    };
    const changedRows = rows.events !== mounted.events || rows.resources !== mounted.resources;
    const readState = () => ({
        query, hidden: [...hidden], selectedId, enlarged: frame.enlarged, collapsed: frame.collapsed, split,
        rows: changedRows ? { from: mounted, events: rows.events, resources: rows.resources } : null
    });
    useCalendar(props.id, host, attach, options, readState, resume);
    // new options (-View, -Date, -Locale) may change the shown period, and a search or filter what it
    // shows; both set state only on a change
    useEffect(() => {
        syncNav();
        status.sync();
    });

    // new rows from Set-UDEventCalendarData; with -LoadEvents, its -Reload asks the endpoint again
    useEffect(() => { if (!props.loadEvents) calendar.current?.setOption("events", events); }, [events, props.loadEvents, calendar]);
    useEffect(() => { if (props.reload) calendar.current?.refetchEvents(); }, [props.reload, calendar]);
    // the selected event's chunks get their class again, and with it aria-current (handlers.js)
    useEffect(() => {
        const ec = calendar.current;
        if (!ec) return undefined;
        ec.setOption("eventClassNames", ({ event }) => (event.id === selectedId ? [SELECTED] : []));
        const frame = requestAnimationFrame(() => host.current?.querySelectorAll(".udec-event").forEach(markSelected));
        return () => cancelAnimationFrame(frame);
    }, [selectedId, calendar]);
    // a new filter function makes EventCalendar filter again
    useEffect(() => { calendar.current?.setOption("eventFilter", ({ event }) => passes(event, needle, hidden)); }, [needle, hidden, calendar]);

    const detail = useDetailContent(props.detailContent, selected ? eventPayload(selected) : null);
    useEffect(() => answerStateRequests(window.UniversalDashboard, props.id, () => ({
        view: range.current.view,
        start: range.current.start,
        end: range.current.end,
        selected: eventPayload(latest.current.selectedId ? latest.current.calendar.current?.getEventById(latest.current.selectedId) ?? null : null),
        search: latest.current.query,
        hiddenTypes: [...latest.current.hidden],
        enlarged: latest.current.frame.enlarged,
        panelCollapsed: latest.current.frame.collapsed,
        panelShare: panelShare(root.current, host.current)
    })), [props.id, latest]);

    const divider = props.panel !== false && !frame.collapsed;
    const { onExport, onAction, onDelete, deleteFailed, clearDeleteFailed, toggle, formats } = useCommands({
        latest, props, calendar, needle, hidden, setHidden, selected, setSelected, setNotice, labels, types, resourceTitles
    });
    const measure = () => {
        const share = panelShare(root.current, host.current);
        return share === null ? null : clampSplit(100 - share);
    };
    const splitStyle = divider && split !== null ? { "--udec-split": `${split}%` } : undefined;

    return (
        <div id={props.id} ref={root} className={["ud-eventcalendar", "udec", props.className].filter(Boolean).join(" ")}
            style={props.style} data-enlarged={frame.enlarged ? "" : undefined}>
            <DataBar labels={labels} search={props.search === true} query={query} onQuery={setQuery}
                types={props.typeFilter === true ? types : []} hidden={hidden} onToggle={toggle}
                formats={formats} onExport={onExport} frame={frame} />
            <div className="udec-body" data-collapsed={frame.collapsed && props.panel !== false ? "" : undefined}
                data-panel={props.panel !== false ? undefined : "none"} data-split={splitStyle ? "" : undefined} style={splitStyle}>
                {/* -Height sets the height of the display row and the calendar; enlarged or on the full screen they fill the frame */}
                <div className="udec-main" style={props.height && !frame.enlarged && !frame.full ? { height: props.height } : undefined}>
                    <ViewBar labels={labels} nav={nav} views={views} go={go} />
                    {/* always in the page, so a screen reader announces a message when it appears */}
                    <p className="udec-status" role="status">{status.message}</p>
                    <div className="udec-calendar" ref={host} />
                </div>
                {divider && <Divider labels={labels} split={split} onSplit={setSplit} panelId={`${props.id}-panel`} measure={measure} />}
                {props.panel !== false && (
                    <Panel id={`${props.id}-panel`} collapsed={frame.collapsed} onCollapse={frame.setCollapsed} event={selected}
                        type={selected ? typeOf(types, selected.extendedProps?.type) : null} notice={notice} labels={labels} locale={props.locale}
                        actions={Array.isArray(props.actions) ? props.actions.filter((a) => a && a.name) : []} canDelete={typeof props.onDelete === "function"}
                        detail={detail} render={props.render} onAction={onAction} onDelete={onDelete} deleteFailed={deleteFailed} onClose={() => { setSelected(null); setNotice(null); clearDeleteFailed(); }} />
                )}
            </div>
        </div>
    );
}

/**
 * The panel's share of the width in percent while it stands beside the calendar, else null
 * (collapsed, below the calendar in a narrow container, or no panel).
 */
/**
 * What the calendar's callbacks (handlers.js) read through the returned ref on each call: this
 * render's values and the functions that change the component's state.
 */
function useCallbackContext({ root, setSelected, syncNav, status, ...values }) {
    return useLatest({
        ...values,
        select: setSelected,
        reveal: () => revealPanel(root.current, values.host.current),
        syncNav,
        loadFailed: (yes) => status().setLoadFailed(yes),
        syncStatus: () => status().sync()
    });
}

function panelShare(root, host) {
    const panel = root?.querySelector(".udec-body > .udec-panel:not(.udec-panel-collapsed)");
    const body = panel?.parentElement.getBoundingClientRect();
    if (!panel || !host || !body.width || panel.getBoundingClientRect().top >= host.getBoundingClientRect().bottom - 1) return null;
    return Math.round((panel.getBoundingClientRect().width / body.width) * 100);
}

/**
 * Below the calendar (a narrow container) the panel can be out of sight: a click on an event scrolls it
 * into view, so the reader sees what opened.
 */
function revealPanel(root, host) {
    const panel = root?.querySelector(".udec-panel");
    if (!panel || !host || panel.getBoundingClientRect().top < host.getBoundingClientRect().bottom - 1) return;
    requestAnimationFrame(() => panel.scrollIntoView?.({ block: "nearest" }));
}
