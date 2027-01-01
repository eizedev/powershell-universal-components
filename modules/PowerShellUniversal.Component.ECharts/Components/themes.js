import { parseFontSize, parseLength } from "./fonts.js";
import { FILL_TEXT } from "./fillText.js";
import { RADII, SPACES } from "./look.js";
import { CHART_TOKENS, FONT_SIZE_TOKEN, SIZE_TOKENS, SERIES_TOKENS, STYLE_TOKENS, TOKEN_NAMES } from "../../../shared/js/chartTokens.js";
import { isColor } from "../../../shared/js/colorMap.js";
import { contrastRatio, parseColor, textOn } from "./contrast.js";
import { fadeColors, rangeColors } from "./colorScale.js";

/*
 * ECharts themes that sit on PSU's page: transparent background, text and lines in the colours of
 * the current mode. ECharts' own "dark" theme paints a dark grey background box that does not match
 * PSU's black dark mode, so both modes are defined here.
 *
 * A corporate design comes in two ways, both optional: CSS custom properties (a PSU app stylesheet sets
 * them, for all charts or for one by its class, per mode with [data-theme="dark"]; useChartTokens.js reads
 * them), and an ECharts theme object per mode
 * (-LightTheme/-DarkTheme, e.g. the JSON the ECharts theme builder downloads), merged last.
 */

// the same in both modes: text on fills (the darker and the lighter choice, contrast.js), the shade behind
// bands, mark areas and axis breaks, and how much the ground behind a text in the drawing covers (shared/css/base-values.css)
const BOTH = { groundOpacity: 0.75, fillTextDark: FILL_TEXT.dark, fillTextLight: FILL_TEXT.light, shade: "rgba(128,128,128,0.14)", shadeBorder: "rgba(128,128,128,0.35)" };
/*
 * palette: the row of colours all modules share (shared/css/base-values.css, in its order; a test compares them).
 * rise and fall: good and bad, for waterfall steps. scales (-ColorScale): blue from few to many, which the
 * charts take by default, and two that part at a middle colour. On a dark page few is dark and many is light.
 */
const LIGHT = {
    ...BOTH, text: "rgba(0, 0, 0, 0.87)", muted: "rgba(0, 0, 0, 0.62)", axis: "#c4c4c4", split: "#eaecef", tooltip: "#ffffff", tooltipBorder: "#e0e0e0", accent: "#176bc4", error: "#c62828", rise: "#157554", fall: "#c62828",
    palette: ["#1771be", "#d97d00", "#00a781", "#b83186", "#933428", "#492599", "#b280d0", "#817443", "#245f4b", "#688ca0", "#74347a", "#979653"],
    scales: { blue: ["#e6eff8", "#8bb8de", "#1771be", "#0c3a63"], blueorange: ["#1771be", "#e4e6e9", "#d97d00"], bluered: ["#1771be", "#e4e6e9", "#c8372d"] }
};
const DARK = {
    ...BOTH, text: "rgba(255, 255, 255, 0.87)", muted: "rgba(255, 255, 255, 0.64)", axis: "#535353", split: "#2a2a2a", tooltip: "#2a2a2a", tooltipBorder: "#535353", accent: "#90caf9", error: "#ef9a9a", rise: "#31bf6a", fall: "#e53935",
    palette: ["#71b7ff", "#ffbc82", "#2dac88", "#f881c4", "#da6134", "#8a74e5", "#e4c7f7", "#c2a300", "#49e9b8", "#688ca0", "#bf7bc5", "#8a8a57"],
    scales: { blue: ["#24303c", "#2f5f8c", "#4c93d6", "#a9d3ff"], blueorange: ["#4c93d6", "#3a3d42", "#f09a3e"], bluered: ["#4c93d6", "#3a3d42", "#e8605a"] }
};

// sizes where the page sets no --psu-chart-* size token (shared/js/chartTokens.js): facetTitleGap is
// the room in px between a -Facet cell's title and the top label of its value axis; endNameShare the
// most of the chart's width an x axis name at the end of the axis takes, as a share (layout.js capEndName)
export const SIZES = Object.freeze({ facetTitleGap: 6, endNameShare: 0.3 });
const MAX_LENGTH = 64;
// the sizes given as a percentage of the chart's width; the others are lengths
const SHARES = new Set(["endNameShare"]);

// a percentage from 0 to 100 (30%) as a share (0.3); anything else is ignored
function parseShare(value) {
    const m = /^\s*(\d*\.?\d+)\s*%\s*$/.exec(String(value ?? ""));
    return m && Number(m[1]) <= 100 ? Number(m[1]) / 100 : undefined;
}

