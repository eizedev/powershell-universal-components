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
    accent: "--psu-chart-accent",
    // text on a coloured fill (pie slices, funnel stages, treemap tiles, stacked bars, gantt bars):
    // the one of the two with the higher contrast to the fill
    fillTextDark: "--psu-chart-fill-text-dark",
    fillTextLight: "--psu-chart-fill-text-light",
    // waterfall steps up and down
    rise: "--psu-chart-rise",
    fall: "--psu-chart-fall",
    // behind -Band, -MarkArea and axis breaks, and the edge of an axis break
    shade: "--psu-chart-shade",
    shadeBorder: "--psu-chart-shade-border",
    // the page behind a chart on the whole screen, and the text of an error in place of a chart
    fullscreenBackground: "--psu-chart-fullscreen-background",
    error: "--psu-chart-error"
});

// the base text size of every chart (ECharts fonts.js)
export const FONT_SIZE_TOKEN = "--psu-chart-font-size";

// --psu-chart-1 ... --psu-chart-12: the series colours
export const SERIES_TOKENS = Object.freeze(Array.from({ length: 12 }, (_, i) => `--psu-chart-${i + 1}`));

// every token's value on the page, as one string: changes when a stylesheet changes any of them
export function chartTokenValues(read) {
    return [...Object.values(CHART_TOKENS), FONT_SIZE_TOKEN, ...SERIES_TOKENS].map((name) => read(name)).join("|");
}
