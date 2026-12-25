import { isoWeek } from "./dates.js";

/*
 * The time scales, from coarse to fine, as SVAR's zoom levels: each has the header rows it shows and
 * how narrow and wide its cells get before Ctrl+wheel or a zoom button moves on to the next. Cell widths
 * are layout steps in pixels: SVAR takes them as numbers.
 */
export const SCALES = Object.freeze(["year", "quarter", "month", "week", "day", "hour"]);
const WIDTHS = { year: [60, 360], quarter: [36, 240], month: [44, 160], week: [36, 140], day: [24, 90], hour: [28, 90] };
// SVAR makes every cell of the scale at once: beyond this number a browser gets slow
const MOST_CELLS = 100000;
// about how many days a cell covers, to fit a plan into the width
const DAYS = { year: 365.25, quarter: 91.3, month: 30.44, week: 7, day: 1, hour: 1 / 24 };

function headers(name, locale, labels) {
    const format = (options) => {
        const f = new Intl.DateTimeFormat(locale, options);
        return (date) => f.format(date);
    };
    const year = { unit: "year", step: 1, format: format({ year: "numeric" }) };
    const quarter = { unit: "quarter", step: 1, format: (d) => labels.quarterShort.replace("{number}", String(Math.floor(d.getMonth() / 3) + 1)) };
    const month = (options) => ({ unit: "month", step: 1, format: format(options) });
    const week = { unit: "week", step: 1, format: (d) => labels.weekShort.replace("{number}", String(isoWeek(d))) };
    const day = (options) => ({ unit: "day", step: 1, format: format(options) });
    return {
        year: [year],
        quarter: [year, quarter],
        month: [year, month({ month: "short" })],
        week: [month({ month: "long", year: "numeric" }), week],
        day: [month({ month: "long", year: "numeric" }), day({ day: "numeric" })],
        hour: [day({ weekday: "short", day: "numeric", month: "long" }), { unit: "hour", step: 1, format: format({ hour: "2-digit" }) }]
    }[name];
}

/** How many of SCALES a plan of this length has, from the coarsest on: a finer one would have too many cells. */
export const usableScales = (range) => SCALES.filter((name) => !range || (range.to - range.from) / 86400000 / DAYS[name] <= MOST_CELLS).length;

/** SVAR's zoom levels, the first `count` of SCALES; hours only where the plan has times of day. */
export function zoomLevels(locale, labels, hours, count = SCALES.length) {
    return SCALES.slice(0, count).filter((name) => hours || name !== "hour").map((name) => ({ name, minCellWidth: WIDTHS[name][0], maxCellWidth: WIDTHS[name][1], scales: headers(name, locale, labels) }));
}

/** The first start and the last end of the tasks; null without tasks. */
export function rangeOf(tasks) {
    let from = null;
    let to = null;
    for (const t of tasks) {
        if (t.start && (!from || t.start < from)) from = t.start;
        const end = t.end || t.start;
        if (end && (!to || end > to)) to = end;
    }
    return from && to ? { from, to } : null;
}

/**
 * The finest scale that shows the whole range in the width, and its cell width; the coarsest one where
 * none does.
 * @param {{from: Date, to: Date} | null} range
 * @param {number} width the chart's width in pixels
 * @param {Array<{name: string, minCellWidth: number, maxCellWidth: number}>} levels
 */
export function fitScale(range, width, levels) {
    const days = range ? Math.max(1, (range.to - range.from) / 86400000) : 30;
    for (let level = levels.length - 1; level >= 0; level--) {
        const { name, minCellWidth, maxCellWidth } = levels[level];
        // SVAR shows a cell before and after the tasks
        const cellWidth = Math.floor(width / (Math.ceil(days / DAYS[name]) + 2));
        if (cellWidth >= minCellWidth || level === 0) return { level, cellWidth: Math.min(maxCellWidth, Math.max(minCellWidth, cellWidth)) };
    }
    return { level: 0, cellWidth: WIDTHS.year[0] };
}

/** A named scale in the middle of its cell widths. */
export function namedScale(name, levels) {
    const level = levels.findIndex((l) => l.name === String(name).toLowerCase());
    return level < 0 ? null : { level, cellWidth: Math.round((levels[level].minCellWidth + levels[level].maxCellWidth) / 2) };
}

/**
 * The class of a day's or an hour's cell in the chart: weekends and holidays. SVAR asks for the finest
 * unit it shows, so coarser scales mark nothing.
 */
export function highlightTime({ weekend, holidays }) {
    if (!weekend && !holidays.size) return undefined;
    return (date, unit) => {
        if (unit !== "day" && unit !== "hour") return "";
        if (holidays.has(dayKey(date))) return "udgt-holiday";
        return weekend && (date.getDay() === 0 || date.getDay() === 6) ? "udgt-weekend" : "";
    };
}

const dayKey = (d) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();

/** The days of -Holidays ({ date, text }) as a Map the cells are looked up in. */
export function holidayMap(rows, parse) {
    const map = new Map();
    for (const h of Array.isArray(rows) ? rows : []) {
        const date = h && parse(h.date);
        if (date) map.set(dayKey(date), h.text || "");
    }
    return map;
}

/** The names of the days of holidayMap with their dates; days in a row with one name have it once. */
export function holidayNames(map) {
    const days = [...map].map(([key, text]) => ({ date: new Date(Math.floor(key / 10000), Math.floor(key / 100) % 100 - 1, key % 100), text }));
    const before = ({ date }) => map.get(dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1)));
    return days.filter((d) => d.text && before(d) !== d.text);
}