// the lines -Trend adds (trend.js) without --psu-chart-trend-*: dashed, 1.5 px, no colour of their own
// (a moving average takes its series' colour, a linear trend a palette colour)
export const TREND_STYLE = Object.freeze({ width: 1.5, dash: "dashed", color: undefined });

// -Type pareto (pareto.js) without --psu-chart-pareto-*: the cumulative share line in the text colour,
// its reference line dashed in the muted colour (never a series colour), the bars after it at half opacity
export const PARETO_STYLE = Object.freeze({ lineWidth: 2, lineDash: "solid", symbolSize: 6, thresholdWidth: 1, thresholdDash: "dashed", dimOpacity: 0.5 });

// the dash tokens, -TrendStyle Dash and -ParetoStyle LineDash/ThresholdDash: a line type of ECharts, or dash and gap lengths in px ("6 3")
export function parseDash(value) {
    const v = String(value || "").trim().toLowerCase();
    if (v === "solid" || v === "dashed" || v === "dotted") return v;
    // each length a plain number, at least one of them more than 0 (ConvertTo-UDEChartStyle.ps1 the same)
    const parts = v.split(/[\s,]+/);
    return v && parts.every((x) => /^\d+(\.\d+)?$/.test(x)) && parts.some((x) => parseFloat(x) > 0) ? parts.map(parseFloat) : undefined;
}

// the width tokens and the Width keys of -TrendStyle and -ParetoStyle: a length (fonts.js parseLength,
// rem and em against the root font size), more than 0 and up to 20 px
export function parseWidth(value, rootPx = 16) {
    const w = parseLength(value, rootPx, 0, 20);
    return w > 0 ? w : undefined;
}

// --psu-chart-pareto-symbol-size and -ParetoStyle SymbolSize: as a width, up to 40 px
function parseSize(value, rootPx = 16) {
    const n = parseLength(value, rootPx, 0, 40);
    return n > 0 ? n : undefined;
}

const color = (v) => (typeof v === "string" && isColor(v.trim()) ? v.trim() : undefined);
// a plain decimal from 0 to 1 ("0.3", ".5", "1"); no sign, exponent or hex (ConvertTo-UDEChartStyle.ps1 the same)
const opacity = (v) => {
    const text = String(v ?? "").trim();
    return /^(\d+\.?\d*|\.\d+)$/.test(text) && Number(text) <= 1 ? Number(text) : undefined;
};

// how each style token's value is read, per group and key of shared/js/chartTokens.js STYLE_TOKENS;
// a chart's own style parameter (-TrendStyle, -ParetoStyle) is read the same way; a test checks
// that every key has its parser
export const STYLE_PARSERS = Object.freeze({
    trend: { color, width: parseWidth, dash: parseDash },
    pareto: {
        lineColor: color,
        lineWidth: parseWidth,
        lineDash: parseDash,
        symbolSize: parseSize,
        thresholdColor: color,
        thresholdWidth: parseWidth,
        thresholdDash: parseDash,
        dimOpacity: opacity
    }
});

/*
 * The valid values of one style group, each only when given: `values` maps the group's keys (as
 * STYLE_TOKENS names them) to raw values, from the chart's tokens or a chart's own parameter; rootPx is
 * the page's root font size for rem and em. Keys the group does not have are ignored.
 */
export function styleValues(group, values, rootPx = 16) {
    const set = {};
    if (!values || typeof values !== "object") return set;
    for (const [key, parse] of Object.entries(STYLE_PARSERS[group])) {
        const value = values[key] === undefined || values[key] === null ? undefined : parse(values[key], rootPx);
        if (value !== undefined) set[key] = value;
    }
    return set;
}

// the valid --psu-chart-trend-* values of the chart ({ color, width, dash }, each only when set): the
// trend lines keep TREND_STYLE, and what -Options gave them, for the others (trendStyle.js)
export function trendStyle(tokens) {
    return { ...(tokens.trend || {}) };
}

// the valid --psu-chart-pareto-* values of the chart, each only when set; the others keep PARETO_STYLE
// and the theme's text and muted colours (pareto.js stylePareto)
export function paretoStyle(tokens) {
    return { ...(tokens.pareto || {}) };
}

