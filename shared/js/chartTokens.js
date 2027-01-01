/*
 * The --psu-chart-* custom properties an app stylesheet sets, on <html> for all charts, to theme them: the
 * contract between the modules and an app's stylesheet (docs/decisions/0007). docs/echarts/themes.md
 * documents them; a new token goes there and here together.
 */
export const CHART_TOKENS = Object.freeze({
    text: "--psu-chart-text",
    muted: "--psu-chart-muted",
    axis: "--psu-chart-axis",
    split: "--psu-chart-grid",
    tooltip: "--psu-chart-tooltip",
    tooltipBorder: "--psu-chart-tooltip-border",
    // how much the ground behind a text in the drawing covers, from 0 to 1
    groundOpacity: "--psu-chart-ground-opacity",
    accent: "--psu-chart-accent",
    // text on a coloured fill (pie slices, funnel stages, treemap tiles, stacked bars, gantt bars):
    // the one of the two with the higher contrast to the fill
    fillTextDark: "--psu-chart-fill-text-dark",
    fillTextLight: "--psu-chart-fill-text-light",
    // waterfall steps up and down
    rise: "--psu-chart-rise",
    fall: "--psu-chart-fall",
    // the cells of a heatmap or calendar, from the lowest value over the middle to the highest
    scaleLow: "--psu-chart-scale-low",
    scaleMid: "--psu-chart-scale-mid",
    scaleHigh: "--psu-chart-scale-high",
    // behind -Band, -MarkArea and axis breaks, and the edge of an axis break
    shade: "--psu-chart-shade",
    shadeBorder: "--psu-chart-shade-border",
    // the page behind a chart on the whole screen, and the text of an error in place of a chart
    fullscreenBackground: "--psu-chart-fullscreen-background",
    error: "--psu-chart-error"
});

// the base text size of every chart (ECharts fonts.js)
export const FONT_SIZE_TOKEN = "--psu-chart-font-size";

// the lines -Trend adds (ECharts trend.js): colour, width and dash
export const TREND_TOKENS = Object.freeze({
    color: "--psu-chart-trend-color",
    width: "--psu-chart-trend-width",
    dash: "--psu-chart-trend-dash"
});

// -Type pareto (ECharts pareto.js): the cumulative share line and its points, the reference line at
// the threshold, the opacity of the bars after it
export const PARETO_TOKENS = Object.freeze({
    lineColor: "--psu-chart-pareto-line-color",
    lineWidth: "--psu-chart-pareto-line-width",
    lineDash: "--psu-chart-pareto-line-dash",
    symbolSize: "--psu-chart-pareto-symbol-size",
    thresholdColor: "--psu-chart-pareto-threshold-color",
    thresholdWidth: "--psu-chart-pareto-threshold-width",
    thresholdDash: "--psu-chart-pareto-threshold-dash",
    dimOpacity: "--psu-chart-pareto-dim-opacity"
});

// the style tokens of single chart elements, by group (ECharts themes.js STYLE_PARSERS reads each key)
export const STYLE_TOKENS = Object.freeze({ trend: TREND_TOKENS, pareto: PARETO_TOKENS });

// lengths in px (ECharts themes.js holds their defaults)
export const SIZE_TOKENS = Object.freeze({
    facetTitleGap: "--psu-chart-facet-title-gap",
    endNameShare: "--psu-chart-axis-name-max"
});

// --psu-chart-1 ... --psu-chart-12: the series colours
export const SERIES_TOKENS = Object.freeze(Array.from({ length: 12 }, (_, i) => `--psu-chart-${i + 1}`));

// the name of every token
export const TOKEN_NAMES = Object.freeze([...Object.values(CHART_TOKENS), FONT_SIZE_TOKEN, ...Object.values(SIZE_TOKENS), ...Object.values(STYLE_TOKENS).flatMap((group) => Object.values(group)), ...SERIES_TOKENS]);

// every token's value on the page, as one string: changes when a stylesheet changes any of them
export function chartTokenValues(read) {
    return TOKEN_NAMES.map((name) => read(name)).join("|");
}
