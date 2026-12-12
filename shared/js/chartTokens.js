/*
 * The --psu-chart-* custom properties an app stylesheet sets on <html> to theme the charts: the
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
    accent: "--psu-chart-accent"
});

// the base text size of every chart (ECharts fonts.js)
export const FONT_SIZE_TOKEN = "--psu-chart-font-size";

// the lines -Trend adds (ECharts trend.js): colour, width and dash
export const TREND_TOKENS = Object.freeze({
    color: "--psu-chart-trend-color",
    width: "--psu-chart-trend-width",
    dash: "--psu-chart-trend-dash"
});

// the style tokens of single chart elements, by group (ECharts themes.js STYLE_PARSERS reads each key)
export const STYLE_TOKENS = Object.freeze({ trend: TREND_TOKENS });

// lengths in px (ECharts themes.js holds their defaults)
export const SIZE_TOKENS = Object.freeze({
    facetTitleGap: "--psu-chart-facet-title-gap"
});

// --psu-chart-1 ... --psu-chart-12: the series colours
export const SERIES_TOKENS = Object.freeze(Array.from({ length: 12 }, (_, i) => `--psu-chart-${i + 1}`));

// every token's value on the page, as one string: changes when a stylesheet changes any of them
export function chartTokenValues(read) {
    return [...Object.values(CHART_TOKENS), FONT_SIZE_TOKEN, ...Object.values(SIZE_TOKENS), ...Object.values(STYLE_TOKENS).flatMap((group) => Object.values(group)), ...SERIES_TOKENS].map((name) => read(name)).join("|");
}
