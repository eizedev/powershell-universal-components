import { blend, parseColor } from "./contrast.js";

/*
 * The colours of a heatmap's or a calendar's values, from the lowest to the highest (ECharts' visualMap).
 * -ColorScale names a scale of themes.js, -ColorScaleMidpoint the value that takes its middle colour.
 * Without both, the theme's own scale applies (gradientColor in themes.js).
 */

// how many colours a scale with a midpoint is sampled in: ECharts spaces them evenly between the ends
const STEPS = 64;

// the colour at `share` (0..1) of evenly spaced colours, as ECharts mixes it
function colorAt(colors, share) {
    const place = Math.max(0, Math.min(1, share)) * (colors.length - 1);
    const lower = Math.min(Math.floor(place), Math.max(0, colors.length - 2));
    return colors.length === 1 ? colors[0] : blend(colors[lower + 1], colors[lower], place - lower);
}

/*
 * [low, middle, high] over min..max with the middle colour at `midpoint`. The same distance from the midpoint
 * has the same strength on both sides, so a small loss never looks as strong as a large gain.
 */
function around(colors, midpoint, min, max) {
    const reach = Math.max(Math.abs(min - midpoint), Math.abs(max - midpoint)) || 1;
    return Array.from({ length: STEPS + 1 }, (_, i) => colorAt(colors, 0.5 + (min + ((max - min) * i) / STEPS - midpoint) / (2 * reach)));
}

// ECharts reads a minimum above the maximum as the same range
const ascending = ({ min, max }) => (min > max ? [max, min] : [min, max]);

// the colours of a visualMap or of a theme's visualMap part, from low to high: inRange, or ECharts' older "color", high first
export function rangeColors(visualMap) {
    const range = visualMap && visualMap.inRange && visualMap.inRange.color;
    if (Array.isArray(range)) return range;
    return visualMap && Array.isArray(visualMap.color) ? [...visualMap.color].reverse() : undefined;
}

// a scale with a neutral middle was asked for
export const hasMiddle = ({ colorScale, colorScaleMidpoint }) => (colorScale ? String(colorScale).toLowerCase() !== "blue" : Number.isFinite(colorScaleMidpoint));

// the colours -ColorScale and -ColorScaleMidpoint ask for over a visualMap's range, or undefined without them
function askedColors({ colorScale, colorScaleMidpoint }, visualMap, colors) {
    // PSU sends a number that is not finite (0/0) as text; the command warned about it
    const midpoint = Number.isFinite(colorScaleMidpoint) ? colorScaleMidpoint : undefined;
    if (!colorScale && midpoint === undefined) return undefined;
    // a midpoint without a scale: the page's own colours where it sets them, else blue to red
    const named = colorScale ? colors.scales[String(colorScale).toLowerCase()] : colors.midpointScale;
    // one colour from light to strong has no middle
    return midpoint === undefined || named === colors.scales.blue ? named : around(named, midpoint, ...ascending(visualMap));
}

/*
 * The option with the colours the chart asks for, over the range it ends up with: -Options may set another
 * one. Colours in -Options stay. colors: themes.js chartColors.
 */
export function withColorScale(option, props, colors) {
    const maps = Array.isArray(option.visualMap) ? option.visualMap : [option.visualMap];
    const color = maps[0] && !(maps[0].inRange && maps[0].inRange.color) && !maps[0].color ? askedColors(props, maps[0], colors) : undefined;
    if (!color) return option;
    const colored = { ...maps[0], inRange: { ...maps[0].inRange, color } };
    return { ...option, visualMap: Array.isArray(option.visualMap) ? [colored, ...maps.slice(1)] : colored };
}

/*
 * value => the fill of a cell, for the text on it. undefined where this cannot tell the fill: a scale in
 * steps, one that also changes the opacity or the lightness, or colours by name. ECharts then picks the text
 * colour from the fill it draws.
 */
export function cellFill(visualMap, themeScale) {
    if (!visualMap || visualMap.type === "piecewise" || visualMap.pieces || visualMap.categories) return undefined;
    if (Object.keys(visualMap.inRange || {}).some((key) => key !== "color")) return undefined;
    const colors = rangeColors(visualMap) || themeScale;
    const [min, max] = ascending(visualMap);
    if (!Array.isArray(colors) || !colors.length || !colors.every(parseColor) || typeof min !== "number" || typeof max !== "number") return undefined;
    // one value only: ECharts draws it in the middle of the scale
    return (value) => (typeof value === "number" ? colorAt(colors, max > min ? (value - min) / (max - min) : 0.5) : undefined);
}
