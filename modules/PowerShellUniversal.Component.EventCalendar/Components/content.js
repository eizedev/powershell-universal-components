/*
 * An event's content in the grid: time, title and subtitle as DOM text nodes (EventCalendar's
 * { domNodes } content), never HTML, so a title from a REST source cannot carry markup. The classes
 * ec-event-time and ec-event-title clip the text as EventCalendar's own content does.
 */
function line(className, text) {
    const div = document.createElement("div");
    div.className = className;
    div.textContent = text;
    return div;
}

export function eventContent({ event, timeText }) {
    const nodes = [];
    // an all-day event has no time; the timeline views still pass its midnight as timeText
    if (timeText && !event.allDay) nodes.push(line("ec-event-time", timeText));
    const title = line("ec-event-title", event.title);
    const subtitle = event.extendedProps && event.extendedProps.subtitle;
    // a short event clips its text: the browser's tooltip shows it whole
    title.title = [event.title, subtitle].filter(Boolean).join(" - ");
    nodes.push(title);
    if (subtitle) nodes.push(line("ec-event-title udec-subtitle", subtitle));
    return { domNodes: nodes };
}
