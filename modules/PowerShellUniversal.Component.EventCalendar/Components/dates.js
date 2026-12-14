/*
 * Dates as text: the two-digit fields and the local yyyy-mm-dd the module writes in several places
 * (events.js, ics.js, navigation.js, options.js).
 */

/** @param {number} n @returns {string} n with a leading zero below 10 */
export const pad = (n) => String(n).padStart(2, "0");

/** @param {Date} d @returns {string} d's local date as yyyy-mm-dd */
export const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/**
 * The calendar's time zone as -TimeZone gave it, or "local" where the browser does not know it:
 * "local", "UTC", an offset such as +02:00, or a name the browser's Intl accepts (Europe/Berlin, CET).
 * @param {unknown} value
 * @returns {string}
 */
export function timeZoneOf(value) {
    if (typeof value !== "string" || !value.trim()) return "local";
    const zone = value.trim();
    if (/^local$/i.test(zone)) return "local";
    if (/^utc$/i.test(zone)) return "UTC";
    if (/^[+-]\d{2}:\d{2}$/.test(zone)) return zone;
    try {
        new Intl.DateTimeFormat("en", { timeZone: zone });
        return zone;
    } catch {
        return "local";
    }
}
