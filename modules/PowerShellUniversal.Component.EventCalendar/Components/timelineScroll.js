/*
 * A resource timeline opens where something happens: at the current time when it lies in the range,
 * else at the range's first event, instead of at the morning of the first day (EventCalendar's
 * scrollTime) where the app sets no -ScrollTime. Runs once per new range (datesSet), after the events are drawn; new rows from
 * Set-UDEventCalendarData leave the reader's scroll alone.
 */

/**
 * Where the scroll box should start, in its own pixels.
 * @param {{ now: number | null, events: number[], sidebar: number, margin: number, scroll: number }} at
 *   `now` and `events`: left edges from the scroll box's left edge as it is drawn; `sidebar`: the
 *   width of the sticky resource column; `scroll`: the box's scrollLeft now
 * @returns {number | null} null: nothing to scroll to
 */
export function scrollTarget({ now, events, sidebar, margin, scroll }) {
    // a loop, not Math.min(...events): a long range has more events than a call takes arguments
    const target = now ?? (events.length ? events.reduce((a, b) => Math.min(a, b)) : null);
    if (target === null) return null;
    return Math.max(0, Math.round(scroll + target - sidebar - margin));
}

/** Scrolls the timeline in `host` as scrollTarget says; other views keep EventCalendar's scroll. */
export function scrollTimeline(host) {
    // the classes the module adds through EventCalendar's theme option (theme.js)
    const scroller = host?.querySelector(".udec-view-timeline .udec-ec-main");
    if (!scroller) return;
    const left = scroller.getBoundingClientRect().left;
    const edge = (el) => el.getBoundingClientRect().left - left;
    const indicator = scroller.querySelector(".udec-ec-now");
    const sidebar = scroller.querySelector(".udec-ec-sidebar");
    const to = scrollTarget({
        now: indicator ? edge(indicator) : null,
        events: [...scroller.querySelectorAll(".udec-event")].map(edge),
        sidebar: sidebar ? sidebar.getBoundingClientRect().width : 0,
        margin: parseFloat(getComputedStyle(host).getPropertyValue("--udec-slot-width")) || 0,
        scroll: scroller.scrollLeft
    });
    if (to !== null) scroller.scrollLeft = to;
}