// the CSS custom properties of shared/js/chartTokens.js, each valid value only; read("font-size") is the page's
// root font size, which rem and em count against
export function readCssTokens(read) {
    const out = {};
    for (const [key, name] of Object.entries(CHART_TOKENS)) {
        const v = read(name);
        const valid = v && key === "groundOpacity" ? opacity(v) : v;
        if (valid || valid === 0) out[key] = valid;
    }
    // --psu-chart-N replaces the N-th series colour only; positions without a property keep theirs
    const palette = [];
    SERIES_TOKENS.forEach((name, i) => {
        const v = read(name);
        if (v) palette[i] = v;
    });
    if (palette.length) out.palette = palette;
    // --psu-chart-font-size: the base text size of every chart (see fonts.js)
    const rootPx = parseFloat(read("font-size")) || 16;
    const fontSize = parseFontSize(read(FONT_SIZE_TOKEN), rootPx);
    if (fontSize) out.fontSize = fontSize;
    for (const [key, name] of Object.entries(SIZE_TOKENS)) {
        const v = SHARES.has(key) ? parseShare(read(name)) : parseLength(read(name), rootPx, 0, MAX_LENGTH);
        if (v !== undefined) out[key] = v;
    }
    // the style tokens of single chart elements (-Trend lines, -Type pareto)
    for (const [group, names] of Object.entries(STYLE_TOKENS)) {
        const set = styleValues(group, Object.fromEntries(Object.entries(names).map(([key, name]) => [key, read(name)])), rootPx);
        if (Object.keys(set).length) out[group] = set;
    }
    return out;
}

// the lengths of SIZES, each as the chart's tokens set it or its default
export function chartSizes(tokens) {
    return Object.fromEntries(Object.entries(SIZES).map(([key, v]) => [key, tokens[key] ?? v]));
}

// what readCssTokens reads for one element, as text: two texts are equal when nothing changed
export function tokenText(element) {
    const style = getComputedStyle(element);
    const values = TOKEN_NAMES.map((name) => [name, style.getPropertyValue(name).trim()]).filter(([, value]) => value);
    return JSON.stringify(Object.fromEntries([...values, ["font-size", `${rootFontSize()}px`]]));
}

// the page's root font size in px, for rem and em in a chart's own style values (-TrendStyle, -ParetoStyle)
export function rootFontSize() {
    if (typeof document === "undefined") return 16;
    return parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
}

// objects merge key by key, everything else (arrays such as a palette) replaces
function deepMerge(base, over) {
    if (!over || typeof over !== "object" || Array.isArray(over)) return over === undefined ? base : over;
    const out = { ...(base && typeof base === "object" && !Array.isArray(base) ? base : {}) };
    for (const [k, v] of Object.entries(over)) {
        if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
        out[k] = v && typeof v === "object" && !Array.isArray(v) ? deepMerge(out[k], v) : v;
    }
    return out;
}

function hash(text) {
    let h = 5381;
    for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
    return h.toString(36);
}

