import { eventPayload, inView, passes, wallClock } from "./events.js";
import { eventContent, eventTip } from "./content.js";
import { scrollTimeline } from "./timelineScroll.js";
import { isSpacer, syncSpacers } from "./spacers.js";
import { fitSubtitles } from "./subtitles.js";
import { clockIn, openTime } from "./navigation.js";
import { isFailure, parseAnswer, rowsOf } from "../../../shared/js/endpointAnswer.js";
import { timeZoneOf } from "./dates.js";
import { localeOf } from "./options.js";

/*
 * EventCalendar's callbacks, created once per mount. They read the latest props and state through
 * `latest` (a ref) and report to PowerShell through the endpoints PSU put into the props
 * (-OnEventClick, -OnChange, -OnCreate). Payloads are small and carry wall-clock times of the
 * calendar's time zone (events.js wallClock) with the zone's name.
 */
export function createHandlers(latest) {
    // set by datesSet, used once the events of the new range are drawn
    let newRange = false;
    const call = (name, data) => {
        const handler = latest.current.props[name];
        if (typeof handler === "function") handler(data);
    };
    const zone = () => timeZoneOf(latest.current.props.timeZone);
    const changed = (kind, info) => {
        // the event held on a touch screen is outlined as selected: the panel follows it, so that Delete
        // means the same event
        const touched = Boolean(info.jsEvent?.pointerType) && info.jsEvent.pointerType !== "mouse";
        // a hold leaves the message of a failed delete to the click that follows the release: without its
        // line the grid would move under the finger, and that click would open another event
        if (touched || info.event.id === latest.current.selectedId) latest.current.select(info.event);
        // EventCalendar also reports an event that was held or dropped where it was
        if (samePlace(info.event, info.oldEvent)) return;
        const data = { kind, ...eventPayload(info.event), timeZone: zone(), oldStart: wallClock(info.oldEvent && info.oldEvent.start), oldEnd: wallClock(info.oldEvent && info.oldEvent.end) };
        if (info.newResource) {
            data.resourceId = String(info.newResource.id);
            data.oldResourceId = info.oldResource ? String(info.oldResource.id) : null;
        }
        call("onChange", data);
    };
    return {
        eventClick: ({ event }) => {
            latest.current.select(event);
            latest.current.forgetDelete?.();
            // a collapsed panel opens with the event (the divider keeps its place, EventCalendar.jsx)
            if (latest.current.frame.collapsed) latest.current.frame.setCollapsed(false);
            latest.current.reveal?.();
            call("onEventClick", { ...eventPayload(event), timeZone: zone() });
        },
        eventDrop: (info) => changed("move", info),
        eventResize: (info) => changed("resize", info),
        select: (info) => {
            call("onCreate", { start: wallClock(info.start), end: wallClock(info.end), allDay: info.allDay === true, resourceId: info.resource ? String(info.resource.id) : null, timeZone: zone() });
            latest.current.calendar.current?.unselect();
        },
        // after new rows (Set-UDEventCalendarData, -LoadEvents): the panel shows the selected event as
        // it is now, or the selection of a remount finds its event; an event that is gone is deselected
        eventAllUpdated: () => {
            const id = latest.current.selectedId;
            if (id) latest.current.select(latest.current.calendar.current?.getEventById(id) ?? null);
            latest.current.syncStatus?.();
            makeRoom();
            // -ScrollTime keeps its job: where the app set one, EventCalendar scrolls there
            if (newRange && !latest.current.props.scrollTime) {
                newRange = false;
                openWhereSomethingHappens(latest);
            }
        },
        datesSet: (info) => {
            latest.current.range(info.view.type, wallClock(info.start), wallClock(info.end));
            // the toolbar's title and Today follow a range the calendar chose itself (useNavigation.js)
            latest.current.syncNav?.();
            open();
        },
        // a view switch over the same dates sets no new range, and draws no new events
        viewDidMount: () => open()
    };
    // a short event covers no other one (spacers.js), and a subtitle shows whole or not at all
    // (subtitles.js); new events, another range or view need it anew
    function makeRoom() {
        const { calendar, host } = latest.current;
        if (!calendar.current || !host.current) return;
        syncSpacers(calendar.current, host.current, inView(calendar.current));
        fitSubtitles(host.current);
    }
    // a new range or view opens where something happens: now with the events it already has, again
    // once new ones are drawn (eventAllUpdated)
    function open() {
        newRange = true;
        requestAnimationFrame(makeRoom);
        if (!latest.current.props.scrollTime) requestAnimationFrame(() => openWhereSomethingHappens(latest));
    }
}

