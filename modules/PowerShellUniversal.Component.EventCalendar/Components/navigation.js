/*
 * What the toolbar's display row shows (Toolbar.jsx): the view, the period's title, the names of the
 * back and forward buttons and whether the shown period holds today. Read from EventCalendar's public
 * getView and getOption; without React, so the unit tests import it as it is.
 */

const pad = (n) => String(n).padStart(2, "0");
const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const utcDay = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;

const utcMinutes = (d) => d.getUTCHours() * 60 + d.getUTCMinutes();

/**
 * The wall clock in the calendar's time zone: local, UTC, an offset such as +02:00 or an IANA name
 * (the values -TimeZone accepts); an unknown name reads the local clock.
 * @param {string | undefined} zone
 * @param {Date} now
 * @returns {{ date: string, minutes: number }} the date as yyyy-mm-dd and the minutes since midnight
 */
export function clockIn(zone, now) {
    if (!zone || zone === "local") return { date: day(now), minutes: now.getHours() * 60 + now.getMinutes() };
    if (zone === "UTC") return { date: utcDay(now), minutes: utcMinutes(now) };
    const offset = /^([+-])(\d{2}):(\d{2})$/.exec(zone);
    if (offset) {
        const shifted = new Date(now.getTime() + (offset[1] === "-" ? -1 : 1) * (Number(offset[2]) * 60 + Number(offset[3])) * 60000);
        return { date: utcDay(shifted), minutes: utcMinutes(shifted) };
    }
    try {
        const parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
            .formatToParts(now).map((p) => [p.type, p.value]));
        return { date: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) };
    } catch {
        return clockIn("local", now);
    }
}

/** Today's date as yyyy-mm-dd in the calendar's time zone (clockIn). */
export const todayIn = (zone, now) => clockIn(zone, now).date;

/**
 * Where a week or day of hours opens, as EventCalendar's scrollTime: an hour before the current time
 * when the shown period holds today, else an hour before the earliest start of a timed event in it;
 * null with neither (EventCalendar's own morning then).
 * @param {object} view EventCalendar's getView()
 * @param {Array<{ start: Date, allDay: boolean }>} events the events of the shown period
 * @param {{ date: string, minutes: number }} clock clockIn's wall clock
 */
export function openTime(view, events, clock) {
    const inside = day(view.activeStart) <= clock.date && clock.date < day(view.activeEnd);
    const starts = events.filter((e) => !e.allDay).map((e) => e.start.getHours() * 60 + e.start.getMinutes());
    const at = inside ? clock.minutes : starts.length ? starts.reduce((a, b) => Math.min(a, b)) : null;
    if (at === null) return null;
    const m = Math.max(0, at - 60);
    return `${pad(Math.floor(m / 60))}:${pad(m % 60)}:00`;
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
