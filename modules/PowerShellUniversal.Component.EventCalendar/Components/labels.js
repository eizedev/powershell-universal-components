/*
 * The words of the calendar's own controls. -Labels replaces any of them; the rest keep English.
 * EventCalendar's own texts (dates, weekdays) follow -DateLocale; its buttons take these, its other texts stay English.
 */
export const DEFAULT_LABELS = Object.freeze({
    today: "Today",
    resourceTimelineDay: "Timeline day",
    resourceTimelineWeek: "Timeline",
    timeGridDay: "Day",
    timeGridWeek: "Week",
    dayGridMonth: "Month",
    listWeek: "List",
    listMonth: "List month",
    views: "Views",
    search: "Search",
    searchPlaceholder: "Search title and details",
    types: "Filter by type",
    export: "Export",
    exportJson: "Every field, for scripts and tools",
    exportCsv: "A table for Excel and other programs",
    exportXlsx: "An Excel workbook",
    exportIcs: "For Outlook and other calendars",
    details: "Details",
    empty: "Select an event to see its details.",
    deleted: "Deleted.",
    deleteFailed: "\"{title}\" could not be deleted.",
    delete: "Delete",
    close: "Close",
    collapse: "Hide details",
    expand: "Show details",
    divider: "Width of the details",
    dividerValue: "Calendar {calendar} %, details {panel} %",
    enlarge: "Enlarge",
    reduce: "Reduce",
    fullScreen: "Full screen",
    exitFullScreen: "Exit full screen",
    noEvents: "No events",
    noMatch: "No events match the search or the type filter ({count} hidden).",
    loadFailed: "The events could not be loaded.",
    detailFailed: "The details could not be loaded.",
    ok: "ok",
    slow: "over plan",
    failed: "failed",
    planned: "planned",
    average: "average",
    runs: "How long did the last runs take against the plan, and which failed?"
});

/**
 * The labels with the given ones over the defaults; values that are not text are ignored.
 * @param {Record<string, unknown> | null | undefined} given
 * @returns {Record<string, string>}
 */
export function labelsOf(given) {
    const labels = { ...DEFAULT_LABELS };
    if (given && typeof given === "object") {
        for (const [key, value] of Object.entries(given)) {
            if (typeof value === "string" && Object.hasOwn(DEFAULT_LABELS, key)) labels[key] = value;
        }
    }
    return labels;
}
