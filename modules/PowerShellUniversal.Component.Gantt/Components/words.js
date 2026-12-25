/*
 * The texts SVAR's own parts show: month and day names from the browser's Intl, the words from the
 * module's labels. SVAR ships its texts in English and Chinese only, and -Labels must reach every word.
 * Its form is not drawn (TaskForm.jsx), so the form's words are left out.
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
 */
export function svarWords(locale, labels) {
    const months = Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1));
    // 4 January 2026 is a Sunday, SVAR's first day of the list
    const days = Array.from({ length: 7 }, (_, d) => new Date(2026, 0, 4 + d));
    return {
        lang: locale,
        calendar: {
            // the scale shows ISO week numbers, which count from Monday
            weekStart: 1,
            monthFull: names(locale, { month: "long" }, months), monthShort: names(locale, { month: "short" }, months),
            dayFull: names(locale, { weekday: "long" }, days), dayShort: names(locale, { weekday: "short" }, days)
        },
        core: { "No data": labels.noTasks },
        formats: { dateFormat: datePattern(locale), timeFormat: "%H:%i", monthYearFormat: "%F %Y", yearFormat: "%Y" },
        gantt: { "New task": labels.newTask, today: labels.today }
    };
}
