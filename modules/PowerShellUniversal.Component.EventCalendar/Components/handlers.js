import { eventPayload, inView, passes, wallClock } from "./events.js";
import { eventContent, eventTip } from "./content.js";
import { scrollTimeline } from "./timelineScroll.js";
import { clockIn, openTime } from "./navigation.js";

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
    const zone = () => latest.current.props.timeZone || "local";
    const changed = (kind, info) => {
        const data = { kind, ...eventPayload(info.event), timeZone: zone(), oldStart: wallClock(info.oldEvent && info.oldEvent.start), oldEnd: wallClock(info.oldEvent && info.oldEvent.end) };
        if (info.newResource) {
            data.resourceId = String(info.newResource.id);
            data.oldResourceId = info.oldResource ? String(info.oldResource.id) : null;
        }
        call("onChange", data);
        if (info.event.id === latest.current.selectedId) latest.current.select(info.event);
    };
    return {
        eventClick: ({ event }) => {
            latest.current.select(event);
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
            // the new range opens where something happens: now with the events it already has (a view
            // switch draws no new events, so eventAllUpdated does not come), again once new ones are drawn
            newRange = true;
            if (!latest.current.props.scrollTime) requestAnimationFrame(() => openWhereSomethingHappens(latest));
        }
    };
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
        eventContent,
        // the event the panel shows: a class EventCalendar keeps on every chunk of it (EventCalendar.jsx
        // sets a new function when the selection changes, so EventCalendar asks again)
        eventClassNames: ({ event }) => (event.id === latest.current.selectedId ? [SELECTED] : []),
        eventDidMount: (info) => {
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
        const time = openTime(view, inView(ec), clockIn(latest.current.props.timeZone, new Date()));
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
            const range = { start: wallClock(info.start), end: wallClock(info.end), timeZone: latest.current.props.timeZone || "local" };
            const failed = (yes) => latest.current.loadFailed?.(yes);
            // a script that fails answers with PSU's error record (its message goes to the app's log):
            // the range stays empty and the calendar says so
            return load(range).then((answer) => {
                failed(isError(parseAnswer(answer)));
                return convert(answerRows(answer));
            }, () => {
                failed(true);
                return [];
            });
        }
    };
}

/**
 * The rows an endpoint returned. PSU sends a script block's output as one array, so the one array
 * ConvertTo-UDEventCalendarData returns arrives inside another: nested arrays are joined into one list.
 */
export function answerRows(answer) {
    const parsed = parseAnswer(answer);
    return Array.isArray(parsed) ? parsed.flat() : [];
}

/** Whether an endpoint's answer is PSU's record of a script that failed ({ type: "error", errorRecords }). */
export function isError(parsed) {
    const first = Array.isArray(parsed) ? parsed[0] : parsed;
    return Boolean(first && typeof first === "object" && first.type === "error" && "errorRecords" in first);
}

/** What an endpoint returned: PSU hands it over as JSON text, an object or nothing. */
export function parseAnswer(answer) {
    if (typeof answer !== "string") return answer ?? null;
    try {
        return JSON.parse(answer);
    } catch {
        return null;
    }
}
