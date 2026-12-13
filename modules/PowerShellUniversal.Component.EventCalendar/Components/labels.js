/*
 * The words of the calendar's own controls. -Labels replaces any of them; the rest keep English.
 * EventCalendar's own texts (dates, weekdays) follow -Locale; its buttons take these.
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
    search: "Search",
    searchPlaceholder: "Search title and details",
    types: "Filter by type",
    export: "Export",
    details: "Details",
    empty: "Select an event to see its details.",
    deleted: "Deleted.",
    delete: "Delete",
    close: "Close",
    loading: "Loading",
    noEvents: "No events",
    failed: "failed",
    planned: "planned",
    runs: "Last runs"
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
