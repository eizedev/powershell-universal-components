// The default colours of the charts: the row all modules share, good and bad, and the colour scale of
// heatmaps and calendars (Components/themes.js, colorScale.js). Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { buildOption } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";
import { blend, textOn as contrastingText } from "../../modules/PowerShellUniversal.Component.ECharts/Components/contrast.js";
import { insideLabelColors } from "../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js";
import { chartColors, ensureTheme, readCssTokens, themeObject } from "../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js";
import { contrast, defaultsOf, over, rgba } from "./stylesheet.js";

// what ECharts draws: run without skips by the build job in ci.yml, which installs the module's packages
const echartsUrl = new URL("../../modules/PowerShellUniversal.Component.ECharts/node_modules/echarts/index.js", import.meta.url);
const skip = existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed";
const echarts = skip ? undefined : await import(echartsUrl);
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
        assert.deepEqual(colors.scales.blue, [1, 2, 3, 4].map((i) => shared[`amount-${i}`]), "an amount in the shared steps");
        assert.deepEqual([colors.rise, colors.fall], [shared["status-good"], shared["status-bad"]]);
        assert.equal(colors.groundOpacity, Number(defaultsOf(BASE, ":root", "--psu-default-")["ground-opacity"]));
        assert.deepEqual([...colors.palette, colors.rise, colors.fall].filter((c) => contrast(rgba(c), rgba(card)) < 3), []);
    });

    test(`${mode}: the scale for amounts starts near the card and moves away from it step by step`, () => {
        const away = colors.scales.blue.map((c) => contrast(rgba(c), rgba(card)));
        assert.deepEqual(away, [...away].sort((a, b) => a - b));
        assert.ok(away[0] < 1.5 && away.at(-1) > 9, String(away));
    });

    test(`${mode}: a heatmap without a scale is drawn in the theme's colours`, { skip }, () => {
        const name = ensureTheme(echarts, mode, undefined, undefined, {});
        const chart = echarts.init(null, name, { renderer: "svg", ssr: true, width: 700, height: 300 });
        chart.setOption({ ...heatmap([0, 100], {}, { mode }), animation: false });
        const svg = chart.renderToSVGString();
        chart.dispose();
        const rgb = (c) => rgba(c).slice(0, 3).join(",");
        for (const end of [colors.scales.blue[0], colors.scales.blue.at(-1)]) assert.ok(svg.includes(`fill="${end}"`) || svg.includes(`rgb(${rgb(end)})`), `${end} is not drawn`);
    });

    // black or white always reaches 4.5 on an opaque fill
    const readable = [
        [4.5, {}], [4.5, { colorScale: "blueorange" }], [4.5, { colorScale: "bluered" }], [4.5, { colorScaleMidpoint: 20 }],
        [4.5, { options: { visualMap: { inRange: { color: ["#1b5e20", "#fdd835", "#e53935"] } } } }],
        [4.5, { min: 90, max: 10, colorScaleMidpoint: 40 }], [4.5, { colorScaleMidpoint: 10, options: { visualMap: { min: -100, max: 100 } } }],
        [4.5, { options: { series: [{ label: { formatter: "{@[2]} %" } }] } }], [4.5, { options: { series: [{ label: { formatter: "{c}" } }] } }], [4.5, { colorScale: "bluered", data: cells([7, 7, 7]) }], [4.5, { data: cells([7]) }],
        [4.5, { colorScaleMidpoint: 0, options: { visualMap: { min: "-100", max: "100" } } }],
        // scales that fade, or change the lightness, and colours that only look translucent
        ...[{ opacity: [0.1, 1] }, { opacity: 0.5 }, { opacity: 1 }, { color: "#0c3a63" }, { symbolSize: 10 }, { colorAlpha: [0.1, 1] }, { colorLightness: [0.9, 0.15] }, { colorSaturation: [0.1, 1] },
            { color: ["rgba(12, 58, 99, 0.1)", "#0c3a63"] }, { color: ["#0c3a6310", "#0c3a63ff"] }, { color: ["rgba(230, 239, 248, 1)", "rgba(12, 58, 99, 1)"] }, { color: ["hsl(210, 60%, 90%)", "navy"] }
        ].map((inRange) => [4.5, { options: { visualMap: { inRange } } }]),
        [4.5, {}, { visualMap: { inRange: { color: ["rgba(230, 239, 248, 1)", "rgba(12, 58, 99, 1)"] } } }],
        [4.5, {}, { visualMap: { inRange: { opacity: [0.1, 1] } } }], [4.5, { colorScale: "bluered" }, { visualMap: { inRange: { opacity: 0.4 } } }],
        [4.5, { colorScaleMidpoint: 50, options: { visualMap: [{ show: false }] } }],
        [4.5, { options: { visualMap: { type: "piecewise", splitNumber: 3 } } }], [4.5, { options: { visualMap: { inRange: { color: ["navy", "gold"] } } } }]
    ];
    for (const [limit, props, custom] of readable) {
        test(`${mode}: the values in the cells are readable on the fill ECharts draws: ${JSON.stringify(props)} ${JSON.stringify(custom ?? "")}`, { skip }, () => {
            const colors = colorsOf(mode, {}, custom);
            const option = heatmap(Array.from({ length: 21 }, (_, i) => i * 5), { dataLabels: true, noToolbar: true, ...props }, { mode, colors });
            const name = ensureTheme(echarts, mode, undefined, custom, {});
            const chart = echarts.init(null, name, { renderer: "svg", ssr: true, width: 900, height: 300 });
            chart.setOption({ ...insideLabelColors(option, colors.palette, colors.text, card, colors, echarts), animation: false });
            const seen = [];
            // each cell's rectangle with the text drawn on it
            chart.getZr().storage.getDisplayList(true).forEach((el) => {
                const text = el.type === "rect" && el.getTextContent?.();
                if (text && text.style.text !== "") seen.push([el.style.fill, el.style.opacity ?? 1, text.style.opacity ?? 1, text.childrenRef().find((c) => c.type === "tspan" || c.style.text !== undefined).style.fill]);
            });
            chart.dispose();
            assert.equal(seen.length, (props.data ?? option.series[0].data).length, "every cell has its text");
            for (const [fill, opacity, textOpacity, text] of seen) {
                const [r, g, b, a] = echarts.color.parse(fill);
                const drawn = over([r, g, b, a * opacity], rgba(card));
                const [tr, tg, tb] = echarts.color.parse(text);
                assert.ok(contrast(drawn, over([tr, tg, tb, textOpacity], drawn)) >= limit, `${text} on ${fill} at ${opacity}`);
            }
        });
    }
}

