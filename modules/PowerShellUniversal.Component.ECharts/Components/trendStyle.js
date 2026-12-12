import { isColor } from "./colormap.js";
import { isPlainObject, isTrendSeries, mergeOptions } from "./optionParts.js";
import { parseDash, parseWidth } from "./themes.js";

/*
 * The style of the -Trend lines (trend.js builds them), applied with the theme's palette before the
 * option is drawn (EChart.jsx). For each of colour, width and dash the first that is set wins:
 *   1. -TrendColor, -TrendWidth, -TrendDash of the chart
 *   2. -Options of the chart for that series (the trend lines come after the data series, per cell)
 *   3. --psu-chart-trend-color, -width, -dash of the page (themes.js trendStyle)
 *   4. TREND_STYLE (themes.js): dashed, 1.5 px; a moving average in the colour of its series, a
 *      linear trend in a palette colour of its own
 */

// the -Trend* parameters of the chart that are valid, as { color, width, dash }
export function trendParameters(props) {
    const color = typeof props.trendColor === "string" && isColor(props.trendColor) ? props.trendColor.trim() : undefined;
    const parsed = { color, width: props.trendWidth === undefined ? undefined : parseWidth(props.trendWidth), dash: props.trendDash === undefined ? undefined : parseDash(props.trendDash) };
    return Object.fromEntries(Object.entries(parsed).filter(([, v]) => v !== undefined));
}

// as ECharts draws a series: [stroke, whether it takes a place in the palette]
function ownColor(s) {
    const fill = typeof s.color === "string" ? s.color : s.itemStyle && typeof s.itemStyle.color === "string" ? s.itemStyle.color : undefined;
    const stroke = s.lineStyle && typeof s.lineStyle.color === "string" ? s.lineStyle.color : undefined;
    return { color: stroke || fill, takesPalette: !fill };
}

// a { color, width, dash } as lineStyle keys
const asLineStyle = (style) => ({ ...(style.dash !== undefined ? { type: style.dash } : {}), ...(style.width !== undefined ? { width: style.width } : {}), ...(style.color !== undefined ? { color: style.color } : {}) });

/*
 * The option with its trend lines styled.
 *   option   the option buildOption made (option.color is -Palette, over the theme's palette)
 *   palette  the theme's colours; tokens trendStyle() of themes.js; props the chart's props
 */
export function styleTrends(option, palette, tokens, props = {}) {
    const series = Array.isArray(option && option.series) ? option.series : [];
    if (!series.some(isTrendSeries)) {
        return option;
    }
    const params = trendParameters(props);
    // -Options' series: one per position, or one object for every series (mergeOptions)
    const users = props.options && props.options.series;
    const userOf = (i) => (Array.isArray(users) ? users[i] : isPlainObject(users) ? users : undefined);
    // a moving average without a colour of its own takes its series' colour
    const follows = (s) => isTrendSeries(s) && s.trendOf !== undefined && !ownColor(s).color && !tokens.color && !params.color;
    // a trend line that will have a colour takes no place in the palette (see seriesColors)
    const willBeColored = (s) => Boolean(params.color || tokens.color || ownColor(s).color || s.trendOf !== undefined);
    const colorOf = seriesColors(series.filter((s) => !isTrendSeries(s) || !willBeColored(s)), Array.isArray(option.color) && option.color.length ? option.color : palette);
    return {
        ...option,
        series: series.map((s, i) => {
            if (!isTrendSeries(s)) return s;
            const own = ownColor(s).color;
            const base = { ...tokens, ...(follows(s) ? { color: colorOf(s.trendOf) } : own ? { color: own } : {}) };
            let styled = { ...s, lineStyle: { ...(s.lineStyle || {}), ...asLineStyle(base) } };
            // the chart's -Options over the page (merged once more: buildOption merged it already)
            if (isPlainObject(userOf(i))) styled = mergeOptions(styled, userOf(i));
            styled = { ...styled, lineStyle: { ...styled.lineStyle, ...asLineStyle(params) } };
            const color = styled.lineStyle.color;
            return color ? { ...styled, itemStyle: { ...(styled.itemStyle || {}), color } } : styled;
        })
    };
}

/*
 * The colour ECharts draws a series of the given name in: its own colour (lineStyle, itemStyle or
 * color), or the palette colour of its name, counted over the series that take a place in the palette
 * in order of first appearance (ECharts' visual/style.js: a series with its own itemStyle colour takes
 * none; a lineStyle colour alone still takes one). Checked against ECharts 6.1.0 in a render: recheck
 * after an ECharts update.
 */
function seriesColors(series, palette) {
    const byName = new Map();
    const fromPalette = new Map();
    for (const s of series) {
        const name = String(s.name ?? "");
        const { color, takesPalette } = ownColor(s);
        if (color && !byName.has(name)) byName.set(name, color);
        if (takesPalette && !fromPalette.has(name) && Array.isArray(palette) && palette.length) {
            fromPalette.set(name, palette[fromPalette.size % palette.length]);
        }
    }
    return (name) => byName.get(String(name ?? "")) ?? fromPalette.get(String(name ?? ""));
}
