import { plotOf } from "./axisNames.js";
import { wholeSize } from "./fonts.js";
import { FONT_SIZES, SPACES } from "./look.js";
import { isPlainObject } from "./optionParts.js";
import { widest, wordsOf } from "./textWidth.js";

/*
 * The values in the cells of a heatmap stand there at the largest size that fits, from the size of the other
 * texts down to FONT_SIZES.cell. All of them stay, also on a phone.
 */

const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);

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
