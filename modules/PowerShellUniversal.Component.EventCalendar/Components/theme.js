/*
 * EventCalendar's documented `theme` option (github.com/vkurko/calendar#theme): it keeps EventCalendar's
 * own class names, so its stylesheet still applies, and adds a `udec-ec-*` name of ours to each element
 * the module styles or looks up. eventcalendar.css, timelineScroll.js and the tests select only these
 * names, so a renamed class in an EventCalendar update shows up in tests/js/eventcalendar-upstream.test.js
 * instead of as a silently unstyled calendar.
 */

/** EventCalendar's theme key → the class the module adds. */
export const THEME_HOOKS = Object.freeze({
    calendar: "udec-ec",
    toolbar: "udec-ec-toolbar",
    main: "udec-ec-main",
    uniform: "udec-ec-uniform",
    events: "udec-ec-events",
    popup: "udec-ec-popup",
    header: "udec-ec-header",
    colHead: "udec-ec-col-head",
    sidebar: "udec-ec-sidebar",
    button: "udec-ec-button",
    expander: "udec-ec-expander",
    eventBody: "udec-ec-event-body",
    eventTag: "udec-ec-event-tag",
    day: "udec-ec-day",
    dayHead: "udec-ec-day-head",
    dayFoot: "udec-ec-day-foot",
    today: "udec-ec-today",
    otherMonth: "udec-ec-other-month",
    nowIndicator: "udec-ec-now",
    allDay: "udec-ec-all-day",
    resizer: "udec-ec-resizer"
});

/** The kind of each view the module offers, added to the view's class as `udec-view-<kind>`. */
export const VIEW_KINDS = Object.freeze({
    resourceTimelineDay: "timeline",
    resourceTimelineWeek: "timeline",
    timeGridDay: "time-grid",
    timeGridWeek: "time-grid",
    dayGridMonth: "day-grid",
    listWeek: "list",
    listMonth: "list"
});

const join = (...names) => names.filter(Boolean).join(" ");

/** The theme function: EventCalendar's classes plus ours, only for keys this version has. */
export function theme(defaults) {
    const result = { ...defaults };
    for (const [key, hook] of Object.entries(THEME_HOOKS)) {
        if (typeof defaults[key] === "string") result[key] = join(defaults[key], hook);
    }
    return result;
}

/**
 * The per-view options with each view's kind added to its `view` class; EventCalendar applies a view's
 * theme function after the global one.
 * @param {Record<string, object>} [views] the views option without themes
 */
export function withViewThemes(views = {}) {
    const result = { ...views };
    for (const [view, kind] of Object.entries(VIEW_KINDS)) {
        result[view] = { ...result[view], theme: (t) => ({ ...t, view: join(t.view, `udec-view-${kind}`) }) };
    }
    return result;
}
