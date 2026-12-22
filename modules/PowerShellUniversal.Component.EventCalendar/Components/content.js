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

function row(className, nodes) {
    const div = line(className, "");
    div.append(...nodes);
    return div;
}

// an all-day event has no time; the timeline views still pass its midnight as timeText
const timeOf = (event, timeText) => (timeText && !event.allDay ? timeText : "");

// EventCalendar's default class names for its own title and time (its theme option), so its layout of
// them applies; eventcalendar.css selects only the udec- names
const TITLE = "ec-event-title udec-event-title";
const TIME = "ec-event-time udec-event-time";

/**
 * The start for a chip of one line; empty where it is not the time the chip starts at: in the part of an
 * event after midnight, and for an hour the browser's clock skips but the calendar's time zone has.
 */
function startOf(range, { start, end }, locale) {
    const midnight = new Date(start.getFullYear(), start.getMonth(), start.getDate() + 1);
    const text = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" }).format(start);
    // "09:00" and "9:00" are the same clock; digits and separators differ by language ("9 h 00", Arabic digits)
    const clock = (time) => time.match(/\p{Nd}+\P{Nd}+\p{Nd}+/u)?.[0].replace(/^[0\u0660\u06f0]/, "");
    const begins = clock(range);
    return (!end || end <= midnight) && begins && begins === clock(text) ? text : "";
}

// the time of a chip in the views of hours: the range, and the start for a chip of one line
function rangeAndStart(range, event, locale) {
    const node = line(TIME, "");
    const start = startOf(range, event, locale);
    for (const [name, text] of start ? [["udec-event-range", range], ["udec-event-start", start]] : [["", range]]) {
        const span = document.createElement("span");
        span.className = name;
        // Intl joins "10:00" and "AM" with a space that does not break; a narrow chip needs the break
        span.textContent = text.replaceAll("\u202f", " ");
        node.append(span);
    }
    if (start) node.lastChild.setAttribute("aria-hidden", "true");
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
    const subtitles = subtitle ? [line(`${TITLE} udec-subtitle`, subtitle)] : [];
    // in the timeline all three stay in sight while a long event scrolls, the title and the time longest
    // (eventcalendar.css, subtitles.js)
    if (VIEW_KINDS[view.type] === "timeline") {
        return { domNodes: [row("udec-event-texts", [row("udec-event-line", nodes), ...subtitles])] };
    }
    return { domNodes: [...nodes, ...subtitles] };
}

/** The tooltip of an event's element: time, title and subtitle, so a short chip still tells all. */
export function eventTip({ event, timeText }) {
    return [timeOf(event, timeText), event.title, event.extendedProps && event.extendedProps.subtitle].filter(Boolean).join(" · ");
}
