import { VIEW_KINDS } from "./theme.js";

/*
 * Room for short events in the timeline. A chip has a least width (eventcalendar.css), so an event
 * shorter than that is drawn past its end, over the event that follows in its row. EventCalendar stacks
 * events by their time, not by their width, so such an event gets a spacer: an unseen event from its end
 * to where its chip ends. Both share a `layoutGroup` (events.js toCalendarEvents), which EventCalendar
 * keeps free of other events: the follower moves one line down. The event itself keeps its times
 * everywhere, and whatever counts or exports events leaves the spacers out (events.js inView).
 */
const PREFIX = "udec-spacer:";
// a chip may reach this far into the next one, in pixels: its rounded corner, no text
const TOLERANCE = 3;

export const isSpacer = (event) => event.id.startsWith(PREFIX);

const shareRow = (a, b) => a.resourceIds.some((id) => b.resourceIds.includes(id));

/**
 * The spacers the events need: one for each event whose chip would cover the start of a later one.
 * @param {object[]} events EventCalendar's events, without spacers
 * @param {{ least: number, slack: number, from: Date }} size the time in ms that a chip of the least
 *   width covers, the time it may overlap, and the first moment shown
 */
export function spacersFor(events, { least, slack, from }) {
    const sorted = [...events].sort((a, b) => a.start - b.start);
    return sorted.flatMap((event, i) => {
        // an event that began before the shown range is drawn from its first moment
        const until = Math.max(event.start, from) + least;
        if (until - slack <= event.end) return [];
        for (let j = i + 1; j < sorted.length && sorted[j].start < until - slack; j++) {
            if (sorted[j].start < event.end || !shareRow(event, sorted[j])) continue;
            const { end: start, resourceIds, layoutGroup, extendedProps } = event;
            // with the event's own type and search text, so a filter hides both (events.js passes)
            return [{ id: PREFIX + layoutGroup, start, end: new Date(until), allDay: false, editable: false, resourceIds, layoutGroup, extendedProps, classNames: ["udec-spacer"] }];
        }
        return [];
    });
}

/** Gives the timeline the spacers its events need now, and takes the others away, also in other views. */
export function syncSpacers(ec, host) {
    const all = ec.getEvents();
    const chip = VIEW_KINDS[ec.getView().type] === "timeline" && host.querySelector(".udec-view-timeline .udec-event");
    const wanted = new Map();
    if (chip) {
        // in whole seconds, as EventCalendar keeps its times
        const time = (pixels) => Math.round((pixels / ec.getOption("slotWidth")) * ec.getOption("slotDuration").seconds) * 1000;
        const size = { least: time(parseFloat(getComputedStyle(chip).minInlineSize)), slack: time(TOLERANCE), from: ec.getView().activeStart };
        for (const spacer of spacersFor(all.filter((e) => !isSpacer(e)), size)) wanted.set(spacer.id, spacer);
    }
    const place = (e) => JSON.stringify([e.start, e.end, e.resourceIds, e.extendedProps.type, e.extendedProps.search]);
    for (const old of all.filter(isSpacer)) {
        const now = wanted.get(old.id);
        // an unchanged one stays: each change makes EventCalendar draw and report again (eventAllUpdated)
        if (now && place(now) === place(old)) wanted.delete(old.id);
        else ec.removeEventById(old.id);
    }
    wanted.forEach((spacer) => ec.addEvent(spacer));
}
