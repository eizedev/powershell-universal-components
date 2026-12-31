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
    if (range) return [range].flat();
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
    return midpoint === undefined || named === colors.scales.blue || !ascending(visualMap).every(Number.isFinite) ? named : around(named, midpoint, ...ascending(visualMap));
}

// inRange with its opacity as one of the colour: ECharts would fade the text with the cell
export function fadeColors({ opacity, ...range }) {
    return opacity === undefined ? range : { colorAlpha: opacity, ...range };
}

/*
 * The first visualMap of a finished option (-Options is merged in, and may set another range) with the
 * colours the chart asks for. Colours in -Options stay. colors: themes.js chartColors.
 */
function finishedScale(visualMap, props, colors) {
    const color = rangeColors(visualMap) ? undefined : askedColors(props, visualMap, colors);
    const range = fadeColors({ ...visualMap.inRange, ...(color && { color }) });
    return { ...visualMap, ...(Object.keys(range).length && { inRange: range }) };
}

// a finished heatmap or calendar option with its colour scale. built: the visualMap before -Options, whose list replaces it
export function withColorScale(option, props, colors, built) {
    const maps = [option.visualMap].flat();
    if (!maps[0]) return option;
    const { min, max } = built || {};
    const scale = finishedScale({ min, max, ...maps[0] }, props, colors);
    return { ...option, visualMap: Array.isArray(option.visualMap) ? [scale, ...maps.slice(1)] : scale };
}
