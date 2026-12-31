import { FONT_SIZES } from "./look.js";

/*
 * Text sizes of a chart, by the job of each text (look.js FONT_SIZES). --psu-chart-font-size is the app's text
 * size; every text grows or shrinks with it. What the app sets for one text, in -Options or in
 * -LightTheme/-DarkTheme, stays.
 */

// the size of most texts in a chart, and of its title, at the default text size
export const BASE_FONT = FONT_SIZES.small;
const MIN_FONT = 8;
const MAX_FONT = 32;

export const TITLE = FONT_SIZES.title;
const AXES = ["xAxis", "yAxis", "radiusAxis", "angleAxis", "singleAxis", "parallelAxis"];
const SERIES_LABELS = ["label", "endLabel", "edgeLabel", "upperLabel"];
// series whose labels ECharts gives a size of its own when the option has none
const OWN_LABELS = new Set(["sankey", "treemap", "sunburst", "tree", "graph", "chord", "funnel", "pie"]);
// charts that place their names close to each other: smaller text on a phone
const DENSE = new Set(["heatmap", "gauge", "sunburst", "chord", "parallel", "tree", "treemap", "radar", "sankey"]);

/*
 * A length an app stylesheet asks for, in px: px or a bare number, rem/em against the root's font
 * size. Anything else, or a length outside min ... max px, is ignored.
 */
export function parseLength(value, rootPx, min, max) {
    const m = /^\s*(\d+(?:\.\d+)?)\s*(px|rem|em)?\s*$/i.exec(String(value ?? ""));
    if (!m) return undefined;
    const n = Number(m[1]) * (m[2] && m[2].toLowerCase() !== "px" ? rootPx : 1);
    return n >= min && n <= max ? n : undefined;
}

// the base text size an app stylesheet asks for (8 ... 32 px)
export function parseFontSize(value, rootPx = 16) {
    return parseLength(value, rootPx, MIN_FONT, MAX_FONT);
}

function isPlainObject(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
}

function list(v) {
    return v === undefined || v === null ? [] : Array.isArray(v) ? v : [v];
}

// a copy with every numeric fontSize and lineHeight multiplied; arrays of plain values (data) are kept
function scaled(value, factor) {
    if (Array.isArray(value)) {
        return value.some((v) => isPlainObject(v) || Array.isArray(v)) ? value.map((v) => scaled(v, factor)) : value;
    }
    if (!isPlainObject(value)) return value;
    const out = {};
    for (const [k, v] of Object.entries(value)) {
        out[k] = (k === "fontSize" || k === "lineHeight") && typeof v === "number" ? Math.round(v * factor * 10) / 10 : scaled(v, factor);
    }
    return out;
}

function mapList(v, fn) {
    if (v === undefined || v === null) return v;
    return Array.isArray(v) ? v.map(fn) : fn(v);
}

// `obj` with a size for its part `key`, unless the app gave one: in the option, or in its theme (`themed`)
function filled(obj, key, size, themed) {
    if (!isPlainObject(obj)) return obj;
    const part = isPlainObject(obj[key]) ? obj[key] : {};
    return part.fontSize === undefined ? { ...obj, [key]: { ...part, fontSize: themed?.[key]?.fontSize ?? size } } : obj;
}

/*
 * The text sizes of a chart in px. narrow: it is at or below its narrow width; size: the app's text size;
 * dense: it places its names close to each other.
 */
export function textSizes(narrow, size, dense = false) {
    const factor = size > 0 ? size / FONT_SIZES.normal : 1;
    const pick = (wide, small) => Math.round((narrow ? small : wide) * factor * 10) / 10;
    const { normal, small, title, titleNarrow, figure, figureNarrow } = FONT_SIZES;
    return {
        text: pick(small, FONT_SIZES.narrow),
        plot: pick(small, dense ? FONT_SIZES.dense : FONT_SIZES.narrow),
        title: pick(title, titleNarrow),
        figure: pick(figure, figureNarrow),
        tooltip: pick(normal, normal)
    };
}