test("a value outside the handles goes with its cell; a preset range and a moved handle alike", { skip }, () => {
    const chart = echarts.init(null, ensureTheme(echarts, "light", undefined, undefined, {}), { renderer: "svg", ssr: true, width: 900, height: 300 });
    const colors = colorsOf("light");
    chart.setOption({ ...insideLabelColors(heatmap([0, 50, 100], { dataLabels: true, noToolbar: true }), colors.palette, colors.text, "#ffffff", colors, echarts), animation: false });
    const opacities = () => chart.getZr().storage.getDisplayList(true).filter((el) => el.type === "rect" && el.getTextContent?.()?.style.text).map((el) => [el.style.opacity ?? 1, el.getTextContent().style.opacity ?? 1]);
    assert.deepEqual(opacities(), [[1, 1], [1, 1], [1, 1]]);
    chart.dispatchAction({ type: "selectDataRange", visualMapIndex: 0, selected: [0, 60] });
    assert.deepEqual(opacities(), [[1, 1], [1, 1], [0, 0]]);
    chart.dispose();
});

test("the names in a treemap and a sunburst suit the fill ECharts draws, whatever the order of the data", { skip }, () => {
    const sizes = [["small", 2], ["largest", 40], ["middle", 20], ["same", 20], ["next", 12], ["last", 6]];
    const data = sizes.flatMap(([group, n]) => [{ group, part: `${group}-1`, n }, { group, part: `${group}-2`, n: n / 2 }]);
    for (const mode of ["light", "dark"]) {
        for (const [chartType, options, colorMap] of [["treemap"], ["treemap", { series: [{ sort: "asc" }] }], ["treemap", { series: [{ sort: null }] }], ["treemap", { series: [{ sort: false }] }], ["treemap", {}, { largest: "#157554" }],
            ["sunburst"], ["sunburst", { series: [{ sort: false }] }], ["sunburst", { series: [{ sort: "asc" }] }], ["sunburst", {}, { largest: "#31bf6a", next: "#c62828" }],
            // every form -ColorMap takes: names, hsl() and translucent colours
            ...["treemap", "sunburst"].map((type) => [type, {}, { largest: "yellow", next: "red", middle: "hsl(60, 90%, 60%)", same: "rgba(21, 117, 84, 0.3)", last: "#15755433" }])]) {
            const colors = colorsOf(mode);
            const built = buildOption({ chartType, data, path: ["group", "part"], y: ["n"], options, colorMap: Object.entries(colorMap || {}).map(([name, color]) => ({ name, light: color, dark: color })) }, { locale: "en-US" });
            const chart = echarts.init(null, ensureTheme(echarts, mode, undefined, undefined, {}), { renderer: "svg", ssr: true, width: 900, height: 600 });
            chart.setOption({ ...insideLabelColors(built, colors.palette, colors.text, "#ffffff", colors, echarts), animation: false });
            const drawn = chart.getZr().storage.getDisplayList(true).map((el) => [el.style.fill, el.getTextContent?.()]).filter(([, text]) => /-[12]/.test(text?.style.text || ""));
            chart.dispose();
            assert.ok(drawn.length >= 6, `${chartType}: ${drawn.length} names`);
            const seen = (fill) => { const [r, g, b, alpha] = echarts.color.parse(fill); return blend(`rgb(${r},${g},${b})`, "#ffffff", alpha); };
            if (chartType === "treemap") for (const color of Object.values(colorMap || {})) assert.ok(drawn.some(([fill]) => fill === color), `${color} is drawn`);
            for (const [fill, text] of drawn) assert.equal(text.style.fill, contrastingText(seen(fill)), `${mode} ${chartType} ${JSON.stringify([options, colorMap])} ${text.style.text} on ${fill}`);
        }
    }
});

