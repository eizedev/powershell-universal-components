import { VIEW_KINDS } from "./theme.js";

/*
 * An event's content in the grid: title, time and subtitle as DOM text nodes (EventCalendar's
 * { domNodes } content), never HTML, so a title from a REST source cannot carry markup. The title comes
 * first: where a chip is short, the time and the subtitle step aside (eventcalendar.css) and the title
 * stays. In the views of hours a chip of one line shows the start alone, so the time carries both texts.
 * The whole text is the event's tooltip (eventTip) and stays in its accessible name.
 */
function line(className, text) {
    const div = document.createElement("div");
    div.className = className;
    div.textContent = text;
    return div;
}

// an all-day event has no time; the timeline views still pass its midnight as timeText
const timeOf = (event, timeText) => (timeText && !event.allDay ? timeText : "");

// EventCalendar's default class names for its own title and time (its theme option), so its layout of
// them applies; eventcalendar.css selects only the udec- names
const TITLE = "ec-event-title udec-event-title";
const TIME = "ec-event-time udec-event-time";

// a range breaks only after its dash: "9:00 AM – / 6:00 PM", never "6:00 / PM"
const unbroken = (time) => time.replace(/(?<![\u2013-]\s*)\s/g, "\u00a0");

// whether the event lies within one day (its end may be that day's midnight): the part of a longer event
// on its second day does not start at the event's start
function withinOneDay({ start, end }) {
    const midnight = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
    return !end || end <= midnight;
}

// the time of a chip in the views of hours: the range, and the start for a chip of one line
function rangeAndStart(range, event, locale) {
    if (!withinOneDay(event)) return line(TIME, unbroken(range));
    const node = line(TIME, "");
    const start = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(event.start);
    for (const [name, text] of [["udec-event-range", range], ["udec-event-start", start]]) {
        const span = document.createElement("span");
        span.className = name;
        span.textContent = unbroken(text);
        node.append(span);
    }
    node.lastChild.setAttribute("aria-hidden", "true");
    return node;
}

/**
 * @param {{event: object, timeText: string, view: {type: string}}} info EventCalendar's event info
 * @param {string} [locale] the calendar's language tag
 */
export function eventContent({ event, timeText, view }, locale) {
    const nodes = [line(TITLE, event.title)];
    const time = timeOf(event, timeText);
    if (time) nodes.push(VIEW_KINDS[view.type] === "time-grid" ? rangeAndStart(time, event, locale) : line(TIME, time));
    const subtitle = event.extendedProps && event.extendedProps.subtitle;
    if (subtitle) nodes.push(line(`${TITLE} udec-subtitle`, subtitle));
    return { domNodes: nodes };
}

/** The tooltip of an event's element: time, title and subtitle, so a short chip still tells all. */
export function eventTip({ event, timeText }) {
    return [timeOf(event, timeText), event.title, event.extendedProps && event.extendedProps.subtitle].filter(Boolean).join(" · ");
}