const isDense = (option) => Boolean(option.matrix || option.radar || DENSE.has(list(option.series)[0]?.type));

function sizedSeries(s, sizes, theme) {
    if (!isPlainObject(s)) return s;
    const themed = theme[s.type];
    let out = s;
    // the values in a heatmap's cells go by the cell (cellText.js)
    const labels = s.type === "heatmap" ? [] : SERIES_LABELS;
    for (const key of labels) if (isPlainObject(s[key]) || (key === "label" && OWN_LABELS.has(s.type))) out = filled(out, key, sizes.plot, themed);
    if (s.type === "heatmap" && themed?.label?.fontSize) out = filled(out, "label", undefined, themed);
    if (s.type === "gauge") {
        out = filled(filled(filled(out, "axisLabel", sizes.plot, themed), "detail", sizes.figure, themed), "title", sizes.plot, themed);
    }
    for (const mark of ["markPoint", "markLine", "markArea"]) if (isPlainObject(out[mark])) out = { ...out, [mark]: filled(out[mark], "label", sizes.plot, theme[mark]) };
    return out;
}

/** The one text size an app set for the whole chart, in -Options or its theme. */
export const wholeSize = (option, theme) => option?.textStyle?.fontSize ?? theme?.textStyle?.fontSize;

/*
 * The option with a size for every text. narrow: the chart is at or below its narrow width (responsive.js);
 * size: the app's text size in px (--psu-chart-font-size); theme: the app's own ECharts theme for the mode.
 */
export function sizeText(option, { narrow = false, size, theme } = {}) {
    if (!option) return option;
    const factor = size > 0 ? size / FONT_SIZES.normal : 1;
    const own = isPlainObject(theme) ? theme : {};
    const o = factor === 1 ? { ...option } : scaled(option, factor);
    const sizes = textSizes(narrow, size, isDense(o));
    // one size the app set for the whole chart goes for all its texts but titles and the values of a gauge
    const whole = wholeSize(o, own);
    if (whole > 0) Object.assign(sizes, { text: whole, plot: whole });
    o.textStyle = filled(o, "textStyle", sizes.plot, own).textStyle;
    // the titles of -Facet cells come after the chart's own, and are text
    const titles = o.facetLayout ? (o.facetLayout.title ? 1 : 0) : Infinity;
    let place = 0;
    o.title = mapList(o.title, (t) => filled(filled(t, "textStyle", place++ < titles ? sizes.title : sizes.plot, own.title), "subtextStyle", sizes.text, own.title));
    o.legend = mapList(o.legend, (l) => filled(filled(l, "textStyle", sizes.text, own.legend), "pageTextStyle", sizes.text, own.legend));
    if (o.tooltip) o.tooltip = mapList(o.tooltip, (t) => filled(t, "textStyle", sizes.tooltip, own.tooltip));
    for (const key of ["visualMap", "dataZoom"]) o[key] = mapList(o[key], (part) => filled(part, "textStyle", sizes.text, own[key]));
    for (const axis of AXES) {
        const themed = (a) => own[`${a.type ?? "category"}Axis`] ?? own[axis];
        o[axis] = mapList(o[axis], (a) => (isPlainObject(a) ? filled(filled(a, "axisLabel", sizes.plot, themed(a)), "nameTextStyle", sizes.plot, themed(a)) : a));
    }
    if (isPlainObject(o.matrix)) {
        const side = (key) => (isPlainObject(o.matrix[key]) ? { [key]: filled(o.matrix[key], "label", sizes.plot, own.matrix?.[key]) } : {});
        o.matrix = { ...o.matrix, ...side("x"), ...side("y") };
    }
    o.radar = mapList(o.radar, (r) => filled(r, "axisName", sizes.plot, own.radar));
    o.calendar = mapList(o.calendar, (c) => filled(c, "yearLabel", sizes.title, own.calendar));
    o.series = mapList(o.series, (s) => sizedSeries(s, sizes, own));
    for (const key of Object.keys(o)) if (o[key] === undefined) delete o[key];
    return o;
}
