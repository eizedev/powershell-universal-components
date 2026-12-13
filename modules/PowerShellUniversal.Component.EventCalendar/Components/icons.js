/*
 * Line icons on a 24 unit grid, drawn with currentColor; their size is the --psu-calendar-icon-size
 * token (eventcalendar.css); Icon.jsx draws them in the module's own controls. Without React, so the
 * unit tests import it as it is.
 *
 * enlarge, fullScreen, download, search, chevronDown, chevronRight, x, date and trash are copied from
 * pivotkit-react 0.17.0, src/icons.jsx (MIT, https://github.com/eizedev/pivotkit); the others are drawn
 * in its style. No runtime dependency on pivotkit.
 */
export const ICONS = Object.freeze({
    enlarge: "M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7",
    fullScreen: "M3 8V3h5M21 8V3h-5M3 16v5h5M21 16v5h-5",
    // the way back from both: the arrows and corners pointing inwards
    reduce: "M20 10h-6V4M4 14h6v6M14 10l7-7M10 14l-7 7",
    exitFullScreen: "M8 3v5H3M16 3v5h5M8 21v-5H3M16 21v-5h5",
    download: "M12 4v11M7 10l5 5 5-5M5 20h14",
    search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4",
    chevronDown: "m6 9 6 6 6-6",
    chevronLeft: "m15 6-6 6 6 6",
    chevronRight: "m9 6 6 6-6 6",
    x: "M6 6l12 12M18 6 6 18",
    trash: "M5 7h14M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
    // the views: a month's grid, a week's columns, a timeline's bars in rows, a list
    month: "M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM8 12h2M14 12h2M8 16h2M14 16h2",
    week: "M4 5h16v14H4zM4 9h16M8 9v10M12 9v10M16 9v10",
    timeline: "M4 4v16M8 7h7M11 12h9M8 17h6",
    list: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01",
    today: "M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM12 17a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
    // the detail panel at the end edge
    panel: "M4 5h16v14H4zM15 5v14",
    open: "M14 4h6v6M20 4l-8 8M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"
});

/** The icon of each of EventCalendar's view buttons (options.js: the view names). */
export const VIEW_ICON = Object.freeze({
    resourceTimelineDay: "timeline",
    resourceTimelineWeek: "timeline",
    timeGridDay: "week",
    timeGridWeek: "week",
    dayGridMonth: "month",
    listWeek: "list",
    listMonth: "list"
});

/**
 * An icon as a CSS image, for EventCalendar's own buttons, which take only text (eventcalendar.css
 * masks them with it, so they are drawn in the button's colour too).
 */
export function iconUrl(name) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[name]}"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

/**
 * The custom properties --udec-icon-<name> for the icons of EventCalendar's buttons, set on the frame:
 * prev, next, today and one per view.
 */
export function calendarIconVars() {
    const vars = { "--udec-icon-prev": iconUrl("chevronLeft"), "--udec-icon-next": iconUrl("chevronRight"), "--udec-icon-today": iconUrl("today") };
    for (const name of new Set(Object.values(VIEW_ICON))) vars[`--udec-icon-${name}`] = iconUrl(name);
    return vars;
}
