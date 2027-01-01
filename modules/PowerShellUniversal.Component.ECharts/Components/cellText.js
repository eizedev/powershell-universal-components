import { plotOf } from "./axisNames.js";
import { wholeSize } from "./fonts.js";
import { FONT_SIZES, SPACES } from "./look.js";
import { isPlainObject } from "./optionParts.js";
import { textWidth, widest, wordsOf } from "./textWidth.js";

/*
 * The values in the cells of a heatmap stand there at the largest size that fits, from the size of the other
 * texts down to FONT_SIZES.cell. All of them stay, also on a phone.
 */

const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);

// the room in px beside a line in a matrix for its last value
export const VALUE_ROOM = 44;

/** A heatmap on two category axes. */
export function isCellChart(option) {
    return Boolean(option && list(option.series)[0]?.type === "heatmap" && list(option.xAxis)[0]?.data?.length && list(option.yAxis)[0]?.data?.length);
}

function shownText(series, item) {
    const value = isPlainObject(item) ? item.value : item;
    const format = series.label?.formatter;
    return typeof format === "function" ? format({ value, data: item }) : list(value).at(-1);
}

/** The option with a text size for the values in its cells; one the app set stays. */
export function fitCells(option, { width, height }) {
    if (!isCellChart(option) || !(width > 0 && height > 0)) return option;
    const series = list(option.series)[0];
    if (!series.label?.show || series.label.fontSize !== undefined) return option;
    const [x, y] = [list(option.xAxis)[0], list(option.yAxis)[0]];
    const largest = x.axisLabel?.fontSize ?? FONT_SIZES.small;
    const grid = list(option.grid)[0] ?? {};
    const cellWidth = (plotOf(option, width)?.width ?? width) / x.data.length;
    const cellHeight = (height - (grid.top ?? 0) - (grid.bottom ?? 0) - 2 * largest) / y.data.length;
    const room = Math.min((cellWidth - SPACES.hairline) / widest(list(series.data).map((item) => shownText(series, item)), 1), cellHeight - SPACES.hairline);
    const sized = { ...series, label: { ...series.label, fontSize: Math.max(FONT_SIZES.cell, Math.min(largest, Math.floor(room))) } };
    return { ...option, series: Array.isArray(option.series) ? [sized, ...option.series.slice(1)] : sized };
}

/** The names above the columns of a matrix, small enough that no word breaks, down to the size of a dense chart; one the app set stays. */
export function fitHeaders(option, { width }, user, theme) {
    const { matrix } = option;
    const own = user?.matrix?.x?.label?.fontSize ?? theme?.matrix?.x?.label?.fontSize ?? wholeSize(user, theme);
    if (own || !matrix?.x?.data?.length || !(width > 0) || ![matrix.left, matrix.right, matrix.y?.levelSize].every(Number.isFinite)) return option;
    const normal = matrix.x.label?.fontSize ?? FONT_SIZES.small;
    const column = (width - matrix.left - matrix.right - matrix.y.levelSize) / matrix.x.data.length;
    const fontSize = Math.max(FONT_SIZES.dense, Math.min(normal, (column - SPACES.normal) / widest(wordsOf(matrix.x.data), 1)));
    return { ...option, matrix: { ...matrix, x: { ...matrix.x, label: { ...matrix.x.label, fontSize } } } };
}

/*
 * The last value of each line in a matrix. It stands beside the line; where that leaves the line less room than
 * the value itself has, it goes above the line, which then takes the whole width of its cell. A value that does
 * not fit whole in the smallest size is left out, since a cut number reads as another one; the tooltip has it.
 * What the app set for these parts stays, in -Options (user) and in its theme.
 */
export function fitMatrixValues(option, { width, height }, user, theme) {
    const { matrix, grid } = option;
    const bodies = [user, theme].map((from) => from?.matrix?.body);
    const own = user?.grid || bodies.some((body) => body?.label || body?.data) || list(user?.series).some((s) => s?.endLabel);
    if (own || !matrix || !(width > 0 && height > 0)) return option;
    const lines = list(option.series).filter((s, i) => s.endLabel?.show && grid[i]);
    const sides = [matrix.left, matrix.right, matrix.top, matrix.bottom, matrix.x?.levelSize, matrix.y?.levelSize];
    if (!lines.length || !sides.every(Number.isFinite)) return option;
    const [left, right, top, bottom, head, names] = sides;
    const column = (width - left - right - names) / matrix.x.data.length;
    const row = (height - top - bottom - head) / matrix.y.data.length;
    const normal = lines[0].endLabel.fontSize ?? FONT_SIZES.small;
    const above = normal + SPACES.normal;
    if (column - SPACES.tight - VALUE_ROOM >= VALUE_ROOM || row < 2 * above) return option;
    const room = column - SPACES.half;
    const data = option.series.flatMap((s, i) => (lines.includes(s) ? [{ coord: grid[i].coord, value: s.endLabel.formatter() }] : []));
    const shown = data.filter((cell) => textWidth(cell.value, FONT_SIZES.cell) <= room);
    const fontSize = Math.max(FONT_SIZES.cell, Math.min(normal, Math.floor(room / widest(shown.map((cell) => cell.value), 1))));
    const { color, fontWeight } = theme?.line?.endLabel ?? {};
    const look = { ...(color ? { color } : {}), ...(fontWeight ? { fontWeight } : {}) };
    return {
        ...option,
        matrix: { ...matrix, body: { ...matrix.body, data: shown, label: { position: "insideTop", distance: SPACES.half, fontSize, overflow: "none", ...look } } },
        grid: grid.map((cell) => ({ ...cell, right: SPACES.tight, top: above })),
        series: option.series.map((s) => (lines.includes(s) ? { ...s, endLabel: { ...s.endLabel, show: false } } : s))
    };
}
