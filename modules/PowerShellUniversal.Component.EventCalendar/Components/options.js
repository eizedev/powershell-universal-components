/*
 * EventCalendar's options from the props of New-UDEventCalendar. Only EventCalendar's public options
 * are set (github.com/vkurko/calendar#options); the callbacks are added by EventCalendar.jsx.
 */
import { VIEW_KINDS } from "./theme.js";
import { pad, timeZoneOf } from "./dates.js";

export const VIEWS = Object.freeze(Object.keys(VIEW_KINDS));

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
    return `${pad(Math.floor(minutes / 60))}:${pad(Math.round(minutes % 60))}`;
}

/**
 * A language tag the browser accepts, else undefined (the browser's own): Intl refuses a malformed tag
 * with a RangeError, which would stop the calendar, the panel's dates and the CSV export.
 */
export function localeOf(value) {
    if (typeof value !== "string" || !value.trim()) return undefined;
    try {
        return Intl.getCanonicalLocales(value.trim())[0];
    } catch {
        return undefined;
    }
}

/**
 * The language tags of the dates and of the numbers: -DateLocale and -NumberLocale, each -Locale when it
 * is not set or the browser does not accept it.
 * @param {object} p the props
 * @returns {{ dates: string | undefined, numbers: string | undefined }}
 */
export function localesOf(p) {
    const base = localeOf(p.locale);
    return { dates: localeOf(p.dateLocale) ?? base, numbers: localeOf(p.numberLocale) ?? base };
}

// a week of hours does not fit a screen: the week steps in three hours, the day in one
const WEEK_SLOT = "03:00";
const DAY_SLOT = "01:00";
const HOURS = { hour: "2-digit", minute: "2-digit" };

/** The month's "+n more"; the word is an element of its own, so a narrow calendar can show only the number. */
export const moreLink = ({ num }) => ({ html: `+${Number(num)}<span class="udec-more-word"> more</span>` });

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
        // the module's own toolbar navigates (Toolbar.jsx ViewBar)
        headerToolbar: { start: "", center: "", end: "" },
        resources,
        editable: Boolean(p.onChange),
        selectable: Boolean(p.onCreate),
        nowIndicator: true,
        // the month: as many events per day as fit, the others behind "+n more" (eventcalendar.css, the month)
        dayMaxEvents: true,
        moreLinkContent: moreLink,
        height: "100%",
        allDaySlot: p.allDaySlot !== false,
        firstDay: Number.isInteger(p.firstDay) ? p.firstDay : 1,
        views: {
            resourceTimelineDay: { slotDuration: slot || DAY_SLOT, slotLabelFormat: HOURS },
            resourceTimelineWeek: { slotDuration: slot || WEEK_SLOT, slotLabelFormat: HOURS }
        },
        noEventsContent: labels.noEvents
    };
    const { dates } = localesOf(p);
    if (dates) options.locale = dates;
    if (p.timeZone) options.timeZone = timeZoneOf(p.timeZone);
    if (p.date) options.date = String(p.date);
    if (p.scrollTime) options.scrollTime = duration(p.scrollTime);
    return options;
}

/** The keys whose value differs between two option objects (JSON comparison: plain data only). */
export function changedKeys(before, after) {
    return Object.keys(after).filter((k) => JSON.stringify(before ? before[k] : undefined) !== JSON.stringify(after[k]));
}