function themeFor(c, psu) {
    // a text colour from the corporate stylesheet wins over the one PSU computed for the page
    const text = c.textToken || (psu && psu.text) || c.text;
    // splitArea: ECharts' default greys glare on a dark page
    const axis = { axisLine: { lineStyle: { color: c.axis } }, axisTick: { lineStyle: { color: c.axis } }, axisLabel: { color: c.muted }, splitLine: { lineStyle: { color: c.split } }, splitArea: { areaStyle: { color: ["transparent", c.split] } }, nameTextStyle: { color: c.muted } };
    return {
        color: c.palette,
        // the cells of a heatmap or calendar without colours of its own; a theme's visualMap colours win
        gradientColor: c.scale,
        backgroundColor: "transparent",
        textStyle: { color: text, fontFamily: psu && psu.fontFamily ? psu.fontFamily : undefined },
        title: { textStyle: { color: text }, subtextStyle: { color: c.muted } },
        legend: { textStyle: { color: text }, pageTextStyle: { color: c.muted } },
        tooltip: { backgroundColor: c.tooltip, borderColor: c.tooltipBorder, textStyle: { color: text } },
        categoryAxis: axis,
        valueAxis: axis,
        timeAxis: axis,
        logAxis: axis,
        // parallel axes and the theme river's single axis are themed separately from the grid axes
        parallelAxis: { ...axis, nameTextStyle: { color: text }, areaSelectStyle: { color: c.accent, borderColor: c.accent, opacity: 0.25 } },
        singleAxis: axis,
        // the button name shown on hover: page text on a contrasting chip, icon in the accent colour
        toolbox: {
            iconStyle: { borderColor: c.muted },
            emphasis: { iconStyle: { borderColor: c.accent, textFill: text, textBackgroundColor: c.tooltip, textPadding: [SPACES.hairline, SPACES.tight], textBorderRadius: RADII.small, textPosition: "bottom" } }
        },
        dataZoom: { textStyle: { color: c.muted }, borderColor: c.axis },
        visualMap: { textStyle: { color: text } },
        calendar: { dayLabel: { color: c.muted }, monthLabel: { color: c.muted }, yearLabel: { color: c.muted }, itemStyle: { color: "transparent", borderColor: c.split }, splitLine: { lineStyle: { color: c.axis } } },
        // a line's label lies over bars and other lines: its ground keeps it readable and lets their values show through
        markLine: { label: { color: text, backgroundColor: groundUnder(text, c.tooltip, c.groundOpacity), padding: [SPACES.hairline, SPACES.half], borderRadius: RADII.small } },
        markArea: { label: { color: text } },
        // labels outside a shape take the page's text colour, without the light outline ECharts draws
        pie: { label: { color: text, textBorderWidth: 0 } },
        funnel: { label: { textBorderWidth: 0 } },
        bar: { label: { color: text, textBorderWidth: 0 } },
        line: { label: { color: text, textBorderWidth: 0 }, endLabel: { color: text, textBorderWidth: 0 } },
        scatter: { label: { color: text, textBorderWidth: 0 } },
        sankey: { label: { color: text, textBorderWidth: 0 } },
        graph: { label: { color: text, textBorderWidth: 0 }, edgeLabel: { color: c.muted, textBorderWidth: 0 }, lineStyle: { color: c.muted } },
        tree: { label: { color: text, textBorderWidth: 0 }, lineStyle: { color: c.axis }, itemStyle: { borderColor: c.accent } },
        chord: { label: { color: text, textBorderWidth: 0 } },
        matrix: { x: { label: { color: text }, itemStyle: { borderColor: c.axis } }, y: { label: { color: text }, itemStyle: { borderColor: c.axis } }, body: { label: { color: text }, itemStyle: { borderColor: c.split } }, backgroundStyle: { borderColor: c.axis } },
        sunburst: { label: { textBorderWidth: 0 } },
        gauge: { axisLabel: { color: c.muted }, detail: { color: text }, title: { color: c.muted }, splitLine: { lineStyle: { color: c.muted } }, axisTick: { lineStyle: { color: c.muted } } },
        // ECharts fills boxplot boxes white, which glares on a dark page
        boxplot: { itemStyle: { color: c.tooltip, borderWidth: 1.5 } },
        // no colour: it goes by the cell (layout.js cellLabels), or ECharts picks it from the cell
        heatmap: { label: { textBorderWidth: 0 } },
        // ECharts' radar fills its rings with light greys that glare on a dark page
        radar: { axisName: { color: c.muted }, axisLine: { lineStyle: { color: c.axis } }, splitLine: { lineStyle: { color: c.axis } }, splitArea: { areaStyle: { color: ["transparent", c.split] } } },
        // gaps and header bars between treemap tiles in the page colour, not white
        treemap: { label: { textBorderWidth: 0 }, upperLabel: { color: text, textBorderWidth: 0 }, itemStyle: { borderColor: c.tooltip }, breadcrumb: { itemStyle: { color: c.split, textStyle: { color: text } } } }
    };
}

/*
 * The colours of a mode: the defaults above with the chart's tokens over them. The chart builders and
 * the layout read the ones an ECharts theme cannot carry (text on fills, waterfall steps, shades) from
 * here, and EChart.jsx the palette and text colour of the labels on fills. The full-screen background
 * follows the page's own background unless a token sets it; the text a token, else PSU's page text.
 * Of -LightTheme/-DarkTheme (`custom`), the palette and the text colour win over the tokens', as in
 * the theme. fontFamily: the font the texts are drawn in, to measure them before (textWidth.js).
 */
export function chartColors(mode, psuTheme, custom, tokens = {}) {
    const base = mode === "dark" ? DARK : LIGHT;
    const palette = tokens.palette
        ? Array.from({ length: Math.max(base.palette.length, tokens.palette.length) }, (_, i) => tokens.palette[i] || base.palette[i % base.palette.length])
        : base.palette;
    const fullscreenBackground = tokens.fullscreenBackground || pageBackground(psuTheme, mode);
    const own = custom && Array.isArray(custom.color) && custom.color.length ? custom.color : palette;
    const customText = custom && custom.textStyle && custom.textStyle.color;
    const text = customText || tokens.text || (psuTheme && psuTheme.text) || base.text;
    return { ...base, ...themeTokens(tokens), ...scalesOf(base.scales, custom, tokens), cellText: custom?.heatmap?.label?.color, palette: own, text, textToken: tokens.text, fullscreenBackground, fontFamily: custom?.textStyle?.fontFamily || psuTheme?.fontFamily };
}

