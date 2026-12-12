import { parseFontSize } from "./fonts.js";
import { CHART_TOKENS, FONT_SIZE_TOKEN, SERIES_TOKENS, TREND_TOKENS } from "../../../shared/js/chartTokens.js";
import { isColor } from "./colormap.js";

/*
 * ECharts themes that sit on PSU's page: transparent background, text and lines in the colours of
 * the current mode. ECharts' own "dark" theme paints a dark grey background box that does not match
 * PSU's black dark mode, so both modes are defined here.
 *
 * A corporate design comes in two ways, both optional: CSS custom properties on the page (a PSU app
 * stylesheet sets them, per mode with [data-theme="dark"]), and an ECharts theme object per mode
 * (-LightTheme/-DarkTheme, e.g. the JSON the ECharts theme builder downloads), merged last.
 */

// -Type pareto (pareto.js): the cumulative share line (ECharts' fourth palette colour), the reference
// line at the threshold (the line's colour unless set), and the opacity of the bars after it
const PARETO = { line: "#ff994d", lineWidth: 2, lineDash: "solid", symbolSize: 6, threshold: undefined, thresholdWidth: 1, thresholdDash: "dashed", dim: 0.35 };
// light: ECharts' own default palette (a theme without "color" would leave series without colour)
const LIGHT = { text: "#303133", muted: "#6e7079", axis: "#c9cdd4", split: "#e8eaef", tooltip: "#ffffff", tooltipBorder: "#e4e7ed", accent: "#1976d2", palette: ["#5070dd", "#b6d634", "#505372", "#ff994d", "#0ca8df", "#ffd10a", "#fb628b", "#785db0", "#3fbe95"], pareto: PARETO };
// dark: ECharts' default palette, but its third colour (#505372, grey-violet) almost vanishes on a dark card
const DARK = { text: "#e5e7eb", muted: "#a3a8b3", axis: "#4b5058", split: "#2a2d33", tooltip: "#2c2f35", tooltipBorder: "#3a3d44", accent: "#64b5f6", palette: ["#5070dd", "#b6d634", "#9aa0d0", "#ff994d", "#0ca8df", "#ffd10a", "#fb628b", "#a58be0", "#3fbe95"], pareto: PARETO };

// the lines -Trend adds (trend.js) without --psu-chart-trend-*: dashed, 1.5 px, no colour of their own
// (a moving average takes its series' colour, a linear trend a palette colour)
export const TREND_STYLE = Object.freeze({ width: 1.5, dash: "dashed", color: undefined });

// --psu-chart-trend-dash: a line type of ECharts, or dash and gap lengths in px ("6 3")
function parseDash(value) {
    const v = String(value || "").trim().toLowerCase();
    if (v === "solid" || v === "dashed" || v === "dotted") return v;
    const lengths = v.split(/[\s,]+/).map((x) => parseFloat(x));
    return v && lengths.every((x) => Number.isFinite(x) && x >= 0) && lengths.some((x) => x > 0) ? lengths : undefined;
}

// --psu-chart-trend-width: px, a bare number, up to 20
function parseWidth(value) {
    const m = /^\s*(\d+(\.\d+)?)\s*(px)?\s*$/.exec(String(value || ""));
    const w = m ? parseFloat(m[1]) : NaN;
    return w > 0 && w <= 20 ? w : undefined;
}

// the --psu-chart-trend-* values that are valid; the others keep TREND_STYLE
function readTrendTokens(read) {
    const color = String(read(TREND_TOKENS.color) || "").trim();
    const parsed = { color: isColor(color) ? color : undefined, width: parseWidth(read(TREND_TOKENS.width)), dash: parseDash(read(TREND_TOKENS.dash)) };
    const set = Object.fromEntries(Object.entries(parsed).filter(([, v]) => v !== undefined));
    return Object.keys(set).length ? set : undefined;
}

// the valid --psu-chart-trend-* values of the page ({ color, width, dash }, each only when set): the
// trend lines keep TREND_STYLE, and what -Options gave them, for the others (trend.js styleTrends)
export function trendStyle(tokens = tokensOfPage()) {
    return { ...(tokens.trend || {}) };
}

// CSS custom properties read from <html> (shared/js/chartTokens.js)
export function readCssTokens(read) {
    const out = {};
    for (const [key, name] of Object.entries(CHART_TOKENS)) {
        const v = read(name);
        if (v) out[key] = v;
    }
    // --psu-chart-N replaces the N-th series colour only; positions without a property keep theirs
    const palette = [];
    SERIES_TOKENS.forEach((name, i) => {
        const v = read(name);
        if (v) palette[i] = v;
    });
    if (palette.length) out.palette = palette;
    // --psu-chart-font-size: the base text size of every chart (see fonts.js)
    const fontSize = parseFontSize(read(FONT_SIZE_TOKEN), parseFloat(read("font-size")) || 16);
    if (fontSize) out.fontSize = fontSize;
    const trend = readTrendTokens(read);
    if (trend) out.trend = trend;
    return out;
}

// token values that are not colours: px sizes up to a limit, a line type, an opacity from 0 to 1
const LINE_TYPES = ["solid", "dashed", "dotted"];
function pxToken(value, max) {
    const m = /^\s*(\d+(?:\.\d+)?)\s*(px)?\s*$/i.exec(String(value ?? ""));
    const n = m ? Number(m[1]) : NaN;
    return n >= 0 && n <= max ? n : undefined;
}
function lineType(value) {
    const t = String(value ?? "").trim().toLowerCase();
    return LINE_TYPES.includes(t) ? t : undefined;
}
function opacityToken(value) {
    const text = String(value ?? "").trim();
    const n = Number(text);
    return text !== "" && n >= 0 && n <= 1 ? n : undefined;
}

