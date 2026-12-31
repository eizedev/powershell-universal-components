import { FONT_SIZES, SPACES } from "./look.js";
import { isPlainObject, maxOf } from "./optionParts.js";
import { linesIn, textWidth, widest, wordsOf } from "./textWidth.js";

/*
 * The names along the x axis, for a chart's width: every name stands below its bar when it fits there, broken
 * at its spaces. Where they do not fit, a chart that needs all of them (a heatmap, a waterfall) turns them, and
 * other charts leave some out, as ECharts does.
 */

const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const MAX_LINES = 3;
// px left of the plot that are certain beside a value axis: the edge of the grid and two digits
const MOST_LEFT = SPACES.section + SPACES.wide;
// turned lines touch only below this share of their line height
const TURNED_LINE = 0.85;

// a name as its label shows it: with the text or the function -Options sets as the axis' formatter
function labelOf(axis, name, i) {
    const format = axis.axisLabel?.formatter;
    if (typeof format === "string") return format.replace("{value}", () => name ?? "");
    return typeof format === "function" ? format(name, i) : name;
}

const nameOf = (axis, i) => labelOf(axis, isPlainObject(axis.data[i]) ? axis.data[i].value : axis.data[i], i);

const namesOf = (axis) => axis.data.map((_, i) => nameOf(axis, i));

// the room the labels of a y axis take; the texts of a value axis are not known before it is drawn
function besideOf(axis) {
    if (!axis || axis.show === false || axis.axisLabel?.show === false) return 0;
    const size = axis.axisLabel?.fontSize ?? FONT_SIZES.small;
    return SPACES.normal + (axis.type === "category" && axis.data ? widest(namesOf(axis), size) : textWidth("1,000", size));
}

/** The grid's left edge, its first plot pixel and the width of the plot, in px; undefined for several grids. */
export function plotOf(option, width) {
    const grids = list(option.grid);
    if (grids.length !== 1) return undefined;
    const side = (key) => (typeof grids[0][key] === "number" ? grids[0][key] : 0);
    const [first, ...others] = list(option.yAxis);
    const start = side("left") + besideOf(first);
    return { start, width: width - start - side("right") - others.reduce((sum, axis) => sum + besideOf(axis), 0) };
}

// how the names of the x axis stand at a width: { lines } below their bars, { cell } where they do not fit.
// size: their font size, where the option has none; undefined for an axis without names of its own
function standing(option, width, size) {
    const axis = list(option?.xAxis)[0];
    if (!isPlainObject(axis) || axis.type !== "category" || !axis.data?.length || axis.axisLabel?.show === false) return undefined;
    const plot = plotOf(option, width);
    if (!plot || plot.width <= 0) return undefined;
    const cell = plot.width / axis.data.length;
    const room = cell - SPACES.hairline;
    const fontSize = axis.axisLabel?.fontSize ?? size;
    // no name fits into so little, and there can be very many: they are not measured
    const names = room < SPACES.tight ? [] : namesOf(axis);
    const lines = names.length > 0 && widest(wordsOf(names), fontSize) <= room ? names.map((name) => linesIn(name, room, fontSize).length) : [];
    return {
        axis, fontSize, cell, room,
        lines: lines.some((n) => n > MAX_LINES) ? [] : lines,
        // the plot can start further left than plotOf allows for: beside a value axis with short numbers
        cut: textWidth(nameOf(axis, 0), fontSize) / 2 > Math.min(plot.start, MOST_LEFT) + cell / 2
    };
}

/** A candlestick chart whose volume starts below its first candle: the axis with the shorter numbers keeps the room of the longer ones. */
export function alignVolume(option) {
    const [prices, volume] = [list(option.series)[0], list(option.series)[1]];
    const axes = list(option.yAxis);
    if (prices?.type !== "candlestick" || !volume || axes.length !== 2 || list(option.grid).length !== 2) return option;
    const highest = [maxOf(prices.data.map(({ value }) => value[3])), maxOf(volume.data)];
    const rooms = axes.map(({ axisLabel = {} }, i) => {
        const text = typeof axisLabel.formatter === "function" ? axisLabel.formatter(highest[i]) : highest[i];
        return (axisLabel.margin ?? SPACES.normal) + textWidth(text, axisLabel.fontSize ?? FONT_SIZES.small);
    });
    const missing = rooms.map((room) => Math.max(...rooms) - room);
    return { ...option, yAxis: axes.map((axis, i) => ({ ...axis, axisLabel: { ...axis.axisLabel, margin: (axis.axisLabel?.margin ?? SPACES.normal) + missing[i] } })) };
}

/** Changes with the width where the names stand differently, so the chart is drawn again (responsive.js layoutKeyOf). */
export function namesKey(option, width, size = FONT_SIZES.small) {
    const stand = standing(option, width, size);
    return stand ? `${stand.lines.join("")}${stand.cut ? "c" : ""}` : "";
}

/** The option with the names of its x axis placed for this size. user: -Options, whose settings for them stay. */
export function fitNames(option, { width }, user) {
    const mine = list(user?.xAxis)[0]?.axisLabel ?? {};
    if (["rotate", "interval", "width", "overflow"].some((key) => mine[key] !== undefined)) return option;
    const stand = standing(option, width, FONT_SIZES.small);
    if (!stand) return option;
    const { axis, fontSize, cell, room, lines, cut } = stand;
    const placed = (label) => {
        const own = { ...axis, axisLabel: { ...axis.axisLabel, ...label } };
        return { ...option, xAxis: Array.isArray(option.xAxis) ? [own, ...option.xAxis.slice(1)] : own };
    };
    if (lines.length > 0) {
        const broken = (name, i) => linesIn(labelOf(axis, name, i), room, fontSize).join("\n");
        return placed({ interval: 0, hideOverlap: false, ...(lines.some((n) => n > 1) ? { formatter: broken } : {}) });
    }
    if (list(option.series)[0]?.type === "heatmap" || axis.axisLabel?.interval === 0) {
        const all = cell * Math.SQRT1_2 >= fontSize * TURNED_LINE;
        return placed({ rotate: 45, interval: all ? 0 : "auto", hideOverlap: !all });
    }
    // the first name starts at its bar when half of it would reach over the chart's edge
    return cut ? placed({ alignMinLabel: "left", showMinLabel: true }) : option;
}
