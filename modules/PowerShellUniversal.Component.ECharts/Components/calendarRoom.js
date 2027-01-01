import { FONT_SIZES, SPACES } from "./look.js";
import { isPlainObject } from "./optionParts.js";
import { textWidth } from "./textWidth.js";

/*
 * The calendars of a chart, for its size: they stand between the top and the colour scale, one below the
 * other. The days get lower when the chart is too low for all years, and the months get their first letter
 * when their short names do not fit. A chart too low even for the lowest days keeps the years apart; the last ones run out of it.
 */

const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const DAY_MS = 86400000;
const DAYS = 7;
// between two years: the names of the months and a gap
const BETWEEN = SPACES.section + SPACES.normal;
const LOWEST = 6;
const WEEKS_PER_MONTH = 4.35;

function weeksOf([from, to]) {
    const [first, last] = [from, to].map((day) => new Date(`${day}T00:00:00Z`));
    return Math.ceil(((last - first) / DAY_MS + 1 + first.getUTCDay()) / DAYS);
}

// the room of the colour scale below: a bar with its two numbers above it, or one line of pieces
function scaleRoom(visualMap, fontSize) {
    const map = list(visualMap)[0];
    if (!map || map.show === false || map.top !== undefined) return 0;
    return map.type === "piecewise" ? SPACES.row : SPACES.row + SPACES.normal + SPACES.half + fontSize;
}

/** The option with its calendars placed for this size. user: -Options, whose places and cell sizes stay. */
export function fitCalendars(option, { width, height }, user) {
    const calendars = list(option.calendar);
    if (!calendars.length || !(width > 0 && height > 0) || !calendars.every((c) => Array.isArray(c.range) && Array.isArray(c.cellSize) && typeof c.top === "number")) return option;
    if (list(user?.calendar).some((c) => ["top", "bottom", "height", "cellSize", "orient"].some((key) => c[key] !== undefined))) return option;
    const count = calendars.length;
    const [{ top, left, right, cellSize: [, highest], monthLabel, dayLabel }] = calendars;
    const fontSize = monthLabel?.fontSize ?? FONT_SIZES.small;
    const room = height - top - scaleRoom(option.visualMap, fontSize);
    const cell = Math.max(LOWEST, Math.min(highest, Math.floor((room - (count - 1) * BETWEEN) / (DAYS * count))));
    const step = count > 1 ? Math.max(DAYS * cell + fontSize + SPACES.tight, Math.min(calendars[1].top - top, cell < highest ? DAYS * cell + BETWEEN : Infinity, Math.floor((room - DAYS * cell) / (count - 1)))) : 0;
    // a year of a few days is not stretched over the whole width beside a full one; places the app set stay
    const even = count > 1 && Number.isFinite(left) && Number.isFinite(right) && !list(user?.calendar).some((c) => ["left", "right", "width"].some((key) => c[key] !== undefined));
    const week = (width - left - right) / Math.max(...calendars.map((c) => weeksOf(c.range)));
    const letters = week * WEEKS_PER_MONTH < textWidth("May ", fontSize) && monthLabel?.formatter === undefined && monthLabel?.nameMap === undefined;
    const placed = calendars.map((c, i) => ({
        ...c,
        // ECharts ignores the width of a week when both sides are given
        ...(even ? { right: undefined } : {}),
        top: top + i * step,
        cellSize: [even ? week : c.cellSize[0], cell],
        ...(letters ? { monthLabel: { ...c.monthLabel, formatter: ({ nameMap }) => String(nameMap).slice(0, 1) } } : {}),
        ...(cell < (dayLabel?.fontSize ?? fontSize) - SPACES.hairline ? { dayLabel: { ...c.dayLabel, show: false } } : {})
    }));
    return { ...option, calendar: isPlainObject(option.calendar) ? placed[0] : placed };
}
