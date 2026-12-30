import { blockText, normalizeBlocks } from "../../../shared/js/blockData.js";
import { typeOf, typeStyle } from "../../../shared/js/typeList.js";
import { pad } from "./dates.js";
import { isSpacer } from "./spacers.js";

/*
 * Events and resources between PowerShell and EventCalendar. Rows come from
 * ConvertTo-UDEventCalendarData (camelCased by PSU): id, title, start, end, allDay, resourceIds, type,
 * subtitle, details. Dates are ISO 8601 text: with an offset they are moments EventCalendar shows in
 * its time zone, without one they are wall-clock times (EventCalendar's "floating" dates).
 */

const str = (v) => (v === null || v === undefined ? "" : String(v));
// EventCalendar reads a date from its digits and fails on anything else (a number, "14.12.2026")
const isoDate = (v) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v);

/**
 * The rows the calendar shows: those of New-UDEventCalendar, or the rows Set-UDEventCalendarData sent
 * before PSU's remount (shared/js/handOver.js). The remount passes the props of the command again, so
 * the handed-over rows win while the props are still the ones they replaced.
 * @param {{from: {events: unknown, resources: unknown}, events: unknown, resources: unknown} | null} handed
 * @param {{events: unknown, resources: unknown}} props
 */
export function currentRows(handed, props) {
    return handed && handed.from.events === props.events && handed.from.resources === props.resources
        ? { events: handed.events, resources: handed.resources }
        : { events: props.events, resources: props.resources };
}

/**
 * One EventCalendar event from a row; null without id or an ISO start. An end that is not ISO is left out.
 * @param {object} row
 * @param {Array<{name: string, slot: number, color?: string}>} types
 */
export function toCalendarEvent(row, types) {
    if (!row || row.id === undefined || row.id === null || !isoDate(row.start)) return null;
    const type = typeOf(types, row.type);
    const details = normalizeBlocks(row.details);
    const event = {
        id: String(row.id),
        title: str(row.title),
        start: row.start,
        allDay: row.allDay === true,
        classNames: ["udec-event", `udec-type-${type ? type.slot : 0}`],
        extendedProps: { type: type ? type.name : str(row.type), subtitle: str(row.subtitle), details, search: "" }
    };
    const own = typeStyle("udec", type);
    if (own) event.styles = Object.entries(own).map(([name, value]) => `${name}: ${value}`);
    if (isoDate(row.end)) event.end = row.end;
    const resources = Array.isArray(row.resourceIds) ? row.resourceIds : row.resourceIds !== undefined && row.resourceIds !== null ? [row.resourceIds] : [];
    if (resources.length) event.resourceIds = resources.map(String);
    event.extendedProps.search = [event.title, event.extendedProps.subtitle, type ? type.label : "", blockText(details)].join(" ").toLowerCase();
    return event;
}

/**
 * The events of the rows; rows without id or start are left out. Each gets a layout group of its own, which
 * it can share with a spacer (spacers.js); not its id, which two rows may share.
 */
export function toCalendarEvents(rows, types) {
    return (Array.isArray(rows) ? rows : []).map((r) => toCalendarEvent(r, types)).filter(Boolean)
        .map((event, i) => ({ ...event, layoutGroup: String(i) }));
}

/**
 * Resources from rows { id, title, group }: rows with the same group become the children of one
 * parent row named after it, in the order the groups first appear.
 */
export function toCalendarResources(rows) {
    const out = [];
    const groups = new Map();
    for (const r of Array.isArray(rows) ? rows : []) {
        if (!r || r.id === undefined || r.id === null) continue;
        const resource = { id: String(r.id), title: str(r.title) || String(r.id) };
        const group = str(r.group);
        if (!group) {
            out.push(resource);
            continue;
        }
        if (!groups.has(group)) {
            const parent = { id: `udec-group:${group}`, title: group, children: [] };
            groups.set(group, parent);
            out.push(parent);
        }
        groups.get(group).children.push(resource);
    }
    return out;
}

/**
 * Whether an event passes the search and the type filter.
 * @param {{extendedProps: {type: string, search: string}}} event
 * @param {string} query lower case, trimmed
 * @param {Set<string>} hidden the type names switched off, lower case
 */
export function passes(event, query, hidden) {
    const x = event.extendedProps || {};
    if (hidden.size && hidden.has(str(x.type).toLowerCase())) return false;
    return !query || str(x.search).includes(query);
}

/**
 * A date of EventCalendar as wall-clock text in the calendar's time zone, YYYY-MM-DDTHH:mm:ss.
 * EventCalendar hands callbacks Dates whose local fields are that wall-clock time; toISOString would
 * shift them by the browser's offset.
 * @param {Date | null | undefined} d
 */
export function wallClock(d) {
    if (!(d instanceof Date) || isNaN(d.getTime())) return null;
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** What $EventData carries about an event: no details, they came from PowerShell. */
export function eventPayload(event) {
    if (!event) return null;
    return {
        id: event.id,
        title: event.title,
        start: wallClock(event.start),
        end: wallClock(event.end),
        allDay: event.allDay === true,
        resourceIds: (event.resourceIds || []).map(String),
        type: (event.extendedProps && event.extendedProps.type) || ""
    };
}

/** The rows' events in the shown range (EventCalendar's view: activeStart to activeEnd). */
export function inView(ec) {
    if (!ec) return [];
    const view = ec.getView();
    return ec.getEvents().filter((e) => !isSpacer(e) && overlaps(e, view.activeStart, view.activeEnd));
}

/**
 * How many events of the shown range the search and the type filter hide while they hide all of them;
 * 0 when one is shown or the range has none (an empty week is no filter's doing).
 */
export function hiddenByFilter(events, query, hidden) {
    return events.some((e) => passes(e, query, hidden)) ? 0 : events.length;
}

/** Whether an event overlaps the range [start, end). */
export function overlaps(event, start, end) {
    const s = event.start;
    const e = event.end || event.start;
    return s < end && (e > start || (+e === +s && s >= start));
}
