// The default colours of the charts: the row all modules share, good and bad, and the colour scale of
// heatmaps and calendars (Components/themes.js, colorScale.js). Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as echarts from "../../modules/PowerShellUniversal.Component.ECharts/node_modules/echarts/index.js";
import { buildOption } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";
import { insideLabelColors } from "../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js";
import { chartColors, ensureTheme, readCssTokens } from "../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js";
import { contrast, defaultsOf, rgba } from "./stylesheet.js";

const BASE = readFileSync(new URL("../../shared/css/base-values.css", import.meta.url), "utf8");
const colorsOf = (mode, tokens = {}, custom) => chartColors(mode, undefined, custom, tokens);
const cells = (values) => values.map((v, i) => ({ X: `x${i}`, Y: "y", V: v }));
const heatmap = (values, props = {}, ctx = {}) => buildOption({ chartType: "heatmap", data: cells(values), x: "X", y: ["Y"], value: "V", ...props }, ctx);
const luminance = (color) => contrast(rgba(color), rgba("#000000"));

for (const [mode, card] of [["light", "#ffffff"], ["dark", "#1f1f1f"]]) {
    const colors = colorsOf(mode);

    test(`${mode}: the series colours are the shared row, and stand out from the card`, () => {
        const shared = defaultsOf(BASE, mode === "dark" ? ':root[data-theme="dark"]' : ":root", "--psu-default-");
        assert.deepEqual(colors.palette, Array.from({ length: 12 }, (_, i) => shared[`type-${i + 1}`]));
        assert.deepEqual([...colors.palette, colors.rise, colors.fall].filter((c) => contrast(rgba(c), rgba(card)) < 3), []);
    });

    test(`${mode}: the scale for amounts starts near the card and moves away from it step by step`, () => {
        const away = colors.scales.blue.map((c) => contrast(rgba(c), rgba(card)));
        assert.deepEqual(away, [...away].sort((a, b) => a - b));
        assert.ok(away[0] < 1.5 && away.at(-1) > 9, String(away));
    });

    test(`${mode}: a heatmap without a scale is drawn in the theme's colours`, () => {
        const name = ensureTheme(echarts, mode, undefined, undefined, {});
        const chart = echarts.init(null, name, { renderer: "svg", ssr: true, width: 700, height: 300 });
        chart.setOption({ ...heatmap([0, 100], {}, { mode }), animation: false });
        const svg = chart.renderToSVGString();
        chart.dispose();
        const rgb = (c) => rgba(c).slice(0, 3).join(",");
        for (const end of [colors.scales.blue[0], colors.scales.blue.at(-1)]) assert.ok(svg.includes(`fill="${end}"`) || svg.includes(`rgb(${rgb(end)})`), `${end} is not drawn`);
    });

    // 3.9 is what the better of the two text colours reaches on the fill between them, whatever its hue
    test(`${mode}: the values in the cells are readable, whatever the scale`, () => {
        for (const props of [{}, { colorScale: "blueorange" }, { colorScale: "bluered" }, { colorScaleMidpoint: 20 }, { options: { visualMap: { inRange: { color: ["#1b5e20", "#fdd835", "#e53935"] } } } }]) {
            const option = heatmap(Array.from({ length: 21 }, (_, i) => i * 5), { dataLabels: true, ...props }, { mode });
            const scale = option.visualMap.inRange?.color ?? colors.scale;
            const at = (v) => {
                const place = (v / 100) * (scale.length - 1), low = Math.min(Math.floor(place), scale.length - 2);
                return rgba(scale[low]).map((c, i) => c + (rgba(scale[low + 1])[i] - c) * (place - low));
            };
            for (const { value, label } of insideLabelColors(option, colors.palette, colors.text, card, colors).series[0].data) {
                assert.ok(contrast(rgba(label.color), at(value[2])) >= 3.9, `${JSON.stringify(props)} ${value[2]}: ${contrast(rgba(label.color), at(value[2])).toFixed(2)}`);
            }
        }
    });
}

test("-ColorScaleMidpoint: that value has the middle colour, and the same distance the same strength", () => {
    const { bluered } = colorsOf("light").scales;
    const color = heatmap([-10, 30], { colorScaleMidpoint: 10 }).visualMap.inRange.color;
    assert.deepEqual([color[0], color[(color.length - 1) / 2], color.at(-1)], bluered);
    // all values on one side: no blue, and the strongest colour only at the far end
    const over = heatmap([2, 20], { colorScaleMidpoint: 0 }).visualMap.inRange.color;
    assert.equal(over.at(-1), bluered[2]);
    assert.ok(over.every((c) => rgba(c)[0] >= rgba(c)[2]), "no value over the midpoint is blue");
    // -5 is a quarter of the way 20 is
    const uneven = heatmap([-5, 20], { colorScaleMidpoint: 0 }).visualMap.inRange.color;
    assert.ok(luminance(uneven[0]) > luminance(bluered[0]) * 2, `${uneven[0]} is too strong`);
    assert.deepEqual(new Set(heatmap([4, 4], { colorScaleMidpoint: 4 }).visualMap.inRange.color), new Set([bluered[1]]));
});

test("-ColorScale: without a midpoint the middle is halfway, and Blue has none", () => {
    const { scales } = colorsOf("dark");
    assert.deepEqual(heatmap([0, 9], { colorScale: "blueorange" }, { mode: "dark" }).visualMap.inRange.color, scales.blueorange);
    assert.deepEqual(heatmap([0, 9], { colorScale: "blue", colorScaleMidpoint: 2 }, { mode: "dark" }).visualMap.inRange.color, scales.blue);
    assert.equal(heatmap([0, 9]).visualMap.inRange, undefined, "the theme decides");
    const calendar = buildOption({ chartType: "calendar", data: [{ D: "2026-01-01", V: 1 }, { D: "2026-01-02", V: 3 }], x: "D", y: ["V"], colorScaleMidpoint: 2 }, {});
    assert.equal(calendar.visualMap.inRange.color[32], colorsOf("light").scales.bluered[1]);
});

test("the page's scale colours are the default, -ColorScale wins, and a theme's own scale over both the page's", () => {
    const css = { "--psu-chart-scale-low": "#ffffff", "--psu-chart-scale-high": "#004400" };
    const tokens = readCssTokens((name) => css[name] || "");
    const colors = colorsOf("light", tokens);
    assert.deepEqual(colors.scale, ["#ffffff", "#004400"]);
    const around = heatmap([-1, 1], { colorScaleMidpoint: 0 }, { colors }).visualMap.inRange.color;
    assert.deepEqual([around[0], around[32], around.at(-1)], ["#ffffff", colors.scales.bluered[1], "#004400"]);
    assert.deepEqual(heatmap([0, 1], { colorScale: "blue" }, { colors }).visualMap.inRange.color, colors.scales.blue);
    assert.deepEqual(colorsOf("light", { scaleLow: "tomato" }).scale, colors.scales.blue, "a name cannot be mixed");
    // the theme builder writes visualMap.color, high first
    assert.deepEqual(colorsOf("light", tokens, { visualMap: { color: ["#d94e5d", "#50a3ba"] } }).scale, ["#50a3ba", "#d94e5d"]);
});
