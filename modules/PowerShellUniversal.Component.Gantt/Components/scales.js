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
// about how many days a cell covers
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

const day = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
// the number of the cell a date lies in; weeks start on Monday, and 1 January 1970 was a Thursday
const CELL = {
    year: (d) => d.getFullYear(), quarter: (d) => d.getFullYear() * 4 + Math.floor(d.getMonth() / 3), month: (d) => d.getFullYear() * 12 + d.getMonth(),
    week: (d) => Math.floor((day(d) + 3) / 7), day, hour: (d) => day(d) * 24 + d.getHours()
};

/** How many cells SVAR draws for a range: those the tasks touch, one before and one after them. */
function cellsOf(range, name) {
    if (!range) return Math.ceil(30 / DAYS[name]) + 2;
    // an end at the edge of a cell does not touch the next one
    return CELL[name](new Date(Math.max(range.from, range.to - 1))) - CELL[name](range.from) + 3;
}

/**
 * The cell width that fills the width without a rest: SVAR fills one with whole cells, which reach over
 * the edge. Rounded up, since a chart a hair too narrow gets one more cell too. Null where the cells get too narrow.
 */
function fillWidth(range, width, { name, minCellWidth, maxCellWidth }) {
    const cells = Math.max(cellsOf(range, name), Math.ceil(width / maxCellWidth));
    return width / cells >= minCellWidth ? Math.ceil(width / cells * 1000) / 1000 : null;
}

/**
 * The finest scale that shows the whole range in the width, and its cell width; the coarsest one where
 * none does.
 * @param {{from: Date, to: Date} | null} range
 * @param {number} width the chart's width in pixels
 * @param {Array<{name: string, minCellWidth: number, maxCellWidth: number}>} levels
 */
export function fitScale(range, width, levels) {
    for (let level = levels.length - 1; level >= 0; level--) {
        const cellWidth = fillWidth(range, width, levels[level]);
        if (cellWidth) return { level, cellWidth };
    }
    return { level: 0, cellWidth: WIDTHS.year[0] };
}

/** A named scale: in the width where the whole range fits, else in the middle of its cell widths. */
export function namedScale(name, range, width, levels) {
    const level = levels.findIndex((l) => l.name === String(name).toLowerCase());
    if (level < 0) return null;
    return { level, cellWidth: fillWidth(range, width, levels[level]) ?? Math.round((levels[level].minCellWidth + levels[level].maxCellWidth) / 2) };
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
