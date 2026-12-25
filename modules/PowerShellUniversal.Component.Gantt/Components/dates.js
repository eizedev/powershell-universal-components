/*
 * Dates between PowerShell and SVAR. A plan is written in wall-clock time: a date without a time is a
 * whole day, and the end of a task is its last day, as people write plans ("2 to 6 March"). SVAR keeps
 * Dates in the browser's local fields and an end that is the moment after the last day. Everything that
 * turns one into the other is here.
 */

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MOMENT = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/;

const pad = (n) => String(n).padStart(2, "0");

/** Whether a text is a date without a time, a whole day. */
export const isDay = (v) => typeof v === "string" && DAY.test(v);

/** @returns {Date | null} the local Date with the digits of the text; an offset in it is not applied */
export function parseDate(v) {
    const m = typeof v === "string" ? v.match(DAY) || v.match(MOMENT) : null;
    if (!m) return null;
    const [y, month, d, h = 0, min = 0, s = 0] = m.slice(1).map((x) => Number(x ?? 0));
    const date = new Date(y, month - 1, d, h, min, s);
    // 2026-02-31 is no date: JavaScript would read it as 3 March. The years before 100, such as .NET's
    // smallest date, stand for "no date", and JavaScript would read them as 19xx
    return y >= 100 && date.getMonth() === month - 1 && date.getDate() === d ? date : null;
}

const ISO = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?)?$/;

/** parseDate for a value that may be any text: only a text that is a date and nothing else is one. */
export const parseOnlyDate = (v) => (typeof v === "string" && ISO.test(v) ? parseDate(v) : null);

/** @param {Date} date @param {number} days @returns {Date} the same time of day, days later */
export function addDays(date, days) {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
}

export const isMidnight = (d) => d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0;
const dayText = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const momentText = (d) => `${dayText(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;

/** SVAR's Date of an end: the day after a whole last day, else the moment itself. */
export function parseEnd(v) {
    const date = parseDate(v);
    return date && isDay(v) ? addDays(date, 1) : date;
}

/**
 * The start and end of one of SVAR's tasks as PowerShell writes them: whole days as yyyy-MM-dd with the
 * last day as the end, anything else as yyyy-MM-ddTHH:mm:ss. A milestone has a start only; SVAR holds a
 * whole day's milestone at the end of that day, where the tasks that end on it stop.
 * @param {{start?: Date, end?: Date, type?: string}} task
 * @returns {{start: string | null, end: string | null}}
 */
export function datesOf(task) {
    const { start, end } = task;
    if (!(start instanceof Date)) return { start: null, end: null };
    if (task.type === "milestone") return { start: isMidnight(start) ? dayText(addDays(start, -1)) : momentText(start), end: null };
    if (!(end instanceof Date)) return { start: isMidnight(start) ? dayText(start) : momentText(start), end: null };
    if (isMidnight(start) && isMidnight(end)) return { start: dayText(start), end: dayText(end > start ? addDays(end, -1) : end) };
    return { start: momentText(start), end: momentText(end) };
}

/** The first and the last moment of one of SVAR's tasks; a whole day's milestone, which stands at the end of its day, covers that day. */
export const startOf = (t) => (t.type === "milestone" && isMidnight(t.start) ? addDays(t.start, -1) : t.start);
export const endOf = (t) => (t.type === "milestone" ? t.start : t.end ?? t.start);

/**
 * SVAR's dates of a task that becomes another kind: a milestone keeps the first day of the task, and a
 * task made from a milestone covers its day (or the hour from its time).
 */
export function datesAs(kind, task) {
    const { start, end, type } = task;
    if (!(start instanceof Date) || (kind === "milestone") === (type === "milestone")) return {};
    if (kind === "milestone") return { start: isMidnight(start) && (!end || isMidnight(end)) ? addDays(start, 1) : start };
    return isMidnight(start) ? { start: addDays(start, -1), end: start } : { start, end: new Date(+start + 3600000) };
}

/** The end of a task whose start moves from one text to another: as far after the new start as before. */
export function endAfter(from, to, end) {
    const [was, now, until] = [from, to, end].map(parseDate);
    if (!was || !now || !until) return end;
    // counted in days, so a clock change on the way does not matter
    const moved = addDays(until, Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(was.getFullYear(), was.getMonth(), was.getDate())) / 86400000));
    if (isDay(end)) return dayText(moved);
    moved.setMinutes(moved.getMinutes() + (now.getHours() - was.getHours()) * 60 + now.getMinutes() - was.getMinutes());
    return momentText(moved);
}

/** The whole days a task covers, for the export and the column Days; null where it is not whole days. */
export function daysOf({ start, end }) {
    if (!isDay(start) || !isDay(end)) return null;
    // rounded: a day with a clock change has 23 or 25 hours
    return Math.round((parseDate(end) - parseDate(start)) / 86400000) + 1;
}

/** A formatter for the texts datesOf returns: the date, and the time where there is one. */
export function dateFormat(locale) {
    const day = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric" });
    const moment = new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
    return (text) => {
        const date = parseDate(text);
        return date ? (isDay(text) ? day : moment).format(date) : "";
    };
}

/** A formatter that writes a date out with its weekday; nothing for a value that is no date. */
export function longDate(locale) {
    const format = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "long", year: "numeric" });
    return (value) => {
        const date = value instanceof Date ? value : parseDate(value);
        return date ? format.format(date) : "";
    };
}

/** "02/03/2026 – 06/03/2026", one date for a milestone or a single day. */
export function rangeText({ start, end }, format) {
    return start === end || !end ? format(start) : `${format(start)} – ${format(end)}`;
}

/** ISO 8601 week number: the week that holds the Thursday. */
export function isoWeek(date) {
    const thursday = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 3 - ((date.getDay() + 6) % 7));
    const first = new Date(thursday.getFullYear(), 0, 4);
    return 1 + Math.round(((thursday - first) / 86400000 - 3 + ((first.getDay() + 6) % 7)) / 7);
}