/*
 * The styles a chart builder draws with beside the ECharts theme (series of -Type pareto): the mode's
 * defaults, overridden by the page's tokens; a token value that cannot be read keeps the default.
 */
export function chartStyle(mode, tokens = tokensOfPage()) {
    const base = mode === "dark" ? DARK : LIGHT;
    const d = base.pareto;
    const line = tokens.paretoLine || d.line;
    return {
        muted: tokens.muted || base.muted,
        pareto: {
            line,
            lineWidth: pxToken(tokens.paretoLineWidth, 20) ?? d.lineWidth,
            lineDash: lineType(tokens.paretoLineDash) ?? d.lineDash,
            symbolSize: pxToken(tokens.paretoSymbolSize, 40) ?? d.symbolSize,
            threshold: tokens.paretoThreshold || d.threshold || line,
            thresholdWidth: pxToken(tokens.paretoThresholdWidth, 20) ?? d.thresholdWidth,
            thresholdDash: lineType(tokens.paretoThresholdDash) ?? d.thresholdDash,
            dim: opacityToken(tokens.paretoDim) ?? d.dim
        }
    };
}

// the base text size the page's stylesheet asks for, or undefined (ECharts' 12 px)
export function pageFontSize(tokens = tokensOfPage()) {
    return tokens.fontSize;
}

function tokensOfPage() {
    if (typeof document === "undefined") return {};
    const style = getComputedStyle(document.documentElement);
    return readCssTokens((name) => style.getPropertyValue(name).trim());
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
    // splitArea: ECharts' default greys glare on a dark page (heatmap cells without a value)
    const axis = { axisLine: { lineStyle: { color: c.axis } }, axisTick: { lineStyle: { color: c.axis } }, axisLabel: { color: c.muted }, splitLine: { lineStyle: { color: c.split } }, splitArea: { areaStyle: { color: ["transparent", c.split] } }, nameTextStyle: { color: c.muted } };
    return {
        color: c.palette,
        backgroundColor: "transparent",
        textStyle: { color: text, fontFamily: psu && psu.fontFamily ? psu.fontFamily : undefined, fontSize: c.fontSize },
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
            emphasis: { iconStyle: { borderColor: c.accent, textFill: text, textBackgroundColor: c.tooltip, textPadding: [3, 6], textBorderRadius: 3, textPosition: "bottom" } }
        },
        dataZoom: { textStyle: { color: c.muted }, borderColor: c.axis },
        visualMap: { textStyle: { color: text } },
        calendar: { dayLabel: { color: c.muted }, monthLabel: { color: c.muted }, yearLabel: { color: c.muted }, itemStyle: { color: "transparent", borderColor: c.split }, splitLine: { lineStyle: { color: c.axis } } },
        markLine: { label: { color: text } },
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
        matrix: { x: { label: { color: text }, itemStyle: { borderColor: c.axis } }, y: { label: { color: text }, itemStyle: { borderColor: c.axis } }, body: { itemStyle: { borderColor: c.split } }, backgroundStyle: { borderColor: c.axis } },
        sunburst: { label: { textBorderWidth: 0 } },
        gauge: { axisLabel: { color: c.muted }, detail: { color: text }, title: { color: c.muted }, splitLine: { lineStyle: { color: c.muted } }, axisTick: { lineStyle: { color: c.muted } } },
        // ECharts fills boxplot boxes white, which glares on a dark page
        boxplot: { itemStyle: { color: c.tooltip, borderWidth: 1.5 } },
        heatmap: { label: { color: text, textBorderWidth: 0 } },
        // ECharts' radar fills its rings with light greys that glare on a dark page
        radar: { axisName: { color: c.muted }, axisLine: { lineStyle: { color: c.axis } }, splitLine: { lineStyle: { color: c.axis } }, splitArea: { areaStyle: { color: ["transparent", c.split] } } },
        // gaps and header bars between treemap tiles in the page colour, not white
        treemap: { label: { textBorderWidth: 0 }, upperLabel: { color: text, textBorderWidth: 0 }, itemStyle: { borderColor: c.tooltip }, breadcrumb: { itemStyle: { color: c.split, textStyle: { color: text } } } }
    };
}

/*
 * Registers the theme for a mode and returns its name: psu-light / psu-dark, or a name per
 * corporate variant (tokens and custom theme hashed), re-registered when PSU's colours change.
 * `tokens` defaults to the page's CSS custom properties; tests pass their own.
 */
export function themeObject(mode, psuTheme, custom, tokens = tokensOfPage()) {
    const base = mode === "dark" ? DARK : LIGHT;
    const palette = tokens.palette
        ? Array.from({ length: Math.max(base.palette.length, tokens.palette.length) }, (_, i) => tokens.palette[i] || base.palette[i % base.palette.length])
        : base.palette;
    // the colours and the font size; the trend tokens style series, not the theme (trendStyle)
    const colors = Object.fromEntries(Object.entries(tokens).filter(([key]) => key !== "trend"));
    const c = { ...base, ...colors, palette, textToken: tokens.text };
    const theme = themeFor(c, psuTheme);
    return custom && typeof custom === "object" ? deepMerge(theme, custom) : theme;
}

export function ensureTheme(echarts, mode, psuTheme, custom, tokens = tokensOfPage()) {
    const variant = (custom && typeof custom === "object") || Object.keys(tokens).length ? `-${hash(JSON.stringify([tokens, custom || null]))}` : "";
    const name = `psu-${mode === "dark" ? "dark" : "light"}${variant}`;
    echarts.registerTheme(name, themeObject(mode, psuTheme, custom, tokens));
    return name;
}
