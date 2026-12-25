/*
 * iCalendar (RFC 5545) text of events, for Outlook, Google and every other calendar. Lines end in CRLF
 * and fold at 75 octets; text values escape backslash, semicolon, comma and line breaks.
 *
 * EventCalendar's dates are wall-clock times of the calendar's time zone (events.js wallClock). They
 * are written as UTC moments (Z), turned with the browser's zone rules (Intl): a TZID would need a
 * VTIMEZONE block with the zone's rules (RFC 5545, 3.2.19). All-day events stay dates.
 */

import { pad, timeZoneOf } from "./dates.js";

/** A text value with RFC 5545's escapes, without the control characters it does not allow. */
export function escapeText(value) {
    return String(value ?? "")
        .replace(/\\/g, "\\\\")
        .replace(/;/g, "\\;")
        .replace(/,/g, "\\,")
        .replace(/\r\n|\r|\n/g, "\\n")
        // eslint-disable-next-line no-control-regex -- removes them on purpose
        .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
}

/** One content line folded at 75 octets (UTF-8), continuation lines starting with a space. */
export function fold(line) {
    const encoder = new TextEncoder();
    const parts = [];
    let current = "";
    let size = 0;
    for (const ch of line) {
        const n = encoder.encode(ch).length;
        if (size + n > (parts.length ? 74 : 75)) {
            parts.push(current);
            current = "";
            size = 0;
        }
        current += ch;
        size += n;
    }
    parts.push(current);
    return parts.join("\r\n ");
}

const dateOnly = (d) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const utc = (ms) => {
    const d = new Date(ms);
    return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
};

/** Minutes east of UTC for "UTC", "Z" or "+02:00"; null for an IANA name or "local". */
export function fixedOffset(timeZone) {
    if (!timeZone || /^utc$|^z$/i.test(timeZone)) return timeZone ? 0 : null;
    const m = /^([+-])(\d{2}):?(\d{2})$/.exec(timeZone);
    return m ? (m[1] === "-" ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3])) : null;
}

/** Minutes east of UTC of an IANA zone at a moment, from the browser's zone rules. */
export function zoneOffset(ms, zone) {
    const parts = {};
    const format = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" });
    for (const p of format.formatToParts(new Date(ms))) parts[p.type] = Number(p.value);
    return (Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - Math.floor(ms / 1000) * 1000) / 60000;
}

/**
 * The DTSTART/DTEND property of a wall-clock Date.
 * @param {string} name DTSTART or DTEND
 * @param {Date} d
 * @param {boolean} allDay
 * @param {string} zone an IANA name (the calendar's, or the browser's for "local") or a fixed offset
 */
export function dateProperty(name, d, allDay, zone) {
    if (allDay) return `${name};VALUE=DATE:${dateOnly(d)}`;
    const wall = Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
    const fixed = fixedOffset(zone);
    if (fixed !== null) return `${name}:${utc(wall - fixed * 60000)}`;
    // the zone's offset at the moment itself: guess with the offset at the wall-clock time, then correct
    // once, so a time next to a daylight-saving switch lands on the right side
    const guess = wall - zoneOffset(wall, zone) * 60000;
    return `${name}:${utc(wall - zoneOffset(guess, zone) * 60000)}`;
}

/**
 * The calendar as iCalendar text.
 * @param {Array<{id: string, title: string, start: Date, end?: Date, allDay?: boolean, description?: string}>} events
 * @param {{timeZone?: string, now?: Date, domain?: string}} options
 */
export function toIcs(events, { timeZone, now = new Date(), domain = "eventcalendar.psu" } = {}) {
    const given = timeZoneOf(timeZone);
    const zone = given === "local" ? Intl.DateTimeFormat().resolvedOptions().timeZone : given;
    const stamp = utc(now.getTime());
    const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//PowerShellUniversal.Component.EventCalendar//EN", "CALSCALE:GREGORIAN"];
    for (const e of events) {
        lines.push("BEGIN:VEVENT", `UID:${escapeText(e.id)}@${domain}`, `DTSTAMP:${stamp}`, dateProperty("DTSTART", e.start, e.allDay, zone));
        if (e.end) lines.push(dateProperty("DTEND", e.end, e.allDay, zone));
        lines.push(`SUMMARY:${escapeText(e.title)}`);
        if (e.description) lines.push(`DESCRIPTION:${escapeText(e.description)}`);
        lines.push("END:VEVENT");
    }
    lines.push("END:VCALENDAR");
    return lines.map(fold).join("\r\n") + "\r\n";
}
