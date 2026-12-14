/*
 * EventCalendar's options from the props of New-UDEventCalendar. Only EventCalendar's public options
 * are set (github.com/vkurko/calendar#options); the callbacks are added by EventCalendar.jsx.
 */
export const VIEWS = Object.freeze(["resourceTimelineDay", "resourceTimelineWeek", "timeGridDay", "timeGridWeek", "dayGridMonth", "listWeek", "listMonth"]);

const viewName = (v) => VIEWS.find((n) => n.toLowerCase() === String(v ?? "").toLowerCase());

/**
 * The views of the toolbar's switch, known names only; without -Views: the timeline when there are
 * resources, then week, month and list.
 */
export function viewList(views, hasResources) {
    const given = (Array.isArray(views) ? views : []).map(viewName).filter(Boolean);
    if (given.length) return [...new Set(given)];
    return hasResources ? ["resourceTimelineWeek", "timeGridWeek", "dayGridMonth", "listWeek"] : ["timeGridWeek", "dayGridMonth", "listWeek"];
}

/** "03:00", 180 (minutes) or a TimeSpan's seconds arrive as text or number; EventCalendar takes "hh:mm". */
export function duration(value) {
    if (typeof value === "string" && /^\d{1,2}:\d{2}(:\d{2})?$/.test(value)) return value;
    const minutes = Number(value);
    if (!Number.isFinite(minutes) || minutes <= 0) return undefined;
    return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(Math.round(minutes % 60)).padStart(2, "0")}`;
}

// a week of hours does not fit a screen: the week steps in three hours, the day in one
const WEEK_SLOT = "03:00";
const DAY_SLOT = "01:00";
const HOURS = { hour: "2-digit", minute: "2-digit" };

// a function over EventCalendar's own texts: an object would replace them all, and its prev and next
// ("Previous week", ...) are the names and tips of the arrow buttons. toJSON lets changedKeys see
// new labels.
function buttonText(labels, views) {
    const text = { today: labels.today };
    for (const v of views) text[v] = labels[v];
    const merge = (own) => ({ ...own, ...text });
    merge.toJSON = () => text;
    return merge;
}

/**
 * The options that follow from props; recomputed on every render and applied by key when they change.
 * @param {object} p the props
 * @param {Record<string, string>} labels
 * @param {Array<object>} resources EventCalendar resources
 */
export function calendarOptions(p, labels, resources) {
    const views = viewList(p.views, resources.length > 0);
    const slot = duration(p.slotDuration);
    const options = {
        view: viewName(p.view) || views[0],
        headerToolbar: { start: "prev,next today", center: "title", end: views.length > 1 ? views.join(",") : "" },
        buttonText: buttonText(labels, views),
        resources,
        editable: Boolean(p.onChange),
        selectable: Boolean(p.onCreate),
        nowIndicator: true,
        dayMaxEvents: true,
        height: "100%",
        allDaySlot: p.allDaySlot !== false,
        firstDay: Number.isInteger(p.firstDay) ? p.firstDay : 1,
        views: {
            resourceTimelineDay: { slotDuration: slot || DAY_SLOT, slotLabelFormat: HOURS },
            resourceTimelineWeek: { slotDuration: slot || WEEK_SLOT, slotLabelFormat: HOURS }
        },
        noEventsContent: labels.noEvents
    };
    if (p.locale) options.locale = String(p.locale);
    if (p.timeZone) options.timeZone = String(p.timeZone);
    if (p.date) options.date = String(p.date);
    if (p.scrollTime) options.scrollTime = duration(p.scrollTime);
    return options;
}

/** The keys whose value differs between two option objects (JSON comparison: plain data only). */
export function changedKeys(before, after) {
    return Object.keys(after).filter((k) => JSON.stringify(before ? before[k] : undefined) !== JSON.stringify(after[k]));
}
