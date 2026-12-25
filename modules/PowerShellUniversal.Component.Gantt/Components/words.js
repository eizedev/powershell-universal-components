/*
 * The texts SVAR's own parts show (the date picker, the edit form, the list of dependencies): month and
 * day names from the browser's Intl, the words from the module's labels. SVAR ships its texts in English
 * and Chinese only, and -Labels must reach every word.
 */

/** SVAR's pattern of a date in the locale, such as %d.%m.%Y. */
function datePattern(locale) {
    const code = { day: "%d", month: "%m", year: "%Y" };
    return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric" })
        .formatToParts(new Date(2026, 0, 2)).map((p) => code[p.type] ?? p.value).join("");
}

function names(locale, options, dates) {
    const format = new Intl.DateTimeFormat(locale, options);
    return dates.map((d) => format.format(d));
}

/**
 * @param {string} locale
 * @param {Record<string, string>} labels
 * @param {number} firstDay 0 for Sunday
 */
export function svarWords(locale, labels, firstDay) {
    const months = Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1));
    // 4 January 2026 is a Sunday, SVAR's first day of the list
    const days = Array.from({ length: 7 }, (_, d) => new Date(2026, 0, 4 + d));
    const clock = new Intl.DateTimeFormat(locale, { hour: "numeric" }).resolvedOptions().hourCycle;
    return {
        lang: locale,
        calendar: {
            monthFull: names(locale, { month: "long" }, months), monthShort: names(locale, { month: "short" }, months),
            dayFull: names(locale, { weekday: "long" }, days), dayShort: names(locale, { weekday: "short" }, days),
            hours: labels.hours, minutes: labels.minutes, done: labels.done, clear: labels.clear, today: labels.today,
            weekStart: firstDay, clockFormat: clock === "h12" || clock === "h11" ? 12 : 24
        },
        core: { ok: labels.save, cancel: labels.cancel, select: labels.select, "No data": labels.noTasks },
        formats: { dateFormat: datePattern(locale), timeFormat: "%H:%i", monthYearFormat: "%F %Y", yearFormat: "%Y" },
        gantt: {
            "End-to-start": labels.finishToStart, "Start-to-start": labels.startToStart, "End-to-end": labels.finishToFinish, "Start-to-end": labels.startToFinish,
            Predecessors: labels.predecessors, Successors: labels.successors, "No links": labels.noLinks, "New task": labels.newTask, "Task name": labels.task, Type: labels.type, today: labels.today
        },
        editor: { "This field is required": labels.required, "Invalid value": labels.invalid, Save: labels.save, Cancel: labels.cancel, "No data": labels.noTasks }
    };
}
