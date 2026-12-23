// Hostile data in every chart type: no value from the data becomes markup in a tooltip, or an object
// ECharts would read as options (a style can name an image, which the browser would request).
// Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildOption, CHART_TYPES } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";

const MARKUP = "<img src=x onerror=alert(1)>\"'";
const IMAGE = "https://example.com/x.png";
const DAY = "2026-01-0";

// the columns a type needs beyond x and y
const PROPS = {
    heatmap: { y: ["kind"], value: "v" },
    parallel: { y: ["v", "v2"] },
    bump: { groupBy: "kind" }, themeriver: { groupBy: "kind", x: "day" }, matrix: { groupBy: "kind" },
    calendar: { x: "day" },
    gantt: { groupBy: "kind", start: "start", end: "end" }, events: { groupBy: "kind", start: "start" },
    sankey: { groupBy: "kind" }, graph: { groupBy: "kind" },
    treemap: { path: ["name", "kind"], value: "v" }, sunburst: { path: ["name", "kind"], value: "v" }, tree: { path: ["name", "kind"], value: "v" },
    pie: { value: "v" }
};

// styles of a type with a tooltip of their own
const VARIANTS = {
    gauge: ["ring", "grade", "progress", "needle"].map((gaugeStyle) => ({ gaugeStyle })),
    line: [{ x: "day", groupBy: "kind", trend: "linear", trendTarget: 10, forecast: 30 }]
};

const rowsWith = (text) => [1, 2, 3].map((i) => ({
    name: `${text}${i}`, kind: `${text}${i % 2}`, day: `${DAY}${i}T00:00:00`, v: i, v2: i + 1,
    source: `${text}${i}`, target: `${text}t${i}`, start: `${DAY}${i}T00:00:00`, end: `${DAY}${i + 1}T00:00:00`,
    open: 1, close: 2, low: 0, high: 3, volume: 5
}));

const propsOf = (chartType, data) => ({ chartType, data, x: "name", y: ["v"], ...PROPS[chartType] });

/** Every object below value, with the path to it. */
function* objectsIn(value, path = "option", seen = new Set()) {
    if (value === null || typeof value !== "object" || seen.has(value)) return;
    seen.add(value);
    yield [path, value];
    for (const [key, child] of Object.entries(value)) yield* objectsIn(child, `${path}.${key}`, seen);
}

/** What ECharts gives a tooltip formatter for each item of a series, near enough for the names in it. */
function paramsOf(series, seriesIndex) {
    const flat = (item) => [item, ...(item?.children ?? []).flatMap(flat)];
    const items = [...(series.data ?? []).flatMap(flat), ...(series.links ?? []).map((link) => ({ ...link, edge: true }))];
    return items.map((item, dataIndex) => {
        const data = item !== null && typeof item === "object" && !Array.isArray(item) ? item : { value: item };
        return {
            componentType: "series", seriesType: series.type, seriesIndex, seriesName: series.name ?? "", dataIndex, data: item,
            dataType: data.edge ? "edge" : "node", name: data.name ?? MARKUP, value: data.value ?? 0, axisValue: MARKUP, axisValueLabel: MARKUP, marker: "", color: "#000", percent: 1,
            treePathInfo: [{ name: "" }, { name: data.name ?? MARKUP }],
            treeAncestors: [{ name: "" }, { name: data.name ?? MARKUP }]
        };
    });
}

/** Every text the chart's tooltip formatters return for the items of its series. */
function tooltipsOf(props) {
    const option = buildOption(props, {});
    const series = [option.series].flat();
    const all = series.flatMap(paramsOf);
    const formatters = [option.tooltip?.formatter, ...series.flatMap((s) => [s.tooltip?.formatter, s.markPoint?.tooltip?.formatter])].filter((f) => typeof f === "function");
    return formatters.flatMap((formatter) => {
        const texts = [...all, all].flatMap((params) => {
            try {
                return [String(formatter(params))];
            } catch {
                return []; // an item of another series, or a list where the chart gets one item
            }
        });
        assert.ok(texts.some((text) => text !== ""), "the formatter returned a text");
        return texts;
    });
}

for (const type of CHART_TYPES) {
    test(`${type}: an object in the data does not reach the option`, () => {
        const columns = Object.keys(rowsWith("a")[0]);
        for (const column of columns) {
            const data = rowsWith("a");
            data[0][column] = { value: "Mon", name: "Mon", textStyle: { backgroundColor: { image: IMAGE } }, itemStyle: { color: { image: IMAGE } } };
            for (const [path, value] of objectsIn(buildOption(propsOf(type, data), {}))) assert.notEqual(value.image, IMAGE, `-${column}: ${path}`);
        }
    });

    // each set of props is one place a name can stand in: the values, a template, the names of the columns
    test(`${type}: names from the data are text in the tooltip`, () => {
        for (const extra of [{}, { tooltipTemplate: "{name}" }, { groupBy: "kind" }, { y: ["v", "v2"], stacked: true }, ...(VARIANTS[type] ?? [])]) {
            const own = Boolean(VARIANTS[type]?.includes(extra)) || extra.tooltipTemplate;
            for (const text of tooltipsOf({ ...propsOf(type, rowsWith(MARKUP)), ...(PROPS[type] && !own ? {} : extra) })) assert.doesNotMatch(text, /<img/);
        }
    });
}

test("the names of the columns are text in the tooltip", () => {
    const column = `size ${MARKUP}`;
    const rows = rowsWith("a").map((row) => ({ ...row, [column]: 3, [`text ${MARKUP}`]: MARKUP }));
    for (const props of [
        { chartType: "events", x: "name", start: "start", size: column },
        { chartType: "parallel", y: ["v", column, `text ${MARKUP}`] },
        { chartType: "bar", x: "name", y: ["v", column] }
    ]) {
        const texts = tooltipsOf({ data: rows, ...props });
        assert.ok(texts.some((text) => text.includes("&lt;img")), `${props.chartType}: a column's name is in the tooltip`);
        for (const text of texts) assert.doesNotMatch(text, /<img/, props.chartType);
    }
});

test("the group of a boxplot's outlier is text in the tooltip", () => {
    const data = [1, 1, 2, 2, 3, 3, 500].map((v) => ({ name: MARKUP, v }));
    const texts = tooltipsOf({ chartType: "boxplot", x: "name", y: ["v"], data });
    assert.ok(texts.some((text) => /^&lt;img.*500/.test(text)), "the outlier is in a tooltip");
    for (const text of texts) assert.doesNotMatch(text, /<img/);
});

test("a calendar's day is text in the tooltip, whatever the column holds", () => {
    const texts = tooltipsOf({ chartType: "calendar", x: "day", y: ["v"], data: [{ day: MARKUP, v: 1 }, { day: `${DAY}1`, v: 2 }] });
    assert.ok(texts.some((text) => text.startsWith("&lt;img")), "the column's text is in a tooltip");
    for (const text of texts) assert.doesNotMatch(text, /<img/);
});