// the contrast small text needs with what it stands on (WCAG 2, AA)
const READABLE = 4.5;
// the CSS names that can vanish on a surface; parseColor reads no names
const NAMED = { white: FILL_TEXT.light, black: FILL_TEXT.dark };

// the ground of a label in `text`, which lets what lies under it show through: the surface's colour, or a dark or
// light one where the text would not stand out on that
export function groundUnder(text, surface, opacity) {
    const ink = NAMED[String(text).toLowerCase()] ?? text;
    const [own, below] = [parseColor(ink), parseColor(surface)];
    const ground = below && (!own || contrastRatio(own, below) >= READABLE) ? below : parseColor(textOn(ink));
    if (!ground) return "transparent";
    return `rgba(${ground.join(",")},${opacity})`;
}

// the visualMap of -LightTheme/-DarkTheme as the charts draw it
function drawnScale(custom) {
    const visualMap = custom?.visualMap;
    return visualMap?.inRange ? { ...visualMap, inRange: fadeColors(visualMap.inRange) } : visualMap;
}

/*
 * scale: the default colours of a heatmap's cells, from -LightTheme/-DarkTheme, else --psu-chart-scale-low,
 * -mid and -high, else blue. midpointScale: the colours around -ColorScaleMidpoint without -ColorScale, from
 * the same places, else blue to red.
 * A token the mixing cannot read (a CSS name) counts as not set.
 */
function scalesOf(scales, custom, tokens) {
    const [low, mid, high] = [tokens.scaleLow, tokens.scaleMid, tokens.scaleHigh].map((v) => (parseColor(v) ? v : undefined));
    const own = low || mid || high ? [low || scales.blue[0], mid, high || scales.blue.at(-1)].filter(Boolean) : scales.blue;
    const themed = custom && (rangeColors(custom.visualMap) || custom.gradientColor);
    if (Array.isArray(themed)) return { scale: themed, midpointScale: themed.every(parseColor) ? themed : scales.bluered };
    return { scale: own, midpointScale: [low, mid, high].map((v, i) => v || scales.bluered[i]) };
}

/*
 * Registers the theme for a mode and returns its name: psu-light / psu-dark, or a name per
 * corporate variant (tokens and custom theme hashed), re-registered when PSU's colours change.
 */
export function themeObject(mode, psuTheme, custom, tokens = {}) {
    const colors = chartColors(mode, psuTheme, undefined, tokens);
    const theme = themeFor(colors, psuTheme);
    if (!custom || typeof custom !== "object") return theme;
    const visualMap = drawnScale(custom);
    const merged = deepMerge(theme, visualMap ? { ...custom, visualMap } : custom);
    const own = custom.markLine?.label;
    if (own?.color && own.backgroundColor === undefined) merged.markLine.label.backgroundColor = groundUnder(own.color, merged.tooltip.backgroundColor, colors.groundOpacity);
    return merged;
}

// the tokens the theme is made of: colours and font size; the style groups (STYLE_TOKENS) style series
function themeTokens(tokens) {
    return Object.fromEntries(Object.entries(tokens).filter(([key]) => !(key in STYLE_TOKENS)));
}

// the page behind the transparent chart, which full screen paints unless --psu-chart-fullscreen-background is set
export function pageBackground(psuTheme, mode) {
    return (psuTheme && psuTheme.background) || (mode === "dark" ? "#121212" : "#fff");
}

/*
 * What a chart is drawn with (EChart.jsx): the theme object of the mode, the chart's
 * tokens it was made from, the colours of the mode (chartColors), the root font size (rem and em), and
 * the background labels on translucent fills are read on: the card the chart sits on, the full-screen
 * background in full screen.
 */
export function drawnTheme(mode, psuTheme, custom, tokens = {}, full = false) {
    const colors = chartColors(mode, psuTheme, custom, tokens);
    const background = full ? colors.fullscreenBackground : (psuTheme && psuTheme.surface) || pageBackground(psuTheme, mode);
    return { theme: themeObject(mode, psuTheme, custom, tokens), tokens, colors, rootPx: rootFontSize(), background };
}

export function ensureTheme(echarts, mode, psuTheme, custom, tokens = {}) {
    const own = themeTokens(tokens);
    const variant = (custom && typeof custom === "object") || Object.keys(own).length ? `-${hash(JSON.stringify([own, custom || null]))}` : "";
    const name = `psu-${mode === "dark" ? "dark" : "light"}${variant}`;
    echarts.registerTheme(name, themeObject(mode, psuTheme, custom, tokens));
    return name;
}
