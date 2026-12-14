/*
 * Dates as text: the two-digit fields and the local yyyy-mm-dd the module writes in several places
 * (events.js, ics.js, navigation.js, options.js).
 */

/** @param {number} n @returns {string} n with a leading zero below 10 */
export const pad = (n) => String(n).padStart(2, "0");

/** @param {Date} d @returns {string} d's local date as yyyy-mm-dd */
export const day = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