test("a dimmed bar's label suits the dimmed colour, however the colour is written", { skip }, () => {
    const colors = colorsOf("light");
    const label = (fill, opacity, background = "#ffffff") => insideLabelColors({ color: [fill], series: [{ type: "bar", name: "a", label: { show: true, position: "inside" }, data: [{ value: 1, itemStyle: { opacity } }] }] }, colors.palette, colors.text, background, colors, echarts).series[0].data[0].label.color;
    for (const navy of ["#000080", "navy", "hsl(240, 100%, 25%)"]) assert.equal(label(navy, 0.2), contrastingText(blend("#000080", "#ffffff", 0.2)), navy);
    assert.equal(label("rgba(0, 0, 0, 0.3)", 0.5), contrastingText("#d9d9d9"), "the colour's own alpha counts too");
    assert.equal(label("#15755433", 0.9, "white"), contrastingText("#ffffff"), "a page given as a name");
});

test("a label given as text is filled in as ECharts does, and the colour of a single cell stays", { skip }, () => {
    const text = (label, data) => {
        const colors = colorsOf("light");
        const option = heatmap([12], { dataLabels: true, noToolbar: true, options: { series: [{ label, ...(data && { data }) }] } });
        const drawn = (o) => {
            const chart = echarts.init(null, ensureTheme(echarts, "light", undefined, undefined, {}), { renderer: "svg", ssr: true, width: 500, height: 300 });
            chart.setOption({ ...o, animation: false });
            const cell = chart.getZr().storage.getDisplayList(true).find((el) => el.type === "rect" && el.getTextContent?.()?.style.text);
            const parts = cell.getTextContent().childrenRef().filter((c) => c.style.text !== undefined);
            chart.dispose();
            return { text: parts.map((c) => c.style.text).join(""), color: parts[0].style.fill };
        };
        return [drawn(option), drawn(insideLabelColors(option, colors.palette, colors.text, "#ffffff", colors, echarts))];
    };
    for (const formatter of ["{@[2]} %", "{@2}", "{c}", "{c0}", "{a0}{b0}", "{b}: {a}", "{@value}", "plain"]) {
        const [own, styled] = text({ formatter });
        assert.equal(styled.text, own.text, formatter);
    }
    assert.equal(text({}, [{ value: [0, 0, 12], label: { color: "#ff0000" } }])[1].color, "#ff0000");
});

test("a text of several lines or with braces keeps its characters in a cell", { skip }, () => {
    const colors = colorsOf("light");
    const s = insideLabelColors({ ...heatmap([1], { dataLabels: true }), series: [{ type: "heatmap", data: [[0, 0, 1]], label: { show: true, formatter: () => "a}b\nc" } }] }, colors.palette, colors.text, "#ffffff", colors, echarts).series[0];
    assert.equal(s.label.formatter({ color: "#ffffff" }), "{ink0|a}}{ink0|b}\n{ink0|c}");
});

