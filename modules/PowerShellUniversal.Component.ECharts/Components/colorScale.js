import { color as colorTool } from "echarts/core";
import { blend } from "./contrast.js";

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

// ECharts reads a minimum above the maximum as the same range, and numbers given as text
const ascending = ({ min, max }) => [Number(min), Number(max)].sort((a, b) => a - b);

// the colours of a visualMap or of a theme's visualMap part, from low to high: inRange, or ECharts' older "color", high first
export function rangeColors(visualMap) {
    const range = visualMap && visualMap.inRange && visualMap.inRange.color;
    if (Array.isArray(range)) return range;
    return visualMap && Array.isArray(visualMap.color) ? [...visualMap.color].reverse() : undefined;
}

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

// a scale in steps: each of its pieces has one colour
const isStepped = (visualMap) => Boolean(visualMap.type === "piecewise" || visualMap.pieces || visualMap.categories);

// an odd number of colours has one in the middle: a grey one would look like the stripes behind a cell without a value
const hasMiddle = (colors) => Array.isArray(colors) && colors.length > 2 && colors.length % 2 === 1;

/*
 * The first visualMap of a finished option (-Options is merged in, and may set another range) with the
 * colours the chart asks for. Colours in -Options stay. A value the reader leaves out with the handles goes
 * with its text, whose colour is chosen for the cell; the bar outside the handles stays. Where -Options or the
 * theme says how such values look, that stays. colors: themes.js chartColors.
 */
function finishedScale(visualMap, props, colors) {
    const color = rangeColors(visualMap) ? undefined : askedColors(props, visualMap, colors);
    const own = visualMap.outOfRange || (colors.themeScale && colors.themeScale.outOfRange) || isStepped(visualMap);
    return {
        ...visualMap,
        ...(color && { inRange: { ...visualMap.inRange, color } }),
        ...(!own && { outOfRange: { opacity: 0 }, controller: { outOfRange: { opacity: 1, color: colors.axis }, ...visualMap.controller } })
    };
}

// a finished heatmap or calendar option with its colour scale, and stripes behind the cells where they cannot be mistaken
export function withColorScale(option, props, colors) {
    const maps = [option.visualMap].flat();
    if (!maps[0]) return option;
    const scale = finishedScale(maps[0], props, colors);
    const striped = (axis) => axis && { ...axis, splitArea: { show: !hasMiddle(rangeColors(scale) || colors.scale), ...axis.splitArea } };
    const axes = option.xAxis && option.yAxis ? Object.fromEntries(["xAxis", "yAxis"].map((k) => [k, Array.isArray(option[k]) ? option[k].map(striped) : striped(option[k])])) : {};
    return { ...option, ...axes, visualMap: Array.isArray(option.visualMap) ? [scale, ...maps.slice(1)] : scale };
}

// a visualMap's number or pair of numbers (opacity, lightness ...) at a share of the scale; undefined when it has none
const numberAt = (range, share) => (Array.isArray(range) ? range[0] + (range.at(-1) - range[0]) * share : range);

/*
 * value => the colour a cell has on the page: the scale's, with its opacity over `background`. seriesColor: what
 * ECharts draws where the scale changes only something else, such as the opacity. theme: themes.js chartColors. undefined where the fill is not one of the scale's colours (steps, or an own look for the values
 * outside the handles) or a colour cannot be read; ECharts then picks the text colour from the fill it draws.
 */
export function cellFill(visualMap, theme, seriesColor, background) {
    if (!visualMap || isStepped(visualMap)) return undefined;
    const themed = theme.themeScale || {};
    const range = { ...themed.inRange, ...visualMap.inRange };
    const colors = rangeColors(visualMap) || rangeColors(themed) || (Object.keys(range).length ? [seriesColor] : theme.scale);
    const [min, max] = ascending(visualMap);
    const hidden = visualMap.outOfRange && visualMap.outOfRange.opacity === 0;
    if (!hidden || !Array.isArray(colors) || !colors.length || !colors.every((c) => colorTool.parse(c)) || !Number.isFinite(min) || !Number.isFinite(max)) return undefined;
    return (value) => {
        if (typeof value !== "number") return undefined;
        // one value only: ECharts draws it in the middle of the scale
        const share = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0.5;
        const mixed = colors.length > 1 ? colorTool.lerp(share, colors) : colors[0];
        const [hue, saturation, lightness, alpha] = ["colorHue", "colorSaturation", "colorLightness", "colorAlpha"].map((key) => numberAt(range[key], share));
        const toned = colorTool.modifyHSL(mixed, hue, saturation, lightness);
        const [r, g, b, a] = colorTool.parse(alpha === undefined ? toned : colorTool.modifyAlpha(toned, alpha));
        return blend(colorTool.stringify([r, g, b], "rgb"), background, a * (numberAt(range.opacity, share) ?? 1));
    };
}