/** Whether a drag or resize left the event's times, all-day state and resources as they were. */
function samePlace(event, oldEvent) {
    const place = (e) => {
        const { start, end, allDay, resourceIds } = eventPayload(e);
        return JSON.stringify([start, end, allDay, [...resourceIds].sort()]);
    };
    return Boolean(oldEvent) && place(event) === place(oldEvent);
}

export const SELECTED = "udec-selected";

/** aria-current on an event element that carries the selected class, off on the others. */
export function markSelected(el) {
    if (el.classList.contains(SELECTED)) el.setAttribute("aria-current", "true");
    else el.removeAttribute("aria-current");
}

/**
 * All callbacks the calendar is created with: the handlers, the content of an event, its tooltip, the
 * filter, and the rows or the -LoadEvents source.
 * @param {{ current: object }} latest
 * @param {{ loadEvents: boolean, events: object[], convert: (rows: object[]) => object[] }} source
 */
export function createCallbacks(latest, { loadEvents, events, convert }) {
    return {
        ...createHandlers(latest),
        eventContent: (info) => isSpacer(info.event) ? "" : eventContent(info, localeOf(latest.current.props.locale)),
        // the event the panel shows: a class EventCalendar keeps on every chunk of it (useSelection.js
        // sets a new function when the selection changes, so EventCalendar asks again)
        eventClassNames: ({ event }) => (event.id === latest.current.selectedId ? [SELECTED] : []),
        eventDidMount: (info) => {
            if (isSpacer(info.event)) return;
            info.el.title = eventTip(info);
            markSelected(info.el);
        },
        eventFilter: ({ event }) => passes(event, latest.current.needle, latest.current.hidden),
        ...(loadEvents ? { eventSources: [createEventSource(latest, convert)] } : { events })
    };
}

/**
 * A new range opens where something happens: the timeline scrolls sideways to the current time or the
 * first event (timelineScroll.js); a week or day of hours gets the matching scrollTime (navigation.js
 * openTime), EventCalendar's own way to open at a time of day.
 */
function openWhereSomethingHappens(latest) {
    const ec = latest.current.calendar.current;
    if (!ec) return;
    const view = ec.getView();
    if (view.type.startsWith("timeGrid")) {
        const time = openTime(view, inView(ec), clockIn(timeZoneOf(latest.current.props.timeZone), new Date()));
        if (time && time !== ec.getOption("scrollTime")) ec.setOption("scrollTime", time);
        return;
    }
    requestAnimationFrame(() => scrollTimeline(latest.current.host.current));
}

/**
 * The events of -LoadEvents: EventCalendar asks for the visible range on every navigation, the
 * endpoint answers with ConvertTo-UDEventCalendarData's rows (PSU sends them as JSON text).
 */
export function createEventSource(latest, convert) {
    return {
        events: (info) => {
            const load = latest.current.props.loadEvents;
            if (typeof load !== "function") return [];
            const range = { start: wallClock(info.start), end: wallClock(info.end), timeZone: timeZoneOf(latest.current.props.timeZone) };
            const failed = (yes) => latest.current.loadFailed?.(yes);
            // a script that fails answers with PSU's error record (its message goes to the app's log):
            // the range stays empty and the calendar says so
            return load(range).then((answer) => {
                const parsed = parseAnswer(answer);
                failed(isFailure(parsed));
                return convert(rowsOf(parsed));
            }, () => {
                failed(true);
                return [];
            });
        }
    };
}
