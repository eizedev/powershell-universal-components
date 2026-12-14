/*
 * What the toolbar's display row shows (Toolbar.jsx): the view, the period's title, the names of the
 * back and forward buttons and whether the shown period holds today. Read from EventCalendar's public
 * getView and getOption; without React, so the unit tests import it as it is.
 */

const pad = (n) => String(n).padStart(2, "0");
const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const utcDay = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

/**
 * Today's date as yyyy-mm-dd in the calendar's time zone: local, UTC, an offset such as +02:00 or an
 * IANA name (the values -TimeZone accepts).
 * @param {string | undefined} zone
 * @param {Date} now
 */
export function todayIn(zone, now) {
    if (!zone || zone === "local") return day(now);
    if (zone === "UTC") return utcDay(now);
    const offset = /^([+-])(\d{2}):(\d{2})$/.exec(zone);
    if (offset) {
        const minutes = (offset[1] === "-" ? -1 : 1) * (Number(offset[2]) * 60 + Number(offset[3]));
        return utcDay(new Date(now.getTime() + minutes * 60000));
    }
    try {
        // en-CA writes yyyy-mm-dd
        return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
    } catch {
        return day(now);
    }
}

/**
 * @param {object} view EventCalendar's getView(): type, title, currentStart, currentEnd (local dates
 *   with the calendar's wall-clock time)
 * @param {object} text EventCalendar's buttonText for the view: prev and next ("Previous week")
 * @param {string | undefined} zone the calendar's time zone
 * @param {Date} now
 */
export function navState(view, text, zone, now = new Date()) {
    const today = todayIn(zone, now);
    return {
        view: view.type,
        title: view.title,
        prev: text?.prev || "Previous",
        next: text?.next || "Next",
        // as EventCalendar's own Today button: off while the shown period holds today
        hasToday: day(view.currentStart) <= today && today < day(view.currentEnd)
    };
}

/** Whether two states differ (they are plain values). */
export function navChanged(a, b) {
    return !a || Object.keys(b).some((k) => a[k] !== b[k]);
}
