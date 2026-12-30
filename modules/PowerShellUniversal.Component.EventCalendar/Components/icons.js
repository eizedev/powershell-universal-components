import { ICONS as SHARED } from "../../../shared/js/icons.js";

/*
 * The calendar's icons: those the modules share and the views' own, drawn in the same style; their size
 * is the --psu-calendar-icon-size token (eventcalendar.css); Icon.jsx draws them.
 */
export const ICONS = Object.freeze({
    ...SHARED,
    // the views: a month's grid, a week's columns
    month: "M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1ZM8 12h2M14 12h2M8 16h2M14 16h2",
    week: "M4 5h16v14H4zM4 9h16M8 9v10M12 9v10M16 9v10"
});

/** The icon of each view's button in the toolbar (options.js: the view names). */
export const VIEW_ICON = Object.freeze({
    resourceTimelineDay: "timeline",
    resourceTimelineWeek: "timeline",
    timeGridDay: "week",
    timeGridWeek: "week",
    dayGridMonth: "month",
    listWeek: "list",
    listMonth: "list"
});