test("a text colour the app's theme or -Options sets stays", { skip }, () => {
    const label = (props, custom) => {
        const colors = colorsOf("light", {}, custom);
        const s = insideLabelColors(heatmap([0, 100], { dataLabels: true, ...props }, { colors }), colors.palette, colors.text, "#ffffff", colors, echarts).series[0];
        return s.label.rich ? "by fill" : s.label.color;
    };
    assert.equal(label({}, { heatmap: { label: { color: "#ff00ff" } } }), undefined, "the theme's colour is drawn");
    assert.equal(label({ options: { series: [{ label: { color: "#00ff00" } }] } }), "#00ff00");
    const own = { color: "#cccccc" };
    assert.deepEqual(heatmap([0, 9], { options: { visualMap: { outOfRange: own } } }).visualMap.outOfRange, own);
});

test("a midpoint counts over the range -Options ends up with, and one that is no finite number is ignored", () => {
    const { bluered } = colorsOf("light").scales;
    const color = heatmap([-10, 30], { colorScaleMidpoint: 0, options: { visualMap: { min: -30, max: 30 } } }).visualMap.inRange.color;
    assert.deepEqual([color[0], color[32], color.at(-1)], bluered);
    assert.deepEqual(heatmap([-10, 30], { colorScaleMidpoint: 0, options: { visualMap: { inRange: { color: ["#111111", "#222222"] } } } }).visualMap.inRange.color, ["#111111", "#222222"]);
    const [listed] = heatmap([-10, 30], { colorScaleMidpoint: 10, options: { visualMap: [{ show: false }] } }).visualMap;
    assert.deepEqual([listed.min, listed.max, listed.inRange.color[32]], [-10, 30, bluered[1]], "a list keeps the range of the data");
    assert.equal(heatmap([1, 2], { colorScaleMidpoint: "NaN" }).visualMap.inRange, undefined);
});

test("a cell without a value stays empty: no stripes, unless -Options asks for them", () => {
    assert.deepEqual([heatmap([1, 2]).xAxis.splitArea.show, heatmap([1, 2]).yAxis.splitArea.show], [false, false]);
    assert.equal(heatmap([1, 2], { options: { xAxis: { splitArea: { show: true } } } }).xAxis.splitArea.show, true);
});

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
    const themed = colorsOf("light", tokens, { visualMap: { color: ["#d94e5d", "#50a3ba"] } });
    assert.deepEqual([themed.scale, themed.midpointScale], [["#50a3ba", "#d94e5d"], ["#50a3ba", "#d94e5d"]]);
});

test("the text at a mark line has a ground in the colour of the surface that lets the values under it show through", () => {
    const ground = (mode, tokens, custom) => themeObject(mode, undefined, custom, tokens).markLine.label.backgroundColor;
    assert.equal(ground("light", {}), "rgba(255,255,255,0.75)");
    assert.equal(ground("dark", {}), "rgba(42,42,42,0.75)");
    const set = (value) => ground("light", readCssTokens((name) => (name === "--psu-chart-ground-opacity" ? value : "")));
    assert.deepEqual([set("0.5"), set("0"), set("2")], ["rgba(255,255,255,0.5)", "rgba(255,255,255,0)", "rgba(255,255,255,0.75)"], "the app's token, when it is valid");
    assert.equal(ground("light", {}, { markLine: { label: { backgroundColor: "transparent" } } }), "transparent", "the app's theme wins");
    assert.equal(ground("light", {}, { markLine: { label: { color: "#eee" } } }), "rgba(26,29,35,0.75)", "light text of the app's theme");
    const label = (own, props) => buildOption({ ...props, chartType: "bar", data: [{ m: "A", n: 1 }], x: "m", y: ["n"], markLine: [{ value: 1 }], options: { series: [{ markLine: { label: own } }] } }, {}).series[0].markLine.label;
    assert.equal(label({ color: "#fff" }).backgroundColor, "rgba(26,29,35,0.75)", "white text of -Options");
    assert.equal(label({ color: "white" }).backgroundColor, "rgba(26,29,35,0.75)");
    assert.equal(label({ color: "red" }).backgroundColor, "rgba(255,255,255,0.75)", "other names stand on the surface");
    assert.equal(label({ color: "#fff" }, { lightTheme: { markLine: { label: { backgroundColor: "#000" } } } }).backgroundColor, undefined, "the ground of the app's theme stays");
    assert.equal(label({ color: "#fff", backgroundColor: "#123456" }).backgroundColor, "#123456");
    assert.equal(label({ position: "end" }).backgroundColor, undefined, "the theme's ground stays");
});
