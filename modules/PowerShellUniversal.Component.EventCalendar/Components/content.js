/*
 * An event's content in the grid: title, time and subtitle as DOM text nodes (EventCalendar's
 * { domNodes } content), never HTML, so a title from a REST source cannot carry markup. The title comes
 * first: where a chip is short, the time and the subtitle step aside (eventcalendar.css) and the title
 * stays. The whole text is the event's tooltip (eventTip) and stays in its accessible name.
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

export function eventContent({ event, timeText }) {
    const nodes = [line(TITLE, event.title)];
    const time = timeOf(event, timeText);
    if (time) nodes.push(line(TIME, time));
    const subtitle = event.extendedProps && event.extendedProps.subtitle;
    if (subtitle) nodes.push(line(`${TITLE} udec-subtitle`, subtitle));
    return { domNodes: nodes };
}

/** The tooltip of an event's element: time, title and subtitle, so a short chip still tells all. */
export function eventTip({ event, timeText }) {
    return [timeOf(event, timeText), event.title, event.extendedProps && event.extendedProps.subtitle].filter(Boolean).join(" · ");
}
