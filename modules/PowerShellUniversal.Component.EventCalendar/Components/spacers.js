import { VIEW_KINDS } from "./theme.js";

/*
 * Room for short events in the timeline. A chip has a least width (eventcalendar.css), so an event
 * shorter than that is drawn past its end, over the event that follows in its row. EventCalendar stacks
 * events by their time, not by their width, so such an event gets a spacer: an unseen event from its end
 * to where its chip ends. Both share a `layoutGroup` (events.js toCalendarEvents), which EventCalendar
 * keeps free of other events: the follower moves one line down. The event itself keeps its times
 * everywhere, and whatever counts or exports events leaves the spacers out (events.js inView).
 */
// with a part no data can know: a row whose id looked like a spacer's would not be shown
const PREFIX = `udec-spacer:${Math.random().toString(36).slice(2)}:`;
// a chip may reach this far into the next one, in pixels: its rounded corner, no text
const TOLERANCE = 3;

export const isSpacer = (event) => event.id.startsWith(PREFIX);

const shareRow = (a, b) => a.resourceIds.some((id) => b.resourceIds.includes(id));

// counted on the clock, not in elapsed time: EventCalendar keeps the clock's time, so in the hour a
// daylight-saving change repeats a moment would come back as another one
const later = (d, seconds) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds() + seconds);

/**
 * The spacers the events need: one for each event whose chip would cover the start of a later one.
 * @param {object[]} events the events of the shown range (events.js inView)
 * @param {{ least: number, slack: number, from: Date }} size the seconds that a chip of the least width
 *   covers, the seconds it may overlap, and the first moment shown
 */
export function spacersFor(events, { least, slack, from }) {
    const sorted = [...events].sort((a, b) => a.start - b.start);
    return sorted.flatMap((event, i) => {
        // an event that began before the shown range is drawn from its first moment
        const drawn = event.start < from ? from : event.start;
        const covers = later(drawn, least - slack);
        if (covers <= event.end) return [];
        const follower = () => {
            for (let j = i + 1; j < sorted.length && sorted[j].start < covers; j++) {
                if (sorted[j].start >= event.end && shareRow(event, sorted[j])) return true;
            }
            return false;
        };
        // EventCalendar never stacks an event without a length, whatever is at its time
        if (event.end > event.start && !follower()) return [];
        const { end: start, resourceIds, layoutGroup, extendedProps } = event;
        // with the event's own type and search text, so a filter hides both (events.js passes)
        return [{ id: PREFIX + layoutGroup, start, end: later(drawn, least), allDay: false, editable: false, resourceIds, layoutGroup, extendedProps, classNames: ["udec-spacer"] }];
    });
}

/**
 * Gives the timeline the spacers its events need now, and takes the others away, also in other views.
 * @param {object} ec the calendar
 * @param {HTMLElement} host its element
 * @param {object[]} events the events of the shown range (events.js inView)
 */
export function syncSpacers(ec, host, events) {
    const chip = VIEW_KINDS[ec.getView().type] === "timeline" && host.querySelector(".udec-view-timeline .udec-event");
    const wanted = new Map();
    if (chip) {
        // in whole seconds, as EventCalendar keeps its times
        const seconds = (pixels) => Math.round((pixels / ec.getOption("slotWidth")) * ec.getOption("slotDuration").seconds);
        const size = { least: seconds(parseFloat(getComputedStyle(chip).minInlineSize)), slack: seconds(TOLERANCE), from: ec.getView().activeStart };
        for (const spacer of spacersFor(events, size)) wanted.set(spacer.id, spacer);
    }
    const signature = (e) => JSON.stringify([e.start, e.end, e.resourceIds, e.extendedProps.type, e.extendedProps.search]);
    // the last first: they stand at the end of the calendar's list, and each removal moves what follows it
    for (const old of ec.getEvents().filter(isSpacer).reverse()) {
        const now = wanted.get(old.id);
        // an unchanged one stays: each change makes EventCalendar draw and report again (eventAllUpdated)
        if (now && signature(now) === signature(old)) wanted.delete(old.id);
        else ec.removeEventById(old.id);
    }
    wanted.forEach((spacer) => ec.addEvent(spacer));
}
