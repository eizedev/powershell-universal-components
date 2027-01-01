// Tests for the ECharts option builder. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { buildOption, dataRows, rowOf, mergeOptions, boxStats, quantile, displayName, linearFit, tooltipTracksHover, CHART_TYPES, LARGE, responsive, optionForWidth } from "../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";
import { echartsLocale, LANGUAGES } from "../../modules/PowerShellUniversal.Component.ECharts/Components/language.js";
import { textsFor, TEXT_LANGUAGES } from "../../modules/PowerShellUniversal.Component.ECharts/Components/texts.js";

const days = [
    { day: "2026-11-01T00:00:00", team: "OPS", opened: 3 },
    { day: "2026-11-01T00:00:00", team: "DEV", opened: 5 },
    { day: "2026-11-02T00:00:00", team: "OPS", opened: 4 }
];

test("line with GroupBy: one series per group, time axis, rows kept for events", () => {
    const o = buildOption({ chartType: "line", data: days, x: "Day", y: ["Opened"], groupBy: "Team" }, { locale: "en-US" });
    // groups in natural order, independent of row order
    assert.deepEqual(o.series.map((s) => s.name), ["DEV", "OPS"]);
    assert.equal(o.xAxis.type, "time");
    assert.deepEqual(o.series[1].data[1], { value: ["2026-11-02T00:00:00", 4], rowIndex: 2 });
    assert.equal(o.series[0].emphasis.focus, "series");
});

test("series names are the column names as typed, not as PSU camelCased them", () => {
    const o = buildOption({ chartType: "bar", data: days, x: "Team", y: ["Opened"] }, {});
    assert.equal(o.series[0].name, "Opened");
    assert.equal(displayName("leadTime", ["LeadTime"]), "LeadTime");
});

test("category bars align values to categories and stack", () => {
    const rows = [{ m: "Jan", a: 1, b: 2 }, { m: "Feb", a: 3, b: 4 }];
    const o = buildOption({ chartType: "bar", data: rows, x: "m", y: ["a", "b"], stacked: true }, {});
    assert.deepEqual(o.xAxis.data, ["Jan", "Feb"]);
    assert.deepEqual(o.series[1].data.map((d) => d.value), [2, 4]);
    assert.equal(o.series[0].stack, "total");
});

test("horizontal bars swap the axes", () => {
    const o = buildOption({ chartType: "bar", data: [{ n: "x", v: 1 }], x: "n", y: ["v"], horizontal: true }, {});
    assert.equal(o.yAxis.type, "category");
    assert.equal(o.yAxis.inverse, true);
    assert.equal(o.xAxis[0].type, "value");
});

test("secondary axis", () => {
    const rows = [{ m: "Jan", revenue: 10, margin: 0.2 }];
    const o = buildOption({ chartType: "bar", data: rows, x: "m", y: ["revenue", "margin"], secondaryY: ["Margin"] }, {});
    assert.equal(o.yAxis.length, 2);
    assert.equal(o.series[1].yAxisIndex, 1);
});

test("markLine: statistics per series, fixed line once", () => {
    const rows = [{ m: "a", x: 1, y: 2 }];
    const o = buildOption({ chartType: "line", data: rows, x: "m", y: ["x", "y"], markLine: ["median", { value: 48, name: "SLA" }] }, {});
    assert.equal(o.series[0].markLine.data.length, 2);
    assert.equal(o.series[1].markLine.data.length, 1);
    assert.equal(o.series[0].markLine.data[1].yAxis, 48);
});

// the label side of each statistic line: [series][line] -> position (its own, else the series' markLine's)
const statLabels = (o) => o.series.map((s) => (s.markLine ? s.markLine.data.filter((d) => d.type).map((d) => (d.label || s.markLine.label).position) : []));

test("markLine: the higher statistic line is labelled above, the lower one below, whichever series it is", () => {
    const rows = [{ d: "1", a: 2, b: 5 }, { d: "2", a: 4, b: 7 }];
    // second series higher: before, its label faced the first one's and both overlapped
    assert.deepEqual(statLabels(buildOption({ chartType: "line", data: rows, x: "d", y: ["a", "b"], markLine: ["average"] }, {})), [["insideEndBottom"], ["insideEndTop"]]);
    // first series higher: as before
    assert.deepEqual(statLabels(buildOption({ chartType: "line", data: rows, x: "d", y: ["b", "a"], markLine: ["average"] }, {})), [["insideEndTop"], ["insideEndBottom"]]);
    // one series: above its line, as before, and a position from -Options for its markLine still applies
    const one = buildOption({ chartType: "line", data: rows, x: "d", y: ["a"], markLine: ["average"], options: { series: [{ markLine: { label: { position: "end" } } }] } }, {});
    assert.equal(one.series[0].markLine.data[0].label, undefined);
    assert.equal(one.series[0].markLine.label.position, "end");
    assert.deepEqual(statLabels(buildOption({ chartType: "line", data: rows, x: "d", y: ["a"], markLine: ["average"] }, {})), [["insideEndTop"]]);
});

test("markLine: each statistic is ordered on its own, a middle line's label faces away from its nearer neighbour", () => {
    // averages a 3, b 6, c 10: b is nearer to a, so its label goes above; maxima a 4, b 7, c 12 alike
    const rows = [{ d: "1", a: 2, b: 5, c: 8 }, { d: "2", a: 4, b: 7, c: 12 }];
    assert.deepEqual(statLabels(buildOption({ chartType: "line", data: rows, x: "d", y: ["c", "a", "b"], markLine: ["average", "max"] }, {})), [
        ["insideEndTop", "insideEndTop"],
        ["insideEndBottom", "insideEndBottom"],
        ["insideEndTop", "insideEndTop"]
    ]);
    // min of a is higher than b's, its average lower: each line by its own value
    const crossing = [{ d: "1", a: 5, b: 1 }, { d: "2", a: 5, b: 20 }];
    assert.deepEqual(statLabels(buildOption({ chartType: "line", data: crossing, x: "d", y: ["a", "b"], markLine: ["average", "min"] }, {})), [
        ["insideEndBottom", "insideEndTop"],
        ["insideEndTop", "insideEndBottom"]
    ]);
});

test("markLine: lines are compared on their own value axis, stacked series by their stacked values, median as ECharts computes it", () => {
    const rows = [{ d: "1", a: 2, b: 50 }, { d: "2", a: 4, b: 70 }];
    // b on the secondary axis: each line alone on its axis keeps the series' label above it
    const apart = buildOption({ chartType: "line", data: rows, x: "d", y: ["b", "a"], secondaryY: ["b"], markLine: ["average"] }, {});
    assert.deepEqual(statLabels(apart), [["insideEndTop"], ["insideEndTop"]]);
    assert.deepEqual(apart.series.map((s) => s.markLine.data[0].label), [undefined, undefined]);
    // also on horizontal bars, whose value axes are x axes (#374)
    const across = buildOption({ chartType: "bar", horizontal: true, data: rows, x: "d", y: ["b", "a"], secondaryY: ["b"], markLine: ["average"] }, {});
    assert.deepEqual(across.series.map((s) => s.markLine.data[0].label), [undefined, undefined]);
    // stacked: ECharts draws b's line at a + b, above a, although b alone is smaller here
    const stacked = [{ d: "1", a: 10, b: 1 }, { d: "2", a: 12, b: 1 }];
    assert.deepEqual(statLabels(buildOption({ chartType: "area", data: stacked, x: "d", y: ["a", "b"], stacked: true, markLine: ["average"] }, {})), [["insideEndBottom"], ["insideEndTop"]]);
    // median of an even count is the mean of the two middle values: a 5.5 against b 5
    const median = [{ d: "1", a: 1, b: 5 }, { d: "2", a: 10, b: 5 }, { d: "3", a: 1, b: 5 }, { d: "4", a: 10, b: 5 }];
    assert.deepEqual(statLabels(buildOption({ chartType: "bar", data: median, x: "d", y: ["b", "a"], markLine: ["median"] }, {})), [["insideEndBottom"], ["insideEndTop"]]);
});

// the same drawn by the module's ECharts (server-side rendering): the two "Average" labels do not overlap
const echartsUrl = new URL("../../modules/PowerShellUniversal.Component.ECharts/node_modules/echarts/index.js", import.meta.url);
test("markLine: ECharts draws the labels of close averages apart, also on horizontal bars", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    // averages 10.9 and 11.5: the second series is higher
    const rows = Array.from({ length: 10 }, (_, i) => ({ d: String(i), a: 10 + (i % 3), b: 11 + (i % 2) }));
    for (const extra of [{ chartType: "line" }, { chartType: "bar", horizontal: true }]) {
        const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 700, height: 400 });
        chart.setOption({ ...buildOption({ ...extra, data: rows, x: "d", y: ["a", "b"], markLine: ["average"] }, { locale: "en-US" }), animation: false });
        const boxes = chart.getZr().storage.getDisplayList(true).filter((el) => el.style && /^Average/.test(el.style.text || "")).map((el) => {
            const r = el.getBoundingRect().clone();
            r.applyTransform(el.getComputedTransform());
            return r;
        });
        chart.dispose();
        assert.equal(boxes.length, 2, extra.chartType);
        assert.equal(boxes[0].intersect(boxes[1]), false, `${extra.chartType}${extra.horizontal ? " horizontal" : ""}: labels overlap`);
    }
});

// -XTitle at the end of an upright x axis, drawn by the module's ECharts (server-side rendering): the
// narrow rule's smaller margins keep its room (#397); lying, it names the category axis above the plot
test("-XTitle is drawn whole at 375 px, upright and horizontal; a long one takes at most 30 % (#397)", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    const { fitPlot } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const { SIZES } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js");
    const rows = [{ Host: "db01", Iops: 1200 }, { Host: "db02", Iops: 900 }, { Host: "web01", Iops: 400 }];
    const long = "Input/output operations per second, measured on the storage tier";
    assert.equal(long.length, 64);
    const cases = [{ chartType: "bar" }, { chartType: "line", xTitle: "Requests per second" }, { chartType: "bar", horizontal: true }, { chartType: "bar", xTitle: long }, { chartType: "line", xTitle: long }];
    for (const extra of cases) {
        const props = { data: rows, x: "Host", y: ["Iops"], xTitle: "IOPS", ...extra };
        const label = `${extra.chartType}${extra.horizontal ? " horizontal" : ""} "${props.xTitle}"`;
        const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 375, height: 300 });
        try {
            // as EChart.jsx draws: the width rules, then the plot placed for the chart's size
            const base = buildOption(props, { locale: "en-US" });
            chart.setOption({ ...fitPlot(optionForWidth(base, responsive(base, props, { locale: "en-US" }), 375), { width: 375, height: 300 }, undefined, SIZES), animation: false });
            // the name as drawn: whole, or its start with ECharts' ellipsis
            const names = chart.getZr().storage.getDisplayList(true).filter((el) => el.style && typeof el.style.text === "string" && el.style.text.length > 1 && (el.style.text === props.xTitle || (el.style.text.endsWith("...") && props.xTitle.startsWith(el.style.text.slice(0, -3).trim())))).map((el) => {
                const r = el.getBoundingRect().clone();
                r.applyTransform(el.getComputedTransform());
                return r;
            });
            assert.equal(names.length, 1, `${label}: -XTitle drawn`);
            assert.ok(names[0].x >= 0 && names[0].x + names[0].width <= 375, `${label}: inside the chart (${names[0].x}..${names[0].x + names[0].width})`);
            // the plot reaches at least to the edge of the name's room: 70 % of the width
            const plot = chart.getModel().getComponent("grid").coordinateSystem.getRect();
            assert.ok(plot.x + plot.width >= 375 * (1 - SIZES.endNameShare) - 1, `${label}: plot ends at ${plot.x + plot.width}`);
        } finally {
            chart.dispose();
        }
    }
    // -Options wins: its grid right and its nameTruncate stay
    const props = { chartType: "bar", data: rows, x: "Host", y: ["Iops"], xTitle: long, options: { grid: { right: 200 }, xAxis: { nameTruncate: { maxWidth: 150 } } } };
    const own = fitPlot(buildOption(props, { locale: "en-US" }), { width: 375, height: 300 }, props.options, SIZES);
    assert.equal(own.grid.right, 200);
    assert.deepEqual(own.xAxis.nameTruncate, { maxWidth: 150 });
    // a wider share from the page: the cap follows it
    assert.equal(fitPlot(buildOption({ ...props, options: undefined }, { locale: "en-US" }), { width: 800, height: 300 }, undefined, { ...SIZES, endNameShare: 0.4 }).grid.right, 320);
});

// the toolbox's icons below a title, drawn by the module's ECharts: the right axis of -SecondaryY ends
// at the top right under them unless gridOf leaves a row for them (#388)
test("-Title and -SecondaryY: the right axis' top label and its name stay clear of the toolbox at 375, 600 and 800 px (#388)", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    const { fitPlot } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const { SIZES } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js");
    const rows = [{ Host: "db01", Iops: 1200, Latency: 30 }, { Host: "db02", Iops: 900, Latency: 12 }, { Host: "web01", Iops: 400, Latency: 8 }];
    const box = (el) => { const r = el.getBoundingRect().clone(); r.applyTransform(el.getComputedTransform()); return r; };
    const cases = [{ title: "Storage" }, { title: "Storage", subtitle: "Last 24 hours" }, { title: "Storage", secondaryTitle: "Latency in ms" }, { title: "Storage", legend: "top" }];
    for (const width of [375, 600, 800]) {
        for (const extra of cases) {
            const props = { chartType: "bar", data: rows, x: "Host", y: ["Iops", "Latency"], secondaryY: ["Latency"], ...extra };
            const label = `${width} px ${JSON.stringify(extra)}`;
            const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width, height: 400 });
            try {
                // as EChart.jsx draws: the width rules, then the plot placed for the chart's size
                const base = buildOption(props, { locale: "en-US" });
                chart.setOption({ ...fitPlot(optionForWidth(base, responsive(base, props, { locale: "en-US" }), width), { width, height: 400 }, undefined, SIZES), animation: false });
                // the icons as drawn, without the toolbox's empty padding
                const icons = [];
                chart.getViewOfComponentModel(chart.getModel().getComponent("toolbox")).group.traverse((el) => { if (el.type === "path" && !el.invisible) icons.push(box(el)); });
                assert.ok(icons.length > 0, `${label}: toolbox drawn`);
                const texts = chart.getZr().storage.getDisplayList(true).filter((el) => el.style && typeof el.style.text === "string" && el.style.text);
                const right = chart.getModel().getComponent("yAxis", 1).axis;
                const top = String(right.scale.getTicks().at(-1).value);
                const names = [top, extra.secondaryTitle].filter(Boolean);
                for (const name of names) assert.ok(texts.some((t) => t.style.text === name), `${label}: "${name}" drawn`);
                const under = texts.filter((t) => names.includes(t.style.text) && icons.some((i) => box(t).intersect(i))).map((t) => t.style.text);
                assert.deepEqual(under, [], `${label}: under the toolbox`);
            } finally {
                chart.dispose();
            }
        }
    }
    // -Options wins: its grid top stays, also as drawn (width rules and fitPlot) at every width
    const own = { chartType: "bar", data: rows, x: "Host", y: ["Iops", "Latency"], secondaryY: ["Latency"], title: "Storage", options: { grid: { top: 30 } } };
    for (const width of [375, 600, 800]) {
        const base = buildOption(own, { locale: "en-US" });
        assert.equal(fitPlot(optionForWidth(base, responsive(base, own, { locale: "en-US" }), width), { width, height: 400 }, own.options, SIZES).grid.top, 30, `${width} px`);
    }
    // without a title, a toolbox or a right axis no row is added
    const plain = { chartType: "bar", data: rows, x: "Host", y: ["Iops", "Latency"], title: "Storage" };
    assert.equal(buildOption({ ...plain, secondaryY: ["Latency"], toolbox: false }, {}).grid.top, buildOption({ ...plain, toolbox: false }, {}).grid.top);
    assert.equal(buildOption({ ...plain, secondaryY: ["Latency"], title: undefined }, {}).grid.top, buildOption({ ...plain, title: undefined }, {}).grid.top);
});

test("-XTitle room: follows the width on resize, short to long names at 800 px, a share of 0 and 100 %, only where a name is drawn (#397)", async () => {
    const { fitPlot } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const { SIZES } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js");
    const { layoutKeyOf } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/responsive.js");
    const rows = [{ Host: "db01", Iops: 1200 }, { Host: "db02", Iops: 900 }];
    const long = "Input/output operations per second, measured on the storage tier";
    // as EChart.jsx draws: the width rules, then fitPlot with the page's sizes
    const drawn = (props, width, sizes = SIZES) => {
        const base = buildOption(props, { locale: "en-US" });
        return fitPlot(optionForWidth(base, responsive(base, props, { locale: "en-US" }), width), { width, height: 300 }, props.options, sizes);
    };
    const bar = { chartType: "bar", data: rows, x: "Host", y: ["Iops"], xTitle: long };
    // a resize within a band draws again, so the room follows the width: 1200 to 540 (wide), 375 to 520 (narrow)
    for (const [from, to] of [[1200, 540], [375, 520]]) {
        assert.notEqual(layoutKeyOf(from, 300, buildOption(bar, {}), bar), layoutKeyOf(to, 300, buildOption(bar, {}), bar), `${from} -> ${to}`);
        assert.equal(drawn(bar, to).grid.right, Math.round(to * SIZES.endNameShare), `${to}: the room of the new width`);
    }
    // a chart without such a name keeps one key per band
    const plain = { ...bar, xTitle: undefined };
    assert.equal(layoutKeyOf(1200, 300, buildOption(plain, {}), plain), layoutKeyOf(540, 300, buildOption(plain, {}), plain));
    // 800 px: a short and a medium name get their room, a long one 30 % and an ellipsis
    for (const [xTitle, right, cut] of [["IOPS", 48, false], ["Requests per second", 168, false], [long, 240, true]]) {
        const o = drawn({ ...bar, xTitle }, 800);
        assert.equal(o.grid.right, right, xTitle);
        assert.equal(Boolean(o.xAxis.nameTruncate), cut, xTitle);
    }
    // a share of 0: no room, the name is hidden; 100 %: at most half of the width right of the grid's left edge
    const none = drawn(bar, 375, { ...SIZES, endNameShare: 0 });
    assert.deepEqual([none.grid.right, none.xAxis.nameTruncate.maxWidth], [0, 0]);
    const all = drawn(bar, 375, { ...SIZES, endNameShare: 1 });
    assert.equal(all.grid.right, Math.floor((375 - all.grid.left) / 2));
    // a chart that draws no -XTitle at the end of its axis reserves no room for it: the grid is the one without -XTitle
    const at = "2026-11-01T10:00:00Z";
    for (const props of [
        { chartType: "strip", data: rows, x: "Host", y: ["Iops"] },
        { chartType: "events", data: [{ svc: "a", at }], x: "svc", start: "at" },
        { chartType: "candlestick", data: [{ date: "2026-01-01", open: 1, close: 2, low: 0.5, high: 3 }], x: "date" },
        { chartType: "gantt", data: [{ Job: "a", Start: at, End: "2026-11-01T11:00:00Z" }], x: "Job", start: "Start", end: "End" }
    ]) {
        const grid = drawn({ ...props, xTitle: long }, 800).grid;
        assert.deepEqual(grid, drawn(props, 800).grid, props.chartType);
        for (const g of [grid].flat()) assert.equal(g.right, 24, props.chartType);
    }
});

test("strip: one point per value in its category, the row in the tooltip, random spread above the limit (#353)", async () => {
    const { STRIP_NO_OVERLAP } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/distribution.js");
    const rows = [{ team: "b", h: 3, prio: "High", ticket: "T1" }, { team: "a", h: 1, prio: "Low", ticket: "T2" }, { team: "a", h: null, prio: "Low", ticket: "T3" }];
    const o = buildOption({ chartType: "strip", data: rows, x: "team", y: ["h"], groupBy: "prio" }, { locale: "en-US" });
    assert.deepEqual(o.xAxis.data, ["a", "b"]);
    assert.equal(o.xAxis.jitterOverlap, false);
    assert.ok(o.xAxis.jitter > 0);
    // one series per -GroupBy value; the row without a value is no point
    assert.deepEqual(o.series.map((s) => [s.name, s.data.map((d) => d.value)]), [["High", [[1, 3]]], ["Low", [[0, 1]]]]);
    const tip = String(o.tooltip.formatter({ marker: "", seriesName: "High", value: [1, 3], data: o.series[0].data[0] }));
    assert.match(tip, /<b>b<\/b> · High/);
    assert.match(tip, /ticket: T1/);
    // horizontal: categories on the y axis
    const h = buildOption({ chartType: "strip", data: rows, x: "team", y: ["h"], horizontal: true }, {});
    assert.deepEqual(h.yAxis.data, ["a", "b"]);
    assert.deepEqual(h.series[0].data.map((d) => d.value), [[3, 1], [1, 0]]);
    assert.equal(h.yAxis.jitterOverlap, false);
    // data from outside is escaped in the tooltip
    const evil = buildOption({ chartType: "strip", data: [{ team: "<img src=x onerror=alert(1)>", h: 1, note: "<b>x</b>" }], x: "team", y: ["h"] }, {});
    const evilTip = String(evil.tooltip.formatter({ marker: "", seriesName: "h", value: [0, 1], data: evil.series[0].data[0] }));
    assert.ok(!evilTip.includes("<img") && !evilTip.includes("<b>x"), evilTip);
    const many = Array.from({ length: STRIP_NO_OVERLAP + 1 }, (_, i) => ({ team: String(i % 3), h: i }));
    assert.equal(buildOption({ chartType: "strip", data: many, x: "team", y: ["h"] }, {}).xAxis.jitterOverlap, true);
});

test("strip: ECharts draws the points of a category side by side where the band has room (#353)", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    // 120 points on 8 values per category: on one line they would lie on top of each other
    const rows = Array.from({ length: 240 }, (_, i) => ({ team: i % 2 ? "a" : "b", h: (i % 8) * 5 }));
    // the band along the category axis needs room for 15 points side by side: the chart is wide when
    // the categories run along x, and high with -Horizontal
    for (const horizontal of [false, true]) {
        const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: horizontal ? 400 : 700, height: horizontal ? 700 : 400 });
        chart.setOption({ ...buildOption({ chartType: "strip", data: rows, x: "team", y: ["h"], horizontal }, {}), animation: false });
        const points = chart.getZr().storage.getDisplayList(true).filter((el) => el.shape && el.shape.symbolType)
            .map((el) => { const r = el.getBoundingRect().clone(); r.applyTransform(el.getComputedTransform()); return [r.x + r.width / 2, r.y + r.height / 2]; });
        chart.dispose();
        assert.equal(points.length, 240, `horizontal ${horizontal}: points drawn`);
        let overlaps = 0;
        for (let i = 0; i < points.length; i++) {
            for (let j = i + 1; j < points.length; j++) {
                if (Math.hypot(points[i][0] - points[j][0], points[i][1] - points[j][1]) < 5.9) overlaps++;
            }
        }
        assert.equal(overlaps, 0, `horizontal ${horizontal}: points overlap`);
    }
});

test("events: Grid for many lanes, Lanes for few or when asked; one zoom range for every lane (#354)", async () => {
    const { eventsForHeight, LANE_PX } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/events.js");
    const rowsFor = (n) => Array.from({ length: n * 2 }, (_, i) => ({ svc: `s${i % n}`, at: `2026-11-0${1 + (i % 9)}T10:00:00Z`, kind: i % 3 ? "Change" : "Incident", users: i + 1 }));
    const props = (n, extra = {}) => ({ chartType: "events", data: rowsFor(n), x: "svc", start: "at", groupBy: "kind", size: "users", ...extra });
    const five = buildOption(props(5), { locale: "en-US" });
    // without a height: the Grid option, with what Lanes needs aside
    assert.deepEqual(five.yAxis.data, ["s0", "s1", "s2", "s3", "s4"]);
    assert.equal(five.eventLanes.lanes.length, 5);
    const lanes = eventsForHeight(five, 400);
    // a line per lane, and one never drawn that takes the mouse's zoom for all of them
    assert.equal(lanes.singleAxis.length, 6);
    assert.equal(lanes.singleAxis[5].axisLine.show, false);
    assert.equal(lanes.eventLanes, undefined);
    assert.equal(lanes.xAxis, undefined);
    // every lane has the same time range, so one zoom moves them together
    assert.equal(new Set(lanes.singleAxis.map((a) => `${a.min}-${a.max}`)).size, 1);
    assert.ok(lanes.dataZoom.every((z) => z.singleAxisIndex.length === 6));
    // the time labels only below the last line, clear of the largest circle
    assert.deepEqual(lanes.singleAxis.map((a) => a.axisLabel.show), [false, false, false, false, true, false]);
    assert.ok(lanes.singleAxis[4].axisLabel.margin >= 15);
    // one series per group and lane, each point on its lane
    assert.ok(lanes.series.every((s) => s.data.every((d) => rowFor(s, d))));
    function rowFor(s, d) {
        return `s${s.singleAxisIndex}` === rowsFor(5)[d.rowIndex].svc;
    }
    // Auto: below LANE_PX per lane the Grid; asked for, the style stays
    assert.equal(eventsForHeight(five, 5 * LANE_PX - 1).singleAxis, undefined);
    assert.equal(eventsForHeight(buildOption(props(20), {}), 400).singleAxis, undefined);
    assert.equal(eventsForHeight(buildOption(props(20, { eventStyle: "lanes" }), {}), 400).singleAxis.length, 21);
    assert.equal(eventsForHeight(five, 8 * LANE_PX).singleAxis.length, 6, "8 lanes fit 400 px");
    // Grid names every lane, long names cut
    assert.equal(buildOption(props(20), {}).yAxis.axisLabel.interval, 0);
    assert.equal(buildOption(props(5, { eventStyle: "grid" }), {}).eventLanes, undefined);
    // -Size: larger values, larger circles
    const sizes = five.series.flatMap((s) => s.data.map((d) => [rowsFor(5)[d.rowIndex].users, d.symbolSize])).sort((a, b) => a[0] - b[0]);
    assert.ok(sizes[0][1] < sizes[sizes.length - 1][1]);
    // the tooltip names lane, group and time; data from outside is escaped
    const tip = String(five.tooltip.formatter({ marker: "", seriesName: "Incident", data: five.series[1].data[0] }));
    assert.match(tip, /<b>s0<\/b> · Incident/);
    const evil = buildOption({ chartType: "events", data: [{ svc: "<img src=x onerror=alert(1)>", at: "2026-11-01T10:00:00Z" }], x: "svc", start: "at" }, {});
    assert.ok(!String(evil.tooltip.formatter({ marker: "", seriesName: "svc", data: evil.series[0].data[0] })).includes("<img"));
    // -ColorMap and -Options reach every lane of a group, as in the Grid
    const styled = eventsForHeight(buildOption(props(5, { colorMap: [{ name: "Incident", light: "#e53935", dark: "#e53935" }], options: { series: [{ itemStyle: { borderColor: "#000" } }] } }), { locale: "en-US" }), 400);
    const incident = styled.series.filter((s) => s.name === "Incident");
    assert.equal(incident.length, 5);
    assert.ok(incident.every((s) => s.itemStyle.color === "#e53935" && s.coordinateSystem === "singleAxis"), JSON.stringify(incident[0].itemStyle));
    assert.ok(styled.series.filter((s) => s.name === "Change").every((s) => s.itemStyle.borderColor === "#000" && s.itemStyle.opacity === 0.8));
    assert.deepEqual(styled.series.map((s) => s.singleAxisIndex), lanes.series.map((s) => s.singleAxisIndex));
    // a series id set through -Options must not repeat on every lane: ECharts refuses duplicate ids
    const withId = eventsForHeight(buildOption(props(5, { options: { series: [{ id: "first" }] } }), { locale: "en-US" }), 400);
    assert.ok(withId.series.every((s) => s.id === undefined && s.coordinateSystem === "singleAxis"));
});

test("events: ECharts draws both styles, the circles of a lane on its line (#354)", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    const { eventsForHeight } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/events.js");
    const rows = Array.from({ length: 30 }, (_, i) => ({ svc: `s${i % 5}`, at: `2026-11-${String(1 + (i % 20)).padStart(2, "0")}T10:00:00Z` }));
    for (const eventStyle of ["lanes", "grid"]) {
        const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 700, height: 400 });
        chart.setOption({ ...eventsForHeight(buildOption({ chartType: "events", data: rows, x: "svc", start: "at", eventStyle }, {}), 400), animation: false });
        const circles = chart.getZr().storage.getDisplayList(true).filter((el) => el.shape && el.shape.symbolType)
            .map((el) => { const r = el.getBoundingRect().clone(); r.applyTransform(el.getComputedTransform()); return Math.round(r.y + r.height / 2); });
        if (eventStyle === "lanes") {
            // the lines' heights: one per lane, every circle on one of them
            const lines = chart.getModel().getComponent("singleAxis", 0) && [0, 1, 2, 3, 4].map((i) => Math.round(chart.getModel().getComponent("singleAxis", i).coordinateSystem.getRect().y));
            assert.ok(circles.every((y) => lines.includes(y)), `circles off their lines: ${[...new Set(circles)]} vs ${lines}`);
            // the mouse zooms between the lines too: the hidden axis holds every point of the lanes' area
            const x = Math.round(chart.getModel().getComponent("singleAxis", 0).coordinateSystem.getRect().x) + 50;
            assert.ok(chart.containPixel({ singleAxisIndex: 5 }, [x, Math.round((lines[1] + lines[2]) / 2)]));
        }
        chart.dispose();
        assert.equal(circles.length, 30, eventStyle);
    }
});

test("every formatter returns a string", () => {
    const o = buildOption({ chartType: "line", data: days, x: "day", y: ["opened"], dataLabels: true }, {});
    const label = o.series[0].label.formatter({ value: ["x", 5] });
    assert.equal(typeof label, "string");
    assert.equal(typeof o.tooltip.axisPointer.label.formatter({ axisDimension: "y", value: 37.8295197 }), "string");
    assert.equal(o.tooltip.axisPointer.label.formatter({ axisDimension: "y", value: 37.8295197 }), "37.83");
});

test("pie and donut", () => {
    const rows = [{ s: "Open", c: 2 }, { s: "Closed", c: 6 }];
    const donut = buildOption({ chartType: "donut", data: rows, x: "s", y: ["c"] }, {});
    assert.deepEqual(donut.series[0].radius, ["45%", "72%"]);
    assert.equal(donut.series[0].data[1].name, "Closed");
    assert.equal(buildOption({ chartType: "pie", data: rows, x: "s", y: ["c"], dataLabels: false }, {}).series[0].label.show, false);
});

test("boxplot statistics", () => {
    assert.equal(quantile([1, 2, 3, 4], 0.5), 2.5);
    const s = boxStats([1, 2, 3, 4, 5, 6, 7, 8, 100]);
    assert.deepEqual(s.box, [1, 3, 5, 7, 8]);
    assert.deepEqual(s.outliers, [100]);
    const o = buildOption({ chartType: "boxplot", data: [{ g: "a", v: 1 }, { g: "a", v: 3 }, { g: "b", v: 2 }], x: "g", y: ["v"] }, {});
    assert.deepEqual(o.xAxis.data, ["a", "b"]);
});

test("histogram bins and median line", () => {
    const rows = Array.from({ length: 100 }, (_, i) => ({ h: i }));
    const o = buildOption({ chartType: "histogram", data: rows, y: ["h"], bins: 10 }, { locale: "en-US" });
    assert.equal(o.series[0].data.length, 10);
    assert.equal(o.series[0].data.reduce((a, b) => a + b, 0), 100);
    assert.equal(o.series[0].markLine.data[0].name, "Median");
});

test("waterfall running total", () => {
    const rows = [{ s: "Start", v: 100 }, { s: "Cost", v: -30 }, { s: "End", v: 0 }];
    const o = buildOption({ chartType: "waterfall", data: rows, x: "s", y: ["v"], totals: ["End"] }, {});
    assert.deepEqual(o.series[0].data, [0, 70, 0]);
    assert.deepEqual(o.series[1].data.map((d) => d.value), [100, 30, 70]);
});

test("treemap hierarchy from path columns", () => {
    const rows = [{ r: "EU", c: "DE", v: 2 }, { r: "EU", c: "FR", v: 1 }, { r: "US", c: "US", v: 3 }];
    const o = buildOption({ chartType: "treemap", data: rows, path: ["r", "c"], y: ["v"] }, {});
    assert.equal(o.series[0].data.length, 2);
    assert.equal(o.series[0].data[0].children.length, 2);
});

test("sankey links and candlestick with volume", () => {
    const s = buildOption({ chartType: "sankey", data: [{ source: "a", target: "b", value: 2 }] }, {});
    assert.deepEqual(s.series[0].data.map((d) => d.name), ["a", "b"]);
    const c = buildOption({ chartType: "candlestick", data: [{ date: "2026-01-01", open: 1, close: 2, low: 0.5, high: 3, volume: 10 }], x: "date" }, {});
    assert.equal(c.grid.length, 2);
    assert.deepEqual(c.series[0].data[0].value, [1, 2, 0.5, 3]);
});

test("candlestick: the volume bars start at zero, the prices near the lowest one", () => {
    const data = [1, 2, 3, 4, 5].map((i) => ({ date: `D${i}`, open: 10, close: 11, low: 9, high: 12, volume: 1000 + 100 * i }));
    const scaled = (rows) => buildOption({ chartType: "candlestick", data: rows, x: "date" }, {}).yAxis.map((a) => a.scale);
    assert.deepEqual(scaled(data), [true, false]);
    assert.deepEqual([scaled(data.map((d) => ({ ...d, volume: undefined })).map((d) => JSON.parse(JSON.stringify(d))))].flat(), [true]);
});

test("candlestick writes an object on the x axis as text, so it is no style that loads an image", () => {
    const styled = { value: "Mon", textStyle: { backgroundColor: { image: "https://example.com/x.png" } } };
    const price = { open: 1, close: 2, low: 0.5, high: 3 };
    const o = buildOption({ chartType: "candlestick", data: [styled, "Tue", 3, null].map((date) => ({ date, ...price, volume: 1 })), x: "date" }, {});
    assert.equal(o.xAxis.length, 2);
    for (const axis of o.xAxis) assert.deepEqual(axis.data, ["[object Object]", "Tue", 3, null]);
});

test("candlestick: dates show as dates on the axis, the pointer and the slider, and the axis keeps the values", () => {
    const show = (dates, props = {}) => {
        const o = buildOption({ chartType: "candlestick", data: dates.map((date) => ({ date, open: 1, close: 2, low: 0.5, high: 3, volume: 1 })), x: "date", ...props }, { locale: "en-GB" });
        assert.deepEqual(o.xAxis[0].data, dates);
        const texts = dates.map((d) => o.xAxis[1].axisLabel.formatter(d));
        assert.deepEqual(dates.map((value) => o.xAxis[0].axisPointer.label.formatter({ value })), texts);
        assert.deepEqual(dates.map((d, i) => o.dataZoom[1].labelFormatter(i, d)), texts);
        return texts;
    };
    assert.deepEqual(show(["2026-08-10T00:00:00.0000000", "2026-08-11T00:00:00", null]), ["10 Aug 2026", "11 Aug 2026", ""]);
    // a day of a server east of the reader stays that day
    assert.deepEqual(show(["2026-08-10T00:00:00.0000000+14:00", "2026-08-11T00:00:00+14:00"]), ["10 Aug 2026", "11 Aug 2026"]);
    assert.deepEqual(show(["2026-08-10T00:00:00", "2026-08-10T09:30:00"]), ["10 Aug 2026, 00:00", "10 Aug 2026, 09:30"]);
    assert.deepEqual(show(["2026-08-10T09:30:00"], { xFormat: "time" }), ["09:30"]);
    assert.deepEqual(show(["10.08.", "2026-08-10", "Tue"]), ["10.08.", "2026-08-10", "Tue"]);
});

test("a day without a time starts at that day's midnight in every time zone: gantt, events, areas, breaks and trends (#731)", () => {
    const script = `
        import { buildOption } from "./modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js";
        const days = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05"];
        const rows = days.map((day, i) => ({ day, end: "2026-11-06", lane: "a", v: 10 * (i + 1) }));
        const build = (props) => buildOption({ data: rows, ...props }, { locale: "en-GB" });
        const line = build({ chartType: "line", x: "day", y: ["v"], markArea: [{ from: days[0], to: days[1] }], breaks: [{ start: days[1], end: days[2] }], trend: "linear" });
        const axis = [line.xAxis].flat()[0];
        const area = line.series.find((s) => s.markArea).markArea.data[0];
        const trend = line.series.find((s) => /trend/.test(s.name)).data;
        const gantt = build({ chartType: "gantt", x: "lane", start: "day", end: "end" });
        const events = build({ chartType: "events", x: "lane", start: "day" });
        const first = JSON.stringify(events.series).match(/1793\\d{9}/)[0];
        const starts = [area[0].xAxis, area[1].xAxis, axis.breaks[0].start, axis.breaks[0].end, [trend[0]].flat()[0], gantt.series[0].data[0].value[1], Number(first)];
        console.log(JSON.stringify(starts.map((ms) => new Date(ms).getDate() + ":" + new Date(ms).getHours())));`;
    for (const TZ of ["America/New_York", "Pacific/Auckland"]) {
        const run = spawnSync(process.execPath, ["--input-type=module", "-e", script], { env: { ...process.env, TZ }, encoding: "utf8", cwd: new URL("../../", import.meta.url) });
        assert.deepEqual(JSON.parse(run.stdout || "[]"), ["2:0", "3:0", "3:0", "4:0", "2:0", "2:0", "2:0"], TZ + run.stderr);
    }
});

test("candlestick: -Zoom shows what it names, and Auto the wheel and the slider", () => {
    const price = { date: "Mon", open: 1, close: 2, low: 0.5, high: 3 };
    for (const [zoom, types] of [[undefined, ["inside", "slider"]], ["Auto", ["inside", "slider"]], ["Both", ["inside", "slider"]], ["Inside", ["inside"]], ["Slider", ["slider"]], ["None", []]]) {
        for (const row of [price, { ...price, volume: 1 }]) {
            const o = buildOption({ chartType: "candlestick", data: [row], x: "date", zoom }, {});
            assert.deepEqual(o.dataZoom.map((z) => z.type), types);
            const lowest = o.grid.at(-1);
            assert.equal(lowest.height === undefined && lowest.bottom < 34, !types.includes("slider"), `${zoom}: the plot takes the slider's room`);
        }
    }
});

test("large data uses plain arrays and sampling", () => {
    const rows = Array.from({ length: LARGE + 1 }, (_, i) => ({ t: i, v: i }));
    const o = buildOption({ chartType: "line", data: rows, x: "t", y: ["v"], xAxisType: "value" }, {});
    assert.ok(Array.isArray(o.series[0].data[0]));
    assert.equal(o.series[0].sampling, "lttb");
    assert.equal(o.animation, false);
});

test("mergeOptions: objects by key, arrays by index, object into every array element", () => {
    assert.deepEqual(mergeOptions({ a: { b: 1, c: 2 } }, { a: { c: 3 } }), { a: { b: 1, c: 3 } });
    assert.deepEqual(mergeOptions([{ x: 1 }, { x: 2 }], [{ y: 1 }]), [{ x: 1, y: 1 }, { x: 2 }]);
    assert.deepEqual(mergeOptions([{ x: 1 }, { x: 2 }], { y: 0 }), [{ x: 1, y: 0 }, { x: 2, y: 0 }]);
    const o = buildOption({ chartType: "bar", data: days, x: "team", y: ["opened"], options: { series: [{ itemStyle: { borderRadius: 4 } }] } }, {});
    assert.equal(o.series[0].itemStyle.borderRadius, 4);
    assert.equal(o.series[0].type, "bar");
});

test("groups sort naturally: P2 before P10", () => {
    const rows = [{ x: "a", g: "P10", v: 1 }, { x: "a", g: "P2", v: 1 }, { x: "a", g: "P1", v: 1 }];
    assert.deepEqual(buildOption({ chartType: "bar", data: rows, x: "x", y: ["v"], groupBy: "g" }, {}).series.map((s) => s.name), ["P1", "P2", "P10"]);
});

test("value labels use the short form of the format", () => {
    const o = buildOption({ chartType: "bar", data: [{ s: "a", v: 9850000 }], x: "s", y: ["v"], dataLabels: true, format: "currency:EUR" }, { locale: "de-DE" });
    assert.match(o.series[0].label.formatter({ value: 9850000 }), /9,9\sMio\.\s€/);
    assert.match(o.tooltip.valueFormatter(9850000), /9\.850\.000,00\s€/);
});

test("every chart type builds from empty data", () => {
    for (const t of CHART_TYPES) {
        assert.doesNotThrow(() => buildOption({ chartType: t, data: [] }, {}), t);
    }
    assert.throws(() => buildOption({ chartType: "nope", data: [] }, {}), /Unknown chart type/);
});

test("responsive rules for narrow containers", async () => {
    const { responsive, optionForWidth, NARROW } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js");
    const rows = [{ s: "Open", c: 2 }, { s: "Closed", c: 6 }];
    const base = buildOption({ chartType: "donut", data: rows, x: "s", y: ["c"] }, {});
    const rules = responsive(base, { chartType: "donut" }, { locale: "en-US" });
    assert.equal(rules[0].maxWidth, NARROW);
    const narrow = optionForWidth(base, rules, 390);
    assert.equal(narrow.series[0].label.position, "inside");
    assert.equal(narrow.series[0].label.formatter({ percent: 75 }), "75%");
    assert.equal(narrow.series[0].label.formatter({ percent: 2 }), "", "tiny slices stay unlabelled");
    assert.equal(narrow.series[0].data.length, 2, "data survives the merge");
    assert.notEqual(optionForWidth(base, rules, 1200).series[0].label.position, "inside");
    const barBase = buildOption({ chartType: "bar", data: rows, x: "s", y: ["c"], dataLabels: true }, {});
    const barRules = responsive(barBase, { chartType: "bar", dataLabels: true }, {});
    const bars = optionForWidth(barBase, barRules, 400);
    assert.notEqual(bars.series[0].label.show, false, "labels stay on a narrow card");
    assert.equal(bars.toolbox.feature.magicType.show, false);
    assert.equal(optionForWidth(barBase, barRules, 300).series[0].label.show, false, "and go when tiny");
    assert.equal(optionForWidth(barBase, responsive(barBase, { chartType: "bar" }, {}), 300).toolbox.show, false);
});

test("axis breaks: ISO dates on a time axis become epoch ms, none on category axes", async () => {
    const { axisBreaks } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js");
    const b = axisBreaks([{ start: "2026-11-05T18:00:00Z", end: "2026-11-06T08:00:00Z" }], "time");
    assert.equal(b[0].start, Date.parse("2026-11-05T18:00:00Z"));
    assert.equal(b[0].gap, "1%");
    assert.equal(axisBreaks([{ start: 1, end: 2 }], "category"), undefined);
    assert.equal(axisBreaks([{ start: 5, end: 2 }], "value"), undefined, "end before start is dropped");
    const o = buildOption({ chartType: "line", data: days, x: "day", y: ["opened"], breaks: [{ start: "2026-11-01T12:00:00Z", end: "2026-11-01T20:00:00Z" }] }, {});
    assert.equal(o.xAxis.breaks.length, 1);
    assert.equal(buildOption({ chartType: "bar", data: [{ s: "a", v: 1 }], x: "s", y: ["v"], yBreaks: [{ start: 100, end: 1000, gap: "5%" }] }, {}).yAxis[0].breaks[0].end, 1000);
});

test("sparkline: no axes, no legend, latest point marked", () => {
    const rows = [{ t: "a", v: 1 }, { t: "b", v: 3 }, { t: "c", v: null }];
    const o = buildOption({ chartType: "area", data: rows, x: "t", y: ["v"], sparkline: true }, {});
    assert.equal(o.xAxis.show, false);
    assert.equal(o.legend.show, false);
    assert.equal(o.toolbox, undefined);
    assert.deepEqual(o.series[0].markPoint.data[0].coord, [1, 3]);
});

test("facets: one grid per value, shared value scale", () => {
    const rows = [
        { day: "Mon", hour: "08", v: 2 }, { day: "Mon", hour: "09", v: 9 },
        { day: "Tue", hour: "08", v: 4 }, { day: "Tue", hour: "09", v: 1 },
        { day: "Wed", hour: "08", v: 3 }
    ];
    const o = buildOption({ chartType: "line", data: rows, x: "hour", y: ["v"], facet: "day", facetColumns: 2 }, {});
    assert.equal(o.grid.length, 3);
    assert.equal(o.xAxis.length, 3);
    assert.deepEqual(o.yAxis.map((a) => a.max), [9, 9, 9]);
    assert.deepEqual(o.series.map((s) => s.xAxisIndex), [0, 1, 2]);
    assert.deepEqual(o.title.map((t) => t.text), ["Mon", "Tue", "Wed"]);
    assert.ok(o.grid.every((g) => /%$/.test(g.top)), "layout in plain percent");
});

test("normalize: stacks sum to 100 %, raw values kept", () => {
    const rows = [{ m: "Jan", a: 1, b: 3 }, { m: "Feb", a: 2, b: 2 }];
    const o = buildOption({ chartType: "bar", data: rows, x: "m", y: ["a", "b"], normalize: true }, { locale: "en-US" });
    assert.deepEqual(o.series[0].data.map((d) => d.value), [25, 50]);
    assert.deepEqual(o.series[1].data.map((d) => d.raw), [3, 2]);
    assert.equal(o.yAxis[0].max({ max: 100.00000000001 }), 100.00000000001, "never clips the stack");
    assert.equal(o.yAxis[0].max({ max: 60 }), 100);
    assert.equal(o.series[1].stack, "total");
    const labelled = buildOption({ chartType: "bar", data: rows, x: "m", y: ["a", "b"], normalize: true, dataLabels: true }, {});
    assert.equal(labelled.series[0].label.position, "inside", "labels inside the stack");
});

test("zoom axis: value axis zoom for vertical bars", () => {
    const rows = [{ m: "Jan", a: 1 }];
    const o = buildOption({ chartType: "bar", data: rows, x: "m", y: ["a"], zoom: "both", zoomAxis: "y" }, {});
    assert.ok(o.dataZoom.every((z) => z.yAxisIndex !== undefined));
    assert.ok(o.dataZoom.some((z) => z.orient === "vertical"));
    const both = buildOption({ chartType: "bar", data: rows, x: "m", y: ["a"], zoom: "inside", zoomAxis: "both" }, {});
    assert.equal(both.dataZoom.length, 2);
});

test("bubble, mark area, band", () => {
    const rows = [{ x: 1, y: 2, s: 10, lo: 1, hi: 3 }, { x: 2, y: 3, s: 40, lo: 2, hi: 5 }];
    const b = buildOption({ chartType: "scatter", data: rows, x: "x", y: ["y"], size: "s", xAxisType: "value" }, {});
    assert.equal(typeof b.series[0].symbolSize, "function");
    assert.equal(Math.round(b.series[0].symbolSize([2, 3, 40])), 48);
    const t = [{ t: "2026-11-01T00:00:00Z", v: 1, lo: 0, hi: 2 }, { t: "2026-11-02T00:00:00Z", v: 2, lo: 1, hi: 4 }];
    const m = buildOption({ chartType: "line", data: t, x: "t", y: ["v"], markArea: [{ from: "2026-11-01T06:00:00Z", to: "2026-11-01T08:00:00Z", name: "Maintenance" }] }, {});
    assert.equal(m.series[0].markArea.data[0][0].xAxis, Date.parse("2026-11-01T06:00:00Z"));
    const band = buildOption({ chartType: "line", data: t, x: "t", y: ["v"], band: ["lo", "hi"] }, {});
    assert.equal(band.series.length, 3);
    assert.equal(band.series[0].stack, "__band");
    assert.deepEqual(band.series[1].data.map((d) => d[1]), [2, 3], "second band series is the width");
    assert.equal(band.series[2].name, "v");
});

test("gauge styles and gantt", () => {
    const ring = buildOption({ chartType: "gauge", data: [{ s: "A", v: 99.9 }, { s: "B", v: 98 }], x: "s", y: ["v"], gaugeStyle: "ring" }, {});
    assert.equal(ring.series.length, 2);
    const grade = buildOption({ chartType: "gauge", data: [{ v: 97 }], y: ["v"], gaugeStyle: "grade", min: 90, thresholds: [{ value: 95, color: "red" }, { value: 99, color: "orange" }, { value: 100, color: "green" }] }, {});
    assert.deepEqual(grade.series[0].axisLine.lineStyle.color.map((c) => c[1]), ["red", "orange", "green"]);
    const rows = [{ host: "srv1", start: "2026-11-05T22:00:00Z", end: "2026-11-05T23:30:00Z", state: "ok" }, { host: "srv2", start: "2026-11-05T22:30:00Z", end: "2026-11-06T01:00:00Z", state: "failed" }];
    const g = buildOption({ chartType: "gantt", data: rows, x: "host", groupBy: "state" }, {});
    assert.deepEqual(g.yAxis.data, ["srv1", "srv2"]);
    assert.deepEqual(g.series.map((s) => s.name), ["failed", "ok"]);
    assert.equal(g.series[1].data[0].value[1], Date.parse("2026-11-05T22:00:00Z"));
    assert.equal(typeof g.series[0].renderItem, "function");
});

test("zoom auto: slider with preview on time axes and many categories", () => {
    const time = buildOption({ chartType: "line", data: days, x: "day", y: ["opened"] }, {});
    assert.ok(time.dataZoom.some((z) => z.type === "slider"));
    const few = buildOption({ chartType: "bar", data: [{ s: "a", v: 1 }], x: "s", y: ["v"] }, {});
    assert.ok(few.dataZoom.every((z) => z.type === "inside"));
    const many = buildOption({ chartType: "bar", data: Array.from({ length: 61 }, (_, i) => ({ s: "c" + i, v: i })), x: "s", y: ["v"] }, {});
    assert.ok(many.dataZoom.some((z) => z.type === "slider"));
    const none = buildOption({ chartType: "line", data: days, x: "day", y: ["opened"], zoom: "none" }, {});
    assert.equal(none.dataZoom.length, 0);
});

test("ECharts locale from a language tag", () => {
    assert.equal(echartsLocale("de-DE"), "DE");
    assert.equal(echartsLocale("pt-BR"), "PT-br");
    assert.equal(echartsLocale("nb"), "nb-NO");
    assert.equal(echartsLocale("xx-YY"), "EN");
    assert.equal(echartsLocale(undefined), "EN");
});

test("locales.js registers ECharts' language files under the names of language.js", () => {
    // locales.js imports ECharts' language files, so its LOCALES are read from the source
    const src = readFileSync(new URL("../../modules/PowerShellUniversal.Component.ECharts/Components/locales.js", import.meta.url), "utf8");
    const body = /const LOCALES = \{([^}]*)\}/.exec(src)[1];
    const names = body.split(",").map((entry) => entry.split(":")[0].trim().replace(/"/g, ""));
    assert.deepEqual(names, LANGUAGES);
});

test("the module's chart texts follow -Locale: every language of locales.js, English otherwise", () => {
    assert.deepEqual(TEXT_LANGUAGES, ["EN", ...LANGUAGES]);
    for (const language of LANGUAGES) {
        assert.deepEqual(Object.keys(textsFor(language)), Object.keys(textsFor("en")), language);
    }
    assert.equal(textsFor("xx-YY").total, "Total");
    const rows = [{ g: "a", v: 1 }, { g: "a", v: 2 }, { g: "a", v: 3 }, { g: "a", v: 50 }];
    const de = { locale: "de-DE", exportIcons: { csv: "M0", xlsx: "M0", fullscreen: "M0", onCsv() {}, onXlsx() {}, onFullscreen() {} } };
    const box = buildOption({ chartType: "boxplot", data: rows, x: "g", y: ["v"] }, de);
    assert.equal(box.series[1].name, "Ausreißer");
    assert.ok(String(box.tooltip.formatter({ seriesType: "boxplot", name: "a", value: [0, 1, 1.5, 2, 3, 50] })).includes("Median: 2"));
    assert.equal(box.toolbox.feature.myFullscreen.title, "Vollbild");
    assert.equal(buildOption({ chartType: "histogram", data: rows, y: ["v"] }, de).yAxis.name, "Anzahl");
    assert.equal(buildOption({ chartType: "bar", data: [], x: "g", y: ["v"] }, de).graphic.style.text, "Keine Daten");
    // English stays as it was
    assert.equal(buildOption({ chartType: "boxplot", data: rows, x: "g", y: ["v"] }, { locale: "en-US" }).series[1].name, "Outliers");
});

test("graph: nodes from links, groups, degree-based size", () => {
    const rows = [
        { source: "CRM", target: "vm-sql01", kind: "Service", tkind: "VM" },
        { source: "ERP", target: "vm-sql01", kind: "Service", tkind: "VM" },
        { source: "vm-sql01", target: "esx-03", kind: "VM", tkind: "Host" }
    ];
    const o = buildOption({ chartType: "graph", data: rows, groupBy: "kind", targetGroup: "tkind" }, {});
    const s = o.series[0];
    assert.deepEqual(s.data.map((d) => d.name), ["CRM", "vm-sql01", "ERP", "esx-03"]);
    assert.deepEqual(o.legend.data, ["Service", "VM", "Host"]);
    assert.equal(s.data[1].value, 3, "vm-sql01 has three links");
    assert.ok(s.data[1].symbolSize > s.data[0].symbolSize);
    assert.equal(s.emphasis.focus, "adjacency");
});

test("linearFit: exact line, stable with timestamps", () => {
    const f = linearFit([[0, 1], [1, 3], [2, 5]]);
    assert.equal(f.slope, 2);
    assert.equal(f.intercept, 1);
    const t0 = Date.parse("2026-01-01T00:00:00Z");
    const day = 86400000;
    const g = linearFit([0, 1, 2, 3].map((i) => [t0 + i * day, 50 + i]));
    assert.ok(Math.abs(g.slope * day - 1) < 1e-9, "one per day");
    assert.equal(linearFit([[1, 1]]), undefined);
});

test("trend: a time series above LARGE, whose points are plain [x, y], gets its trend line too", () => {
    const rows = Array.from({ length: LARGE + 1 }, (_, i) => ({ t: new Date(Date.UTC(2026, 0, 1) + i * 60000).toISOString(), v: (i % 50) + i / 1000 }));
    const o = buildOption({ chartType: "line", data: rows, x: "t", y: ["v"], trend: "linear" }, {});
    assert.ok(Array.isArray(o.series[0].data[0]), "large data holds plain points");
    const trend = o.series.find((s) => String(s.id).startsWith("__trend"));
    assert.ok(trend, "trend line drawn");
    assert.ok(trend.data[1][1] > trend.data[0][1], "rising like the data");
});

test("trend: forecast to a target marks the date", () => {
    const rows = [0, 1, 2, 3].map((i) => ({ day: `2026-01-0${i + 1}T00:00:00Z`, used: 70 + 5 * i }));
    const o = buildOption({ chartType: "line", data: rows, x: "day", y: ["used"], trend: "linear", trendTarget: 100 }, {});
    const t = o.series.find((s) => s.name === "used (trend)");
    assert.ok(t, "trend series added");
    assert.equal(t.lineStyle.type, "dashed");
    const hit = Date.parse("2026-01-07T00:00:00Z");
    assert.ok(Math.abs(t.markLine.data[0].xAxis - hit) < 1000, "100 reached on Jan 7");
    assert.ok(Math.abs(t.data[1][1] - 100) < 1e-6);
});

test("markPoint: statistics on every series, a fixed pin on the first", () => {
    const rows = [{ d: "Mon", a: 1, b: 4 }, { d: "Tue", a: 3, b: 2 }];
    const o = buildOption({ chartType: "bar", data: rows, x: "d", markPoint: ["max", { x: "Tue", y: 3, label: "Peak" }] }, {});
    assert.deepEqual(o.series[0].markPoint.data.map((p) => p.type || p.name), ["max", "Peak"]);
    assert.deepEqual(o.series[1].markPoint.data.map((p) => p.type || p.name), ["max"]);
});

test("tree: one root, path levels as children", () => {
    const rows = [
        { vc: "vc1", cluster: "A", host: "esx-01" },
        { vc: "vc1", cluster: "A", host: "esx-02" },
        { vc: "vc2", cluster: "B", host: "esx-03" }
    ];
    const o = buildOption({ chartType: "tree", data: rows, path: ["vc", "cluster", "host"], rootName: "All" }, {});
    const root = o.series[0].data[0];
    assert.equal(root.name, "All");
    assert.deepEqual(root.children.map((c) => c.name), ["vc1", "vc2"]);
    assert.equal(root.children[0].children[0].children.length, 2);
    assert.equal(o.series[0].orient, "LR");
});

test("chord, parallel and themeriver build their series", () => {
    const links = [{ source: "VMware", target: "Veeam", value: 410 }, { source: "VMware", target: "EDR", value: 380 }];
    const c = buildOption({ chartType: "chord", data: links }, {});
    assert.equal(c.series[0].type, "chord");
    assert.deepEqual(c.series[0].data.map((d) => d.name), ["VMware", "Veeam", "EDR"]);

    const vms = [{ vm: "a", os: "Windows", cpu: 4, ram: 16 }, { vm: "b", os: "Linux", cpu: 2, ram: 8 }];
    const p = buildOption({ chartType: "parallel", data: vms, x: "vm", y: ["os", "cpu", "ram"], groupBy: "os" }, {});
    assert.equal(p.parallelAxis[0].type, "category");
    assert.equal(p.parallelAxis[1].type, "value");
    assert.equal(p.series.length, 2);
    assert.deepEqual(p.series[0].data[0].value, ["Linux", 2, 8]);

    const r = buildOption({ chartType: "themeriver", data: days, x: "day", groupBy: "team", y: ["opened"] }, {});
    assert.equal(r.singleAxis.type, "time");
    assert.deepEqual(r.series[0].data[0], ["2026-11-01T00:00:00", 3, "OPS"]);
});

test("graph layered: columns follow the links, edge labels from a column", () => {
    const rows = [
        { from: "fw-01", to: "core-01", ports: "port1 > Te1/1" },
        { from: "core-01", to: "acc-01", ports: "" },
        { from: "acc-01", to: "esx-01", ports: "Gi1/0/12 > vmnic2" },
        { from: "core-01", to: "esx-01", ports: null }
    ];
    const o = buildOption({ chartType: "graph", data: rows, source: "from", target: "to", layout: "layered", edgeLabel: "ports" }, {});
    const s = o.series[0];
    assert.equal(s.layout, "none");
    const x = Object.fromEntries(s.data.map((d) => [d.name, d.x]));
    assert.deepEqual([x["fw-01"], x["core-01"], x["acc-01"], x["esx-01"]], [0, 200, 400, 600], "esx-01 right of its furthest predecessor");
    assert.equal(s.links[2].label.formatter, "Gi1/0/12 > vmnic2");
    assert.equal(s.links[1].label, undefined);
});

test("matrix: one grid per cell on the matrix, one scale per column", () => {
    const rows = [];
    for (const c of ["A", "B"]) for (const k of ["Tickets", "SLA"]) for (const w of [1, 2, 3]) rows.push({ customer: c, kpi: k, week: `W${w}`, value: k === "SLA" ? 90 + w : w * (c === "A" ? 10 : 20) });
    const o = buildOption({ chartType: "matrix", data: rows, y: ["customer"], groupBy: "kpi", x: "week", value: "value" }, {});
    assert.deepEqual(o.matrix.x.data, ["Tickets", "SLA"]);
    assert.deepEqual(o.matrix.y.data, ["A", "B"]);
    assert.equal(o.grid.length, 4);
    assert.deepEqual(o.grid[0].coord, ["Tickets", "A"]);
    // Tickets range 10..60 for both customers, 15 % padding
    assert.equal(o.yAxis[0].max, 67.5, "Tickets scale shared by A and B");
    assert.equal(o.yAxis[2].max, o.yAxis[0].max);
    assert.equal(o.yAxis[0].min, 2.5);
    assert.equal(o.series[3].xAxisIndex, 3);
});

test("thresholds on a line: piecewise colours by value, trend lines excluded", () => {
    const rows = [0, 1, 2, 3].map((i) => ({ t: `2026-01-0${i + 1}T00:00:00Z`, ms: 100 + 100 * i }));
    const o = buildOption({ chartType: "line", data: rows, x: "t", y: ["ms"], trend: "linear", thresholds: [{ value: 250, color: "green" }, { value: 1e9, color: "red" }] }, {});
    assert.equal(o.visualMap.type, "piecewise");
    assert.deepEqual(o.visualMap.seriesIndex, [0]);
    assert.deepEqual(o.visualMap.pieces[0], { lte: 250, color: "green" });
    assert.equal(o.visualMap.pieces[1].gt, 250);
});

test("mergeOptions ignores __proto__ and constructor keys", () => {
    const user = JSON.parse('{"__proto__": {"polluted": 1}, "constructor": {"x": 1}, "title": {"text": "ok"}}');
    const out = mergeOptions({ title: { text: "a" } }, user);
    assert.equal(out.title.text, "ok");
    assert.equal(out.polluted, undefined);
    assert.equal(Object.getPrototypeOf(out), Object.prototype);
    assert.equal({}.polluted, undefined);
});

test("tooltips escape names from the data", () => {
    const evil = '<img src=x onerror="alert(1)">';
    const heat = buildOption({ chartType: "heatmap", data: [{ x: evil, y: "b", v: 1 }], x: "x", y: ["y"], value: "v" }, {});
    const text = heat.tooltip.formatter({ value: [0, 0, 1] });
    assert.ok(!text.includes("<img"), text);
    assert.ok(text.includes("&lt;img"));
    const g = buildOption({ chartType: "graph", data: [{ source: evil, target: "t" }] }, {});
    assert.ok(!g.tooltip.formatter({ name: evil, data: {} }).includes("<img"));
});

test("a column name that matches no column is an error naming the columns", () => {
    const rows = [{ team: "A", n: 1 }];
    assert.throws(() => buildOption({ chartType: "bar", data: rows, x: "Team", y: ["Tickets"] }, {}), /-Y Tickets.*Columns in the data: team, n/);
    assert.throws(() => buildOption({ chartType: "bar", data: rows, x: "Tem", y: ["n"] }, {}), /-X Tem/);
    assert.doesNotThrow(() => buildOption({ chartType: "bar", data: [], x: "Anything", y: ["Else"] }, {}), "empty data is fine");
    const empty = buildOption({ chartType: "line", data: [] }, {});
    assert.equal(empty.graphic.style.text, "No data");
});

test("both themes carry a full palette", async () => {
    const { ensureTheme } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js");
    const registered = {};
    const fake = { registerTheme: (name, theme) => { registered[name] = theme; } };
    for (const mode of ["light", "dark"]) {
        const name = ensureTheme(fake, mode, {});
        assert.ok(Array.isArray(registered[name].color) && registered[name].color.length >= 8, `${mode} palette`);
    }
});

test("-EventColumns with an unknown column is an error like the other column parameters", () => {
    assert.throws(() => buildOption({ chartType: "bar", data: [{ name: "a", n: 1 }], x: "name", y: ["n"], eventColumns: ["Nmae"] }, {}), /-EventColumns Nmae/);
});

test("corporate design: CSS tokens and a custom theme over the module's theme", async () => {
    const { themeObject, readCssTokens, ensureTheme } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js");
    const css = { "--psu-chart-1": "#003366", "--psu-chart-3": "#ff6600", "--psu-chart-text": "#111111" };
    const tokens = readCssTokens((name) => css[name] || "");
    const t = themeObject("light", { text: "#999999" }, undefined, tokens);
    assert.deepEqual(t.color.slice(0, 3), ["#003366", "#d97d00", "#ff6600"], "CSS colours replace their positions, the others stay");
    assert.equal(t.color.length, 12);
    assert.equal(t.textStyle.color, "#111111", "CSS text colour wins over the page's");
    const custom = { color: ["#123456"], title: { textStyle: { fontWeight: "bold" } } };
    const c = themeObject("dark", {}, custom, {});
    assert.deepEqual(c.color, ["#123456"]);
    assert.equal(c.title.textStyle.fontWeight, "bold");
    assert.ok(c.title.textStyle.color, "keys the custom theme does not set stay");
    assert.equal(c.line.label.textBorderWidth, 0, "line labels keep their style (no duplicate key)");
    const names = new Set();
    const fake = { registerTheme: (n) => names.add(n) };
    assert.equal(ensureTheme(fake, "dark", {}, undefined, {}), "psu-dark");
    assert.notEqual(ensureTheme(fake, "dark", {}, custom, {}), "psu-dark", "a custom variant gets its own name");
});

test("a custom theme cannot reach the prototype chain", async () => {
    const { themeObject } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js");
    const hostile = JSON.parse('{"__proto__": {"polluted": 1}, "title": {"constructor": {"x": 1}, "textStyle": {"color": "#123"}}}');
    const t = themeObject("light", {}, hostile, {});
    assert.equal({}.polluted, undefined);
    assert.equal(t.polluted, undefined);
    assert.equal(t.title.textStyle.color, "#123");
    assert.equal(Object.getPrototypeOf(t), Object.prototype);
});

test("-Aggregate combines rows with the same category; without it the last row wins", () => {
    const rows = [{ team: "A", n: 1 }, { team: "A", n: 5 }, { team: "B", n: 2 }];
    const last = buildOption({ chartType: "bar", data: rows, x: "team", y: ["n"] }, {});
    assert.deepEqual(last.series[0].data.map((d) => d.value), [5, 2]);
    const sum = buildOption({ chartType: "bar", data: rows, x: "team", y: ["n"], aggregate: "sum" }, {});
    assert.deepEqual(sum.series[0].data.map((d) => d.value), [6, 2]);
    const count = buildOption({ chartType: "pie", data: rows, x: "team", y: ["n"], aggregate: "count" }, {});
    assert.deepEqual(count.series[0].data.map((d) => [d.name, d.value]), [["A", 2], ["B", 1]]);
    const avg = buildOption({ chartType: "bar", data: rows, x: "team", y: ["n"], aggregate: "avg" }, {});
    assert.equal(avg.series[0].data[0].value, 3);
});

test("polar and radialbar put bars on a polar coordinate system", () => {
    const rows = [0, 1, 2].map((h) => ({ hour: `0${h}`, tickets: 10 + h }));
    const p = buildOption({ chartType: "polar", data: rows, x: "hour", y: ["tickets"] }, {});
    assert.equal(p.series[0].coordinateSystem, "polar");
    assert.equal(p.angleAxis.type, "category");
    assert.deepEqual(p.angleAxis.data, ["00", "01", "02"]);
    const r = buildOption({ chartType: "radialbar", data: rows, x: "hour", y: ["tickets"], max: 100 }, {});
    assert.equal(r.radiusAxis.type, "category");
    // the full value (-Max 100) fills three quarters of the circle
    assert.ok(Math.abs(r.angleAxis.max - 100 * 4 / 3) < 1e-9);
    assert.equal(r.series[0].roundCap, true);
});

test("bump ranks items per period by value", () => {
    const rows = [
        { m: "Jan", c: "A", t: 10 }, { m: "Jan", c: "B", t: 20 },
        { m: "Feb", c: "A", t: 30 }, { m: "Feb", c: "B", t: 5 }
    ];
    const o = buildOption({ chartType: "bump", data: rows, x: "m", groupBy: "c", y: ["t"] }, {});
    const a = o.series.find((s) => s.name === "A");
    assert.deepEqual(a.data.map((d) => d.value), [2, 1], "A climbs from #2 to #1");
    assert.equal(a.data[1].raw, 30);
    assert.equal(o.yAxis.inverse, true);
});

test("aggregate: empty groups are gaps, large groups work, time axes combine equal timestamps", () => {
    const empty = buildOption({ chartType: "bar", data: [{ k: "a", v: null }, { k: "a", v: null }, { k: "b", v: 2 }], x: "k", y: ["v"], aggregate: "sum" }, {});
    assert.equal(empty.series[0].data[0].value, null, "sum of no values is a gap");
    const big = Array.from({ length: 300000 }, (_, i) => ({ k: "a", v: i }));
    const max = buildOption({ chartType: "bar", data: big, x: "k", y: ["v"], aggregate: "max" }, {});
    const first = max.series[0].data[0];
    assert.equal(first && typeof first === "object" ? first.value : first, 299999);
    const t = [{ d: "2026-11-01T00:00:00Z", n: 1 }, { d: "2026-11-01T00:00:00Z", n: 2 }, { d: "2026-11-02T00:00:00Z", n: 5 }];
    const line = buildOption({ chartType: "line", data: t, x: "d", y: ["n"], aggregate: "sum" }, {});
    assert.deepEqual(line.series[0].data.map((p) => p.value[1]), [3, 5]);
    const bump = buildOption({ chartType: "bump", data: [{ m: "Jan", c: "A", t: null }, { m: "Jan", c: "B", t: 5 }, { m: "Jan", c: "C", t: 4 }], x: "m", groupBy: "c", y: ["t"] }, {});
    assert.equal(bump.series.find((s) => s.name === "A").data[0].value, null, "no value, no rank");
});

// ---- layout.js: plots without a grid clear of title, toolbox and legend; labels on fills ----------

const stages = [{ stage: "Leads", count: 1200 }, { stage: "Qualified", count: 640 }, { stage: "Offer", count: 310 }, { stage: "Won", count: 120 }];
const exportIcons = { csv: "path://M0 0", xlsx: "path://M0 0", onCsv: () => {}, onXlsx: () => {}, onFullscreen: () => {} };

test("fitPlot: a funnel starts below the toolbox and ends above a legend that wraps", async () => {
    const { fitPlot, plotBands, legendRows } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const many = ["Visitors", "Leads", "Qualified", "Demo", "Offer", "Negotiation", "Won"].map((stage, i) => ({ stage, count: 1000 - 100 * i }));
    const o = buildOption({ chartType: "funnel", data: many, x: "Stage", y: ["Count"], legendType: "Plain" }, { locale: "en-US", exportIcons });
    // a plain legend of seven stages takes more than one line at 416 px, one at 1400 px
    assert.ok(legendRows(o, 416) >= 2);
    assert.equal(legendRows(o, 1400), 1);
    const bands = plotBands(o, 416);
    const fitted = fitPlot(o, { width: 416, height: 340 }, undefined);
    assert.ok(fitted.series[0].top >= bands.toolbox.y + bands.toolbox.h, "funnel below the toolbox");
    assert.ok(fitted.series[0].bottom >= bands.bottom, "funnel above the legend lines");
    assert.ok(bands.bottom > 40, "two legend lines need more than the builder's 40 px");
    // the generated option itself is not changed
    assert.equal(o.series[0].top, 20);
    // what the user set in -Options stays
    const user = { series: [{ top: 5 }] };
    assert.equal(fitPlot({ ...o, series: [{ ...o.series[0], top: 5 }] }, { width: 416, height: 340 }, user).series[0].top, 5);
});

test("fitPlot: a sunburst under the toolbox moves down and shrinks, gauge rings move together", async () => {
    const { fitPlot, plotBands } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const tree = [{ team: "Network", p: "P1", n: 3 }, { team: "Network", p: "P2", n: 5 }, { team: "Desk", p: "P1", n: 4 }];
    const o = buildOption({ chartType: "sunburst", data: tree, path: ["Team", "P"], y: ["N"] }, { locale: "en-US", exportIcons });
    const size = { width: 416, height: 340 };
    const s = fitPlot(o, size, undefined).series[0];
    const bands = plotBands(o, size.width);
    const [, cy] = s.center;
    const r = s.radius[1];
    assert.equal(typeof cy, "number");
    assert.ok(cy - r >= bands.toolbox.y + bands.toolbox.h, "outer ring below the toolbox");
    assert.ok(cy + r <= size.height, "and inside the chart");
    // without a toolbox nothing is in the way: centre and radius stay as built
    const free = buildOption({ chartType: "sunburst", data: tree, path: ["Team", "P"], y: ["N"], toolbox: false }, { locale: "en-US" });
    assert.deepEqual(fitPlot(free, size, undefined).series[0].radius, free.series[0].radius);
    // rings of a ring gauge share a centre: moved by the same amount, scaled by the same factor
    // (a low chart with a title: the outer ring would reach into the title)
    const rings = buildOption({ chartType: "gauge", gaugeStyle: "Ring", title: "Availability", data: [{ s: "A", v: 90 }, { s: "B", v: 70 }], x: "S", y: ["V"] }, { locale: "en-US", exportIcons });
    const g = fitPlot(rings, { width: 300, height: 200 }, undefined).series;
    assert.equal(typeof g[0].center[1], "number");
    assert.equal(g[0].center[1], g[1].center[1]);
    // a gauge's radius is one number (#58)
    assert.ok(g[0].center[1] - g[0].radius >= plotBands(rings, 300).top, "outer ring below the title");
    const before = rings.series.map((x) => parseFloat(x.radius));
    assert.ok(Math.abs(g[0].radius / g[1].radius - before[0] / before[1]) < 0.02);
});

test("fitPlot: a pie keeps its place when nothing is in the way, cartesian charts are not touched", async () => {
    const { fitPlot } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const pie = buildOption({ chartType: "pie", data: stages, x: "Stage", y: ["Count"] }, { locale: "en-US", exportIcons });
    const p = fitPlot(pie, { width: 1300, height: 340 }, undefined).series[0];
    assert.equal(p.top, pie.series[0].top);
    const bar = buildOption({ chartType: "bar", data: stages, x: "Stage", y: ["Count"] }, { locale: "en-US", exportIcons });
    assert.equal(fitPlot(bar, { width: 400, height: 300 }, undefined), bar);
});

test("insideLabelColors: labels on funnel stages, treemap tiles and sunburst rings contrast with their fill", async () => {
    const { insideLabelColors } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const palette = ["#003452", "#4D7186", "#A8B7C4"];
    const funnel = insideLabelColors(buildOption({ chartType: "funnel", data: stages, x: "Stage", y: ["Count"], palette }, { locale: "en-US" }), ["#999999"]);
    // -Palette wins over the theme's palette; the fourth stage takes the first colour again
    assert.deepEqual(funnel.series[0].data.map((d) => d.label.color), ["#ffffff", "#ffffff", "#1a1d23", "#ffffff"]);
    // from the theme's palette when there is no -Palette
    const themed = insideLabelColors(buildOption({ chartType: "funnel", data: stages, x: "Stage", y: ["Count"] }, { locale: "en-US" }), ["#ffd10a"]);
    assert.equal(themed.series[0].data[0].label.color, "#1a1d23");
    // pie labels outside the slices keep the page's text colour
    const pie = buildOption({ chartType: "pie", data: stages, x: "Stage", y: ["Count"] }, { locale: "en-US" });
    assert.equal(insideLabelColors(pie, palette), pie);
    const tree = [{ team: "Network", p: "P1", n: 3 }, { team: "Desk", p: "P1", n: 4 }];
    const tm = insideLabelColors(buildOption({ chartType: "treemap", data: tree, path: ["Team", "P"], y: ["N"] }, { locale: "en-US" }), ["#A8B7C4", "#003452"]);
    // group headers sit on the theme's gap colour, not on the tile: their colour stays the theme's
    assert.equal(tm.series[0].data[0].upperLabel, undefined);
    // the largest group takes the first colour, wherever it stands in the data
    assert.equal(tm.series[0].data[0].children[0].label.color, "#ffffff");
    assert.equal(tm.series[0].data[1].children[0].label.color, "#1a1d23");
    // sunburst: the outer ring is lighter (a quarter of the way to white, as ECharts draws it), here
    // light enough for dark text
    const sb = insideLabelColors(buildOption({ chartType: "sunburst", data: tree, path: ["Team", "P"], y: ["N"] }, { locale: "en-US" }), ["#4D7186"]);
    assert.equal(sb.series[0].data[0].label.color, "#ffffff");
    assert.equal(sb.series[0].data[0].children[0].label.color, "#1a1d23");
    // a label colour from -Options stays
    const own = { ...funnel, series: [{ ...funnel.series[0], data: [{ name: "Leads", value: 1, label: { color: "red" } }] }] };
    assert.equal(insideLabelColors(own, palette).series[0].data[0].label.color, "red");
});

test("insideLabelColors: labels inside stacked bars contrast with their series' fill (#331)", async () => {
    const { insideLabelColors } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const rows = [{ m: "Jan", a: 20, b: 12 }, { m: "Feb", a: 24, b: 15 }];
    const props = { chartType: "bar", data: rows, x: "m", y: ["a", "b"], stacked: true, dataLabels: true };
    // a pale first colour gets dark text, a dark second colour white text
    const o = insideLabelColors(buildOption({ ...props, palette: ["#cfe3ff", "#003452"] }, { locale: "en-US" }), ["#999999"]);
    assert.deepEqual(o.series.map((s) => s.label.color), ["#1a1d23", "#ffffff"]);
    // without -Palette the theme's palette decides
    const themed = insideLabelColors(buildOption(props, { locale: "en-US" }), ["#ffd10a", "#003452"]);
    assert.deepEqual(themed.series.map((s) => s.label.color), ["#1a1d23", "#ffffff"]);
    // labels above unstacked bars sit on the page and keep the theme's text colour
    const plain = buildOption({ ...props, stacked: false }, { locale: "en-US" });
    assert.equal(insideLabelColors(plain, ["#003452"]), plain);
    // -Facet repeats each series per cell: ECharts colours by name, so every cell's "b" is dark, not
    // the next palette colour of its index
    const cells = ["c1", "c2"].flatMap((cell) => rows.map((r) => ({ ...r, cell })));
    const faceted = insideLabelColors(buildOption({ ...props, data: cells, facet: "cell" }, { locale: "en-US" }), ["#cfe3ff", "#003452", "#003452", "#cfe3ff"]);
    assert.deepEqual(faceted.series.map((s) => s.label.color), ["#1a1d23", "#ffffff", "#1a1d23", "#ffffff"]);
    // -NegativeColor colours each bar by its sign: no one fill to contrast with, ECharts' colour stays
    // -NegativeColor: each bar's label contrasts with the fill of its sign
    const mixed = [{ m: "Jan", a: 20, b: -12 }, { m: "Feb", a: -24, b: 15 }];
    const signed = insideLabelColors(buildOption({ ...props, data: mixed, negativeColor: "#fff3b0" }, { locale: "en-US" }), ["#cfe3ff", "#003452"]);
    const labelOf = (d) => d.label.color;
    // a: pale fill when positive, pale -NegativeColor when negative; b: dark fill, pale when negative
    assert.deepEqual(signed.series.map((s) => s.data.map(labelOf)), [["#1a1d23", "#1a1d23"], ["#1a1d23", "#ffffff"]]);
});

test("fitPlot: funnel labels too large for their stage go right of a narrower funnel on one line", async () => {
    const { fitPlot, insideLabelColors } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const many = ["Visitors", "Leads", "Qualified", "Demo", "Offer", "Negotiation", "Won"].map((Stage, i) => ({ Stage, Count: Math.round(1860 * 0.62 ** i) }));
    const { sizeText } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/fonts.js");
    const wide = buildOption({ chartType: "funnel", data: many, x: "Stage", y: ["Count"], title: "Sales funnel" }, { locale: "en-US" });
    const o = sizeText(wide, { narrow: true });
    // low chart: no two-line label fits a stage, every one goes outside
    const low = fitPlot(o, { width: 403, height: 260 }, undefined).series[0];
    assert.ok(low.data.every((d) => d.label && d.label.position === "right"), "every label outside");
    assert.equal(low.data[5].label.formatter({ name: "Negotiation", value: 170, percent: 3.6 }), "Negotiation 170 (3.6%)");
    assert.ok(typeof low.width === "number" && low.width < 403 * 0.8, "the funnel makes room on the right");
    assert.deepEqual(low.labelLayout, { hideOverlap: true });
    // taller: the wide first stage keeps its label inside, the narrow last one does not
    const tall = fitPlot(o, { width: 403, height: 600 }, undefined).series[0];
    assert.equal(tall.data[0].label, undefined);
    assert.equal(tall.data[6].label.position, "right");
    // outside labels sit on the page: its text colour; the label line in the muted colour (#381)
    const coloured = insideLabelColors({ ...o, series: [tall] }, ["#003452"], "#e5e7eb", undefined, { muted: "#a3a8b3" }).series[0];
    assert.equal(coloured.data[0].label.color, "#ffffff");
    assert.equal(coloured.data[6].label.color, "#e5e7eb");
    assert.equal(coloured.data[6].labelLine.lineStyle.color, "#a3a8b3");
    // wide and tall enough: nothing changes
    const few = buildOption({ chartType: "funnel", data: many.slice(0, 3), x: "Stage", y: ["Count"] }, { locale: "en-US" });
    assert.deepEqual(fitPlot(few, { width: 1300, height: 600 }, undefined).series[0].data, few.series[0].data);
});

test("fitPlot: a layered graph keeps its nodes and labels clear of legend and toolbox, round at any shape", async () => {
    const { fitPlot, plotBands } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const rows = [
        { from: "fw", to: "core", g: "Firewall", tg: "Switch" }, { from: "core", to: "a1", g: "Switch", tg: "Switch" }, { from: "core", to: "a2", g: "Switch", tg: "Switch" },
        { from: "a1", to: "esx1", g: "Switch", tg: "Host" }, { from: "a2", to: "esx2", g: "Switch", tg: "Host" }
    ];
    const o = buildOption({ chartType: "graph", data: rows, source: "from", target: "to", groupBy: "g", targetGroup: "tg", layout: "layered", title: "Path" }, {});
    const size = { width: 403, height: 340 };
    const s = fitPlot(o, size, undefined).series[0];
    const bands = plotBands(o, size.width);
    const symbol = Math.max(...s.data.map((d) => d.symbolSize));
    assert.ok(s.top >= bands.toolbox.y + bands.toolbox.h + symbol / 2, "below the toolbox by half the largest node");
    assert.ok(s.bottom >= symbol / 2 + 11, "room for the labels under the lowest nodes");
    // the extents of the coordinates have the box's ratio, so ECharts stretches x and y alike
    const extent = (k) => Math.max(...s.data.map((d) => d[k])) - Math.min(...s.data.map((d) => d[k]));
    const boxW = size.width - s.left - s.right;
    const boxH = size.height - s.top - s.bottom;
    assert.ok(Math.abs(extent("y") / extent("x") - boxH / boxW) < 1e-9);
    // a side set in -Options stays
    const options = { series: [{ top: 3 }] };
    const own = buildOption({ chartType: "graph", data: rows, source: "from", target: "to", layout: "layered", options }, {});
    assert.equal(fitPlot(own, size, options).series[0].top, 3);
});

test("fitPlot: radial bar names keep clear of the rings' round caps", async () => {
    const { fitPlot } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const rings = ["A", "B", "C", "Northwind Traders"].map((Customer, i) => ({ Customer, Compliance: 90 - 10 * i }));
    const o = buildOption({ chartType: "radialbar", data: rings, x: "Customer", y: ["Compliance"] }, {});
    const fitted = fitPlot(o, { width: 403, height: 340 }, undefined);
    // 4 rings between 18 % and 72 % of the radius (170 px): bands of 23 px, rings of 18 px, caps of 9 px
    assert.ok(fitted.radiusAxis.axisLabel.margin >= 9 + 4, `margin ${fitted.radiusAxis.axisLabel.margin}`);
    assert.equal(fitPlot(o, { width: 403, height: 340 }, { radiusAxis: { axisLabel: { margin: 2 } } }).radiusAxis.axisLabel.margin, o.radiusAxis.axisLabel.margin);
});

// -ColorMap: as New-UDEChart sends it (a list, since PSU camelCases dictionary keys)
const stateColors = [{ name: "Failed", light: "#E3000F", dark: "#FF6B6B" }, { name: "success", light: "#287233", dark: "#287233" }];
const runs = [
    { Job: "Backup", State: "Success", Minutes: 12, Start: "2026-11-01T01:00:00Z", End: "2026-11-01T02:00:00Z" },
    { Job: "Patch", State: "Failed", Minutes: 7, Start: "2026-11-01T03:00:00Z", End: "2026-11-01T03:30:00Z" },
    { Job: "Report", State: "Running", Minutes: 3, Start: "2026-11-01T04:00:00Z", End: "2026-11-01T04:10:00Z" }
];

test("-ColorMap colours series by name (stacked bars, gantt groups), case-insensitive; others keep the palette", () => {
    const bars = buildOption({ chartType: "bar", data: runs, x: "Job", y: ["Minutes"], groupBy: "State", stacked: true, colorMap: stateColors }, {});
    const byName = Object.fromEntries(bars.series.map((s) => [s.name, s.color]));
    assert.equal(byName.Failed, "#E3000F");
    assert.equal(byName.Success, "#287233");
    assert.equal(byName.Running, undefined);
    const gantt = buildOption({ chartType: "gantt", data: runs, x: "Job", start: "Start", end: "End", groupBy: "State", colorMap: stateColors }, { mode: "dark" });
    assert.equal(gantt.series.find((s) => s.name === "Failed").color, "#FF6B6B");
    assert.equal(gantt.series.find((s) => s.name === "Running").color, undefined);
});

test("-ColorMap colours data items by name: pie slices and treemap nodes at every depth", () => {
    const pie = buildOption({ chartType: "pie", data: runs, x: "State", y: ["Minutes"], colorMap: stateColors }, {});
    const slice = (n) => pie.series[0].data.find((d) => d.name === n);
    assert.equal(slice("Failed").itemStyle.color, "#E3000F");
    assert.equal(slice("Running").itemStyle && slice("Running").itemStyle.color, undefined);
    const tree = buildOption({ chartType: "treemap", data: runs, path: ["Job", "State"], y: ["Minutes"], colorMap: stateColors }, {});
    const leaves = tree.series[0].data.flatMap((n) => n.children || []);
    assert.equal(leaves.find((n) => n.name === "Failed").itemStyle.color, "#E3000F");
});

test("-ColorMap: only colour strings, and labels on a mapped fill contrast with it", async () => {
    const { insideLabelColors } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const bad = [{ name: "Failed", light: "red; background: url(x)" }, { name: "Success", light: "javascript:alert(1)" }];
    const pie = buildOption({ chartType: "pie", data: runs, x: "State", y: ["Minutes"], colorMap: bad }, {});
    assert.ok(pie.series[0].data.every((d) => !(d.itemStyle && d.itemStyle.color)));
    // a light mapped colour on a dark palette: the label turns dark
    const funnel = buildOption({ chartType: "funnel", data: runs, x: "State", y: ["Minutes"], colorMap: [{ name: "Running", light: "#FFEB3B" }], palette: ["#003452"] }, {});
    const labelled = insideLabelColors(funnel, ["#003452"]);
    assert.equal(labelled.series[0].data.find((d) => d.name === "Running").label.color, "#1a1d23");
    assert.equal(labelled.series[0].data.find((d) => d.name === "Failed").label.color, "#ffffff");
});

// #46: the value at a ring's end reads upright on the lower half of the circle
test("radialbar: values ending on the lower half are turned upright, the others keep ECharts' rotation", () => {
    const rings = [92, 81, 64, 57, 20].map((v, i) => ({ Customer: `C${i}`, Compliance: v }));
    const o = buildOption({ chartType: "radialbar", data: rings, x: "Customer", y: ["Compliance"], max: 92 }, {});
    const labels = o.series[0].data.map((d) => d.label);
    // full value 92 fills three quarters (270 degrees, the left side): vertical, read bottom to top, as is
    assert.equal(labels[0], undefined);
    // 81 (238 degrees), 64 (188 degrees) and 57 (167 degrees) end on the lower half: turned by half a turn
    for (const i of [1, 2, 3]) {
        assert.ok(labels[i] && labels[i].align === "right", `ring ${i} aligned to the other side`);
        assert.ok(labels[i].rotate > -Math.PI / 2 && labels[i].rotate < Math.PI / 2, `ring ${i} upright: ${labels[i].rotate}`);
    }
    // 20 (59 degrees, upper right) reads upright already
    assert.equal(labels[4], undefined);
    // stacked: a segment's label sits where its stack ends (20 of 120 is upper right, 80 of 120 lower left)
    const stacked = buildOption({ chartType: "radialbar", data: [{ C: "A", X: 20, Y: 60 }], x: "C", y: ["X", "Y"], stacked: true, max: 90 }, {});
    assert.equal(stacked.series[0].data[0].label, undefined);
    assert.equal(stacked.series[1].data[0].label.align, "right");
});

// #50: a time axis over midnight says which day starts, in the chart's locale
test("time axes: dates at day boundaries, times between, in -Locale", async () => {
    const { timeAxisFormatter } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/timeaxis.js");
    const midnight = new Date(2026, 10, 5).getTime();
    const late = new Date(2026, 10, 4, 23).getTime();
    const hourStep = (upper) => ({ time: { lowerTimeUnit: "hour", upperTimeUnit: upper, level: upper === "hour" ? 0 : 1 } });
    const en = timeAxisFormatter("en-US");
    const de = timeAxisFormatter("de-DE");
    assert.equal(en(late, 0, hourStep("hour")), "23:00");
    assert.equal(en(midnight, 1, hourStep("day")), "{primary|Nov 5}");
    assert.equal(de(midnight, 1, hourStep("day")), "{primary|5. Nov.}");
    // a year boundary on an hour axis keeps the year; a month boundary on a day axis is the month
    assert.match(en(new Date(2027, 0, 1).getTime(), 2, hourStep("year")), /^\{primary\|Jan 1, 2027\}$/);
    assert.equal(en(new Date(2026, 10, 1).getTime(), 3, { time: { lowerTimeUnit: "day", upperTimeUnit: "month" } }), "{primary|Nov}");
    // the axes that use it: gantt, a cartesian time axis without -XFormat, themeriver
    const jobs = [{ Server: "srv-1", Start: "2026-11-04T22:00:00", End: "2026-11-05T01:00:00" }];
    const g = buildOption({ chartType: "gantt", data: jobs, x: "Server", start: "Start", end: "End", locale: "de-DE" }, { locale: "de-DE" });
    assert.equal(g.xAxis.axisLabel.formatter(midnight, 1, hourStep("day")), "{primary|5. Nov.}");
    const line = buildOption({ chartType: "line", data: days, x: "day", y: ["opened"] }, { locale: "en-US" });
    assert.equal(typeof line.xAxis.axisLabel.formatter, "function");
    const own = buildOption({ chartType: "line", data: days, x: "day", y: ["opened"], xFormat: "date" }, { locale: "en-US" });
    assert.notEqual(own.xAxis.axisLabel.formatter(midnight, 1, hourStep("day")), "{primary|Nov 5}");
});

// #54: the first and last label of a time axis are aligned inwards, so a tick at the edge is not cut
test("time axes: first and last label aligned inwards, also with -XFormat", () => {
    const jobs = [{ Server: "srv-1", Start: "2026-11-04T22:00:00", End: "2026-11-05T07:00:00" }];
    const axes = [
        buildOption({ chartType: "line", data: days, x: "day", y: ["opened"] }, {}).xAxis,
        buildOption({ chartType: "line", data: days, x: "day", y: ["opened"], xFormat: "date" }, {}).xAxis,
        buildOption({ chartType: "gantt", data: jobs, x: "Server", start: "Start", end: "End" }, {}).xAxis
    ];
    for (const a of axes) {
        assert.equal(a.axisLabel.alignMinLabel, "left");
        assert.equal(a.axisLabel.alignMaxLabel, "right");
        assert.equal(a.axisLabel.hideOverlap, true);
    }
    // a category axis keeps centred labels
    const bars = buildOption({ chartType: "bar", data: [{ T: "A", N: 1 }], x: "T", y: ["N"] }, {});
    assert.equal(bars.xAxis.axisLabel.alignMaxLabel, undefined);
});

// #34: the base text size from the app's stylesheet
test("text sizes: --psu-chart-font-size scales every text and keeps their ratio", async () => {
    const { sizeText, parseFontSize } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/fonts.js");
    const { readCssTokens } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js");
    const { responsive, optionForWidth } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js");
    assert.equal(parseFontSize("14px"), 14);
    assert.equal(parseFontSize(" 16 "), 16);
    assert.equal(parseFontSize("0.875rem", 16), 14);
    assert.equal(parseFontSize("large"), undefined);
    assert.equal(parseFontSize("40px"), undefined);
    assert.equal(readCssTokens((n) => ({ "--psu-chart-font-size": "1rem", "font-size": "15px" })[n] || "").fontSize, 15);
    assert.equal(readCssTokens(() => "").fontSize, undefined);
    // the size tokens: px, rem/em against the root's font size, 0 included; their default without one
    const { chartSizes, SIZES } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js");
    assert.equal(readCssTokens((n) => ({ "--psu-chart-facet-title-gap": "0.5rem", "font-size": "16px" })[n] || "").facetTitleGap, 8);
    assert.equal(chartSizes(readCssTokens((n) => ({ "--psu-chart-facet-title-gap": "0" })[n] || "")).facetTitleGap, 0);
    assert.equal(chartSizes(readCssTokens((n) => ({ "--psu-chart-facet-title-gap": "wide" })[n] || "")).facetTitleGap, SIZES.facetTitleGap);
    // the x axis name's share: a percentage of the chart's width, 0 to 100 %
    assert.equal(readCssTokens((n) => ({ "--psu-chart-axis-name-max": "45%" })[n] || "").endNameShare, 0.45);
    assert.equal(readCssTokens((n) => ({ "--psu-chart-axis-name-max": ".5%" })[n] || "").endNameShare, 0.005);
    for (const bad of ["120%", "40px", "0.4"]) assert.equal(chartSizes(readCssTokens((n) => ({ "--psu-chart-axis-name-max": bad })[n] || "")).endNameShare, SIZES.endNameShare, bad);

    const props = { chartType: "bar", data: [{ T: "A", N: 1 }, { T: "B", N: 2 }], x: "T", y: ["N"], title: "Tickets", dataLabels: true };
    const o = buildOption(props, {});
    // the property is the app's text size: 14 px is what a chart takes without it
    assert.deepEqual(sizeText(o), sizeText(o, { size: 14 }));
    const sizes = (s) => [s.textStyle, s.title.textStyle, s.title.subtextStyle, s.xAxis.axisLabel, s.series[0].label, s.tooltip.textStyle].map((t) => t.fontSize);
    assert.deepEqual(sizes(sizeText(o)), [13, 18, 13, 13, 13, 14]);
    assert.deepEqual(sizes(sizeText(o, { narrow: true })), [12, 16, 12, 12, 12, 14]);
    const big = sizeText(o, { size: 28 });
    assert.deepEqual(sizes(big), [26, 36, 26, 26, 26, 28]);
    // the sizes of a narrow chart grow by the same factor
    const narrow = optionForWidth(o, responsive(o, props, {}), 400);
    assert.equal(sizeText(narrow, { narrow: true, size: 28 }).xAxis.axisLabel.fontSize, 24);
    // the option itself is left alone (the component scales a copy on every width change)
    assert.equal(o.xAxis.axisLabel.fontSize, undefined);
    assert.deepEqual(big.series[0].data, o.series[0].data);
});

test("text sizes: the plot of a chart without a grid starts below a larger title", async () => {
    const { plotBands } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const { sizeText } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/fonts.js");
    const o = buildOption({ chartType: "pie", data: [{ T: "A", N: 1 }, { T: "B", N: 2 }], x: "T", y: ["N"], title: "Share" }, {});
    const normal = plotBands(o, 800).top;
    assert.equal(normal, 35);
    assert.ok(plotBands(sizeText(o, { size: 21 }), 800).top > normal + 10);
});

// ---- the theme contract between the modules ------------------------------------------------------

test("theme contract: docs/echarts/themes.md lists exactly the --psu-chart-* properties the charts and the pivot report read", async () => {
    const { readFileSync } = await import("node:fs");
    const { readCssTokens } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js");
    const doc = readFileSync(new URL("../../docs/echarts/themes.md", import.meta.url), "utf8");
    const pivotCss = readFileSync(new URL("../../modules/PowerShellUniversal.Component.Pivot/Components/psu.css", import.meta.url), "utf8");
    // what the ECharts module reads: every name its token reader asks the page for
    const asked = new Set();
    readCssTokens((name) => {
        asked.add(name);
        return "";
    });
    const echarts = [...asked].filter((n) => n.startsWith("--psu-chart-")).sort();
    // what the pivot report reads: every var(--psu-chart-*) of its theme bridge
    const pivot = [...new Set([...pivotCss.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/var\((--psu-chart-[a-z0-9-]+)/g)].map((m) => m[1]))].sort();
    // the table: property (a name, or a range "`--psu-chart-1` ... `--psu-chart-12`"), ECharts, pivot ("-": not read)
    const rows = doc.split("\n").filter((l) => l.startsWith("| `--psu-chart-")).map((line) => {
        const cells = line.split("|").slice(1, -1).map((c) => c.trim());
        const range = /^`--psu-chart-(\d+)` \.\.\. `--psu-chart-(\d+)`$/.exec(cells[0]);
        const names = range ? Array.from({ length: range[2] - range[1] + 1 }, (_, k) => `--psu-chart-${Number(range[1]) + k}`) : [/^`([^`]+)`$/.exec(cells[0])[1]];
        // "1 to 8: ..." in the pivot column: only those positions
        const part = /^(\d+) to (\d+):/.exec(cells[2]);
        const pivotNames = cells[2] === "-" ? [] : part ? names.filter((n) => { const i = Number(n.split("-").pop()); return i >= Number(part[1]) && i <= Number(part[2]); }) : names;
        return { echarts: cells[1] === "-" ? [] : names, pivot: pivotNames };
    });
    assert.ok(rows.length > 0, "the table is there");
    assert.deepEqual(rows.flatMap((r) => r.echarts).sort(), echarts, "ECharts column");
    assert.deepEqual(rows.flatMap((r) => r.pivot).sort(), pivot, "pivot column");
});

// ---- -TooltipMode -------------------------------------------------------------------------------

import { resolveTooltipMode, tooltipState } from "../../modules/PowerShellUniversal.Component.ECharts/Components/tooltipMode.js";

// as in issue 79: twelve months of temperatures per city, one series per month
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const CITIES = ["Berlin", "London", "Madrid", "New York", "Sydney", "Tokyo"];
const weather = CITIES.flatMap((city, c) => MONTHS.map((month, m) => ({ City: city, Month: month, Temp: Math.round((5 + c * 2 + 10 * Math.sin((m / 11) * Math.PI)) * 10) / 10 })));

// the params ECharts hands an axis-trigger formatter at one category: every series' item there
function axisParams(option, dataIndex) {
    return option.series.map((s, seriesIndex) => {
        const d = s.data[dataIndex];
        return { seriesIndex, dataIndex, seriesName: s.name, marker: "", data: d, value: d && typeof d === "object" ? d.value : d, name: option.xAxis.data ? option.xAxis.data[dataIndex] : "", axisValueLabel: option.xAxis.data ? option.xAxis.data[dataIndex] : undefined };
    });
}
const text = (v) => String(v).replace(/<br\/>/g, "\n").replace(/<[^>]+>/g, "");

test("resolveTooltipMode: a name or a map per chart type with '*', case-insensitive, auto otherwise", () => {
    assert.equal(resolveTooltipMode(undefined, "bar"), "auto");
    assert.equal(resolveTooltipMode("Item", "bar"), "item");
    assert.equal(resolveTooltipMode("bogus", "bar"), "auto");
    const central = { Line: "Axis", "*": "item" };
    assert.equal(resolveTooltipMode(central, "line"), "axis");
    assert.equal(resolveTooltipMode(central, "bar"), "item");
    assert.equal(resolveTooltipMode({ line: "Axis" }, "bar"), "auto");
});

test("tooltip auto, stacked bars: a segment shows itself and the stack total, the gap the total only", () => {
    const state = tooltipState();
    const o = buildOption({ chartType: "bar", data: weather, x: "City", y: ["Temp"], groupBy: "Month", stacked: true }, { tooltipState: state });
    assert.equal(o.tooltip.trigger, "axis");
    // the axis position lights up nothing, the hovered segment lights up alone
    assert.equal(o.axisPointer.triggerEmphasis, false);
    assert.equal(o.series[0].emphasis.focus, "self");
    const madrid = CITIES.indexOf("Madrid");
    const params = axisParams(o, madrid);
    const total = params.reduce((sum, p) => sum + p.value, 0);
    const nov = o.series.findIndex((s) => s.name === "Nov");
    // pointer between the stacks: no row per month, the total
    const gap = text(o.tooltip.formatter(params));
    assert.ok(gap.startsWith("Madrid"));
    assert.ok(!gap.includes("Nov"), gap);
    assert.match(gap, new RegExp(`Total: ${total.toFixed(1).replace(".", "\\.")}`));
    // pointer on November's segment
    state.hover = { seriesIndex: nov, dataIndex: madrid };
    const lines = text(o.tooltip.formatter(params)).split("\n");
    assert.equal(lines.length, 3, lines.join(" | "));
    assert.equal(lines[1], `Nov: ${params[nov].value}`);
    assert.match(lines[2], /^Total: /);
});

test("tooltip auto, grouped bars and lines: the hovered item alone, all series at an axis position", () => {
    for (const chartType of ["bar", "line"]) {
        const state = tooltipState();
        const o = buildOption({ chartType, data: weather, x: "City", y: ["Temp"], groupBy: "Month" }, { tooltipState: state });
        const params = axisParams(o, 0);
        const all = text(o.tooltip.formatter(params)).split("\n");
        assert.equal(all.length, 13, `${chartType}: header and twelve months`);
        assert.ok(!all.some((l) => l.startsWith("Total")), "no total without a stack");
        state.hover = { seriesIndex: 3, dataIndex: 0 };
        assert.deepEqual(text(o.tooltip.formatter(params)).split("\n"), ["Berlin", `${params[3].seriesName}: ${params[3].value}`]);
    }
    // only bars give up the highlight of the whole position; lines keep it and light up as a whole
    const line = buildOption({ chartType: "line", data: weather, x: "City", y: ["Temp"], groupBy: "Month" }, {});
    assert.equal(line.axisPointer, undefined);
    assert.equal(line.series[0].emphasis.focus, "series");
});

test("tooltip auto: the toolbox's line/bar/stack switch is followed, and forgotten when the series are as built again", () => {
    const state = tooltipState();
    const o = buildOption({ chartType: "bar", data: weather, x: "City", y: ["Temp"], groupBy: "Month" }, { tooltipState: state });
    const params = axisParams(o, 0);
    // stacked in the toolbox (EChart.jsx reads the series as drawn): the gap shows the total only
    state.live = o.series.map(() => ({ type: "bar", stack: "__ec_magicType_stack__" }));
    const gap = text(o.tooltip.formatter(params)).split("\n");
    assert.equal(gap.length, 2);
    assert.match(gap[1], /^Total: /);
    // stacked lines: every month at the position, plus the total
    state.live = o.series.map(() => ({ type: "line", stack: "__ec_magicType_stack__" }));
    assert.equal(text(o.tooltip.formatter(params)).split("\n").length, 14);
    // Restore or a new option: grouped bars again, every month and no total
    state.live = null;
    const back = text(o.tooltip.formatter(params)).split("\n");
    assert.equal(back.length, 13);
    assert.ok(!back.some((l) => l.startsWith("Total")));
});

test("tooltip totals on a time axis add the series at the same date, not at the same index", () => {
    const rows = [["A", "2026-11-01", 1], ["A", "2026-11-02", 2], ["A", "2026-11-03", 3], ["B", "2026-11-02", 10], ["B", "2026-11-03", 20]].map(([G, D, V]) => ({ G, D, V }));
    for (const tooltipMode of ["auto", "item"]) {
        const o = buildOption({ chartType: "area", data: rows, x: "D", y: ["V"], groupBy: "G", stacked: true, tooltipMode }, { tooltipState: tooltipState() });
        assert.equal(o.xAxis.type, "time");
        // A's third point and B's second are both 2026-11-03
        const a = { seriesIndex: 0, dataIndex: 2, seriesName: "A", marker: "", data: o.series[0].data[2], value: o.series[0].data[2].value };
        const b = { seriesIndex: 1, dataIndex: 1, seriesName: "B", marker: "", data: o.series[1].data[1], value: o.series[1].data[1].value };
        const t = text(o.tooltip.formatter(tooltipMode === "item" ? a : [a, b]));
        assert.match(t, /Total: 23$/, `${tooltipMode}: ${t}`);
    }
});

test("tooltip totals on a time axis: an unreadable date is no position, so it adds nothing", () => {
    const rows = [["A", "2026-11-01", 1], ["A", "2026-13-45", 2], ["B", "2026-11-01", 10], ["B", "2026-13-40", 20]].map(([G, D, V]) => ({ G, D, V }));
    const o = buildOption({ chartType: "area", data: rows, x: "D", y: ["V"], groupBy: "G", stacked: true, tooltipMode: "item" }, {});
    assert.equal(o.xAxis.type, "time");
    const a = { seriesIndex: 0, dataIndex: 1, seriesName: "A", marker: "", data: o.series[0].data[1], value: o.series[0].data[1].value };
    // before: both dates read as null, so B's 20 was added to A's 2
    assert.doesNotMatch(text(o.tooltip.formatter(a)), /Total: 22/);
    const ok = { seriesIndex: 0, dataIndex: 0, seriesName: "A", marker: "", data: o.series[0].data[0], value: o.series[0].data[0].value };
    assert.match(text(o.tooltip.formatter(ok)), /Total: 11$/);
});

test("tooltip: two stacks with -SecondaryY name the second total by its axis; -Normalize without categories keeps its rows", () => {
    const rows = [{ x: "h", a: 1, b: 2, c: 100, d: 200 }];
    const o = buildOption({ chartType: "bar", data: rows, x: "x", y: ["a", "b", "c", "d"], secondaryY: ["c", "d"], stacked: true }, { tooltipState: tooltipState() });
    const gap = text(o.tooltip.formatter(axisParams(o, 0))).split("\n");
    assert.deepEqual(gap, ["h", "Total: 3", "Total (secondary axis): 300"]);
    // a 100 % stack on a time axis is not normalized (see -Normalize): rows show their values
    const t = buildOption({ chartType: "line", data: days, x: "Day", y: ["Opened"], groupBy: "Team", normalize: true, tooltipMode: "axis" }, {});
    const p = { seriesIndex: 0, dataIndex: 0, seriesName: "DEV", marker: "", data: t.series[0].data[0], value: t.series[0].data[0].value };
    assert.match(text(t.tooltip.formatter([p])), /DEV: 5/);
});

test("tooltipTracksHover: only cartesian charts in Auto read the hovered element; bubbles keep their size format", () => {
    assert.equal(tooltipTracksHover({ chartType: "bar" }), true);
    assert.equal(tooltipTracksHover({ chartType: "Line", tooltipMode: { line: "auto" } }), true);
    for (const props of [{ chartType: "bar", tooltipMode: "Item" }, { chartType: "bar", tooltipMode: "None" }, { chartType: "scatter" }, { chartType: "pie" }, { chartType: "line", sparkline: true }, { chartType: "bar", facet: "City" }]) {
        assert.equal(tooltipTracksHover(props), false, JSON.stringify(props));
    }
    const bubble = buildOption({ chartType: "scatter", data: [{ x: 1, y: 2, s: 3000 }], x: "x", y: ["y"], size: "s", format: "integer" }, {});
    assert.equal(bubble.tooltip.formatter, undefined);
    assert.equal(bubble.tooltip.valueFormatter([1, 2, 3000]), "3,000");
});

test("tooltip item and axis: plain ECharts triggers, stacks get a total, none hides it, other types keep theirs", () => {
    const item = buildOption({ chartType: "bar", data: weather, x: "City", y: ["Temp"], groupBy: "Month", stacked: true, tooltipMode: "Item" }, {});
    assert.equal(item.tooltip.trigger, "item");
    assert.equal(item.axisPointer, undefined);
    const p = axisParams(item, 2)[5];
    assert.deepEqual(text(item.tooltip.formatter(p)).split("\n").slice(1, 2), [`${p.seriesName}: ${p.value}`]);
    assert.match(text(item.tooltip.formatter(p)), /Total: /);

    const axis = buildOption({ chartType: "bar", data: weather, x: "City", y: ["Temp"], groupBy: "Month", stacked: true, tooltipMode: { bar: "axis" } }, { tooltipState: tooltipState() });
    assert.equal(axis.tooltip.trigger, "axis");
    assert.equal(text(axis.tooltip.formatter(axisParams(axis, 0))).split("\n").length, 14, "header, twelve months, total");

    const none = buildOption({ chartType: "pie", data: weather.slice(0, 5), x: "Month", y: ["Temp"], tooltipMode: "None" }, {});
    assert.equal(none.tooltip.show, false);
    // a mode a type cannot honour is ignored: a pie stays item, a candlestick-like axis type keeps axis
    const pie = buildOption({ chartType: "pie", data: weather.slice(0, 5), x: "Month", y: ["Temp"], tooltipMode: "Axis" }, {});
    assert.equal(pie.tooltip.trigger, "item");
    const hist = buildOption({ chartType: "histogram", data: weather, y: ["Temp"], tooltipMode: "Item" }, {});
    assert.equal(hist.tooltip.trigger, "axis");
});

test("tooltip auto: 100 % stacks show share, raw value and the raw total; -TooltipColumns follows the hovered item", () => {
    const state = tooltipState();
    const o = buildOption({ chartType: "bar", data: weather, x: "City", y: ["Temp"], groupBy: "Month", normalize: true }, { tooltipState: state });
    const params = axisParams(o, 0);
    state.hover = { seriesIndex: 0, dataIndex: 0 };
    const lines = text(o.tooltip.formatter(params)).split("\n");
    assert.match(lines[1], new RegExp(`^${params[0].seriesName}: [\\d.]+% \\(${params[0].data.raw}\\)$`));
    const raw = params.reduce((s, x) => s + x.data.raw, 0);
    assert.equal(lines[2], `Total: ${raw.toFixed(1)}`);

    const t = tooltipState();
    const withColumns = buildOption({ chartType: "bar", data: weather, x: "City", y: ["Temp"], groupBy: "Month", stacked: true, tooltipColumns: ["Month", "Temp"] }, { tooltipState: t });
    const wp = axisParams(withColumns, 1);
    t.hover = { seriesIndex: 6, dataIndex: 1 };
    const one = text(withColumns.tooltip.formatter(wp));
    // the template of the hovered month only
    assert.ok(one.includes(wp[6].seriesName) && !one.includes(wp[5].seriesName), one);
    t.hover = null;
    assert.match(text(withColumns.tooltip.formatter(wp)), /^London\nTotal: /);
});

test("sparklines and small multiples keep the values at the position", () => {
    const spark = buildOption({ chartType: "line", data: weather, x: "City", y: ["Temp"], groupBy: "Month", sparkline: true }, { tooltipState: tooltipState() });
    assert.equal(spark.tooltip.trigger, "axis");
    const facet = buildOption({ chartType: "bar", data: weather, x: "Month", y: ["Temp"], facet: "City", tooltipMode: "Item" }, {});
    assert.equal(facet.tooltip.trigger, "axis");
});

test("a heatmap and faceted bars of 300,000 values build without overflowing the call stack", () => {
    // Math.max(...values) throws RangeError above about 125,000 values; the scale comes from a loop
    const n = 300_000;
    const rows = Array.from({ length: n }, (_, i) => ({ x: `x${i % 600}`, y: `y${Math.floor(i / 600)}`, v: i % 97 }));
    const heat = buildOption({ chartType: "heatmap", data: rows, x: "x", y: "y", value: "v" }, {});
    assert.equal(heat.visualMap.max ?? heat.visualMap[0]?.max, 96);
    const bars = buildOption({ chartType: "bar", data: rows.map((r) => ({ g: r.y.length % 2 ? "a" : "b", x: r.x, v: r.v })), x: "x", y: ["v"], facet: "g" }, {});
    assert.ok(bars.series.length > 0);
});

test("events: a data item's rowIndex finds its row also when -Data holds rows that are no objects", () => {
    const data = [null, { Team: "A", Hours: 1 }, "not a row", { Team: "B", Hours: 2 }];
    assert.deepEqual(dataRows(data), [data[1], data[3]]);
    assert.deepEqual(dataRows(undefined), []);
    const o = buildOption({ chartType: "bar", data, x: "Team", y: ["Hours"] });
    const items = o.series[0].data;
    assert.equal(items.length, 2);
    // the click handler's lookup: the row behind each bar, not the raw -Data entry at that index
    assert.equal(rowOf(dataRows(data), { data: items[0] }).Team, "A");
    assert.equal(rowOf(dataRows(data), { data: items[1] }).Team, "B");
    assert.equal(rowOf(dataRows(data), { data: [1, 2] }), undefined);
});

test("statistic mark lines go to data series only, not to a trend or a band (#238)", () => {
    const rows = Array.from({ length: 6 }, (_, i) => ({ d: `2026-11-0${i + 1}`, a: 10 + i, b: 20 - i, lo: 5, hi: 25 }));
    const o = buildOption({ chartType: "line", data: rows, x: "d", y: ["a", "b"], trend: "linear", trendTarget: 30, band: ["lo", "hi"], markLine: ["average", { value: 18, name: "SLA" }] }, { locale: "en-US" });
    const statistics = (s) => ((s.markLine && s.markLine.data) || []).filter((m) => m.type === "average").length;
    const data = o.series.filter((s) => s.name === "a" || s.name === "b");
    assert.deepEqual(data.map(statistics), [1, 1]);
    // the first data series keeps its fixed line as well
    assert.ok(data[0].markLine.data.some((m) => m.yAxis === 18));
    for (const helper of o.series.filter((s) => s.stack === "__band" || String(s.id || "").startsWith("__trend"))) {
        assert.equal(statistics(helper), 0, helper.name);
    }
});

test("-Facet lays out its cells for the measured height, also for -Height 70vh (#190)", async () => {
    const { fitPlot, needsFit } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const rows = ["Mon", "Tue", "Wed", "Thu"].flatMap((day) => [0, 6, 12, 18].map((hour) => ({ day, hour, load: hour + 10 })));
    const o = buildOption({ chartType: "line", data: rows, x: "hour", y: ["load"], facet: "day", facetColumns: 2, height: "70vh" }, { locale: "en-US" });
    assert.ok(needsFit(o));
    const top = (g) => parseFloat(g.top);
    const drawn = fitPlot(o, { width: 800, height: 600 }, undefined);
    // the second row of cells starts in the lower half of a 600 px chart, not below 70 px of it
    assert.ok(top(drawn.grid[2]) > 45 && top(drawn.grid[2]) < 60, `second row at ${drawn.grid[2].top}`);
    assert.equal(drawn.title.length, 4);
    assert.equal(drawn.facetLayout, undefined, "the layout key does not reach ECharts");
    // the same cells, laid out for another height, keep the fixed bands in px: they take less of a taller chart
    const tall = fitPlot(o, { width: 800, height: 1200 }, undefined);
    assert.ok(top(tall.grid[0]) < top(drawn.grid[0]));
    // a chart title stays first
    const titled = fitPlot(buildOption({ chartType: "line", data: rows, x: "hour", y: ["load"], facet: "day", title: "Load" }, { locale: "en-US" }), { width: 800, height: 600 }, undefined);
    assert.equal(titled.title[0].text, "Load");
    assert.equal(titled.title.length, 5);
    // what -Options sets for a cell's grid stays: for every cell, or per cell as an array
    assert.equal(fitPlot(o, { width: 800, height: 600 }, { grid: { left: 5 } }).grid[3].left, 5);
    const perCell = fitPlot(o, { width: 800, height: 600 }, { grid: [{ top: 7 }] });
    assert.deepEqual([perCell.grid[0].top, perCell.grid[1].top], [7, drawn.grid[1].top]);
    // and for the cell titles: their text style, merged into the layout's
    const styled = { textStyle: { color: "red", fontSize: 20 } };
    const withTitles = fitPlot(buildOption({ chartType: "line", data: rows, x: "hour", y: ["load"], facet: "day", options: { title: styled } }, { locale: "en-US" }), { width: 800, height: 600 }, { title: styled });
    assert.ok(withTitles.title.every((t) => t.textStyle.color === "red" && t.textStyle.fontSize === 20), JSON.stringify(withTitles.title[0]));
    assert.equal(withTitles.title[1].text, "Tue");
    // as EChart.jsx draws: fonts scaled for --psu-chart-font-size first, then laid out; the cell
    // titles keep the scaled size (28 px text: 13 becomes 26)
    const { sizeText } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/fonts.js");
    const scaled = fitPlot(sizeText(o, { size: 28 }), { width: 800, height: 600 }, undefined);
    assert.ok(scaled.title.every((t) => t.textStyle.fontSize === 26), JSON.stringify(scaled.title.map((t) => t.textStyle.fontSize)));
    // each cell's plot moves down by what its title and its top value label grew (#362): the title's
    // line 13 px, half the label 6.5 px
    const px = (g) => (parseFloat(g.top) / 100) * 600;
    scaled.grid.forEach((g, i) => assert.ok(Math.abs(px(g) - px(drawn.grid[i]) - (13 + 13 / 2)) < 0.01, `cell ${i}: ${g.top} against ${drawn.grid[i].top}`));
    // the room between title and plot is the page's --psu-chart-facet-title-gap
    const wider = fitPlot(o, { width: 800, height: 600 }, undefined, { facetTitleGap: 16 });
    wider.grid.forEach((g, i) => assert.ok(Math.abs(px(g) - px(drawn.grid[i]) - 10) < 0.01, `cell ${i}: ${g.top} against ${drawn.grid[i].top}`));
});

// as EChart.jsx draws it: width rules, text sizes, then the layout for the measured size
async function drawnFacets(props, width, fontSize, sizes) {
    const { responsive, optionForWidth } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/buildOption.js");
    const { sizeText } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/fonts.js");
    const { fitPlot } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const o = buildOption(props, { locale: "en-US" });
    const rules = responsive(o, props, { locale: "en-US" });
    return fitPlot(sizeText(optionForWidth(o, rules, width), { narrow: rules.some((r) => width <= r.maxWidth), size: fontSize }), { width, height: 500 }, props.options, sizes);
}

test("-Facet: ECharts draws each cell title clear of the top value label, narrow and wide, at any font size (#362)", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    const rows = ["Mon", "Tue", "Wed", "Thu"].flatMap((day) => [0, 6, 12, 18].map((hour) => ({ day, hour, load: hour * 7 + 10 })));
    const box = (el) => { const r = el.getBoundingRect().clone(); r.applyTransform(el.getComputedTransform()); return r; };
    // a chart title, larger cell titles from -Options, and a wider --psu-chart-facet-title-gap
    for (const { sizes, ...extra } of [{}, { title: "Load" }, { options: { title: { textStyle: { fontSize: 24 } } } }, { sizes: { facetTitleGap: 20 } }]) {
        for (const width of [360, 800]) {
            for (const fontSize of [12, 16]) {
                const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width, height: 500 });
                chart.setOption({ ...(await drawnFacets({ chartType: "line", data: rows, x: "hour", y: ["load"], facet: "day", facetColumns: 2, ...extra }, width, fontSize, sizes)), animation: false });
                const texts = chart.getZr().storage.getDisplayList(true).filter((el) => el.style && el.style.text !== undefined);
                const where = `${width} px, ${fontSize} px, ${JSON.stringify({ ...extra, sizes })}`;
                // the first cell of each row shows the value labels
                for (const [cell, name] of [[0, "Mon"], [2, "Wed"]]) {
                    const plot = chart.getModel().getComponent("grid", cell).coordinateSystem.getRect();
                    const title = box(texts.find((el) => el.style.text === name));
                    const labels = texts.filter((el) => /^\d+$/.test(el.style.text)).map(box).filter((r) => r.x + r.width <= plot.x && r.y < plot.y + plot.height && r.y + r.height > plot.y - 20);
                    const topLabel = labels.sort((a, b) => a.y - b.y)[0];
                    assert.ok(topLabel, `${where}: ${name} has value labels`);
                    // 2 px for the text measurement of server-side rendering
                    assert.ok(title.y + title.height + 2 <= topLabel.y, `${where}: title ${name} ends at ${title.y + title.height}, its top label starts at ${topLabel.y}`);
                }
                chart.dispose();
            }
        }
    }
});

// two teams, three causes: a count (up to 12) and a share (0 to 1) per cause
const causes = ["A", "B"].flatMap((team, t) => ["disk", "net", "cpu"].map((cause, c) => ({ team, cause, count: 3 + t * 6 + c, pct: (1 + t + c) / 10 })));

// what ECharts draws for an option: per series its value axis' extent; throws where ECharts fails
async function drawnValueAxes(props) {
    const echarts = await import(echartsUrl);
    const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 800, height: 500 });
    try {
        chart.setOption({ ...(await drawnFacets(props, 800, 12)), animation: false });
        return chart.getModel().getSeries().map((s) => {
            const axis = s.coordinateSystem.getAxes().find((a) => a.scale.type !== "ordinal");
            return { name: s.name, dim: axis.dim, grid: s.coordinateSystem.model.componentIndex, extent: axis.scale.getExtent() };
        });
    } finally {
        chart.dispose();
    }
}

test("-Horizontal and -SecondaryY: the second column on a value axis of its own, also with -Facet (#374, #375)", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const base = { chartType: "bar", data: causes, x: "cause", y: ["count"] };
    // -Horizontal -Facet: per cell a value x axis, one scale for every cell
    const facet = await drawnValueAxes({ ...base, horizontal: true, facet: "team" });
    assert.deepEqual(facet.map((a) => [a.dim, a.grid]), [["x", 0], ["x", 1]]);
    assert.deepEqual(facet[0].extent, facet[1].extent);
    assert.ok(facet[0].extent[1] >= 11, `the scale reaches the largest count: ${facet[0].extent}`);
    // -Horizontal -SecondaryY: the share on the second x axis, not on the count's
    const both = { ...base, y: ["count", "pct"], secondaryY: ["pct"] };
    const horizontal = await drawnValueAxes({ ...both, horizontal: true });
    assert.deepEqual(horizontal.map((a) => a.dim), ["x", "x"]);
    assert.ok(horizontal[1].extent[1] <= 1 && horizontal[0].extent[1] >= 11, JSON.stringify(horizontal));
    // its labels run along the top: a row more above the plot, clear of the toolbox
    assert.equal(buildOption({ ...both, horizontal: true }, {}).grid.top, buildOption({ ...base, horizontal: true }, {}).grid.top + 24);
    // the cells of horizontal bars link their category axes, the y axes
    assert.deepEqual(buildOption({ ...base, horizontal: true, facet: "team" }, {}).axisPointer.link, [{ yAxisIndex: "all" }]);
    // -Facet -SecondaryY, upright and -Horizontal: per cell the share on its own axis, shared by the cells
    for (const extra of [{}, { horizontal: true }]) {
        const cells = await drawnValueAxes({ ...both, ...extra, facet: "team" });
        const where = extra.horizontal ? "horizontal" : "upright";
        const count = cells.filter((a) => a.name === "count");
        const pct = cells.filter((a) => a.name === "pct");
        assert.deepEqual(cells.map((a) => a.grid), [0, 0, 1, 1], where);
        assert.ok(pct.every((a) => a.extent[1] <= 1 && a.extent[1] >= 0.4), `${where}: ${JSON.stringify(pct)}`);
        assert.ok(count.every((a) => a.extent[1] >= 11), `${where}: ${JSON.stringify(count)}`);
        assert.deepEqual(pct[0].extent, pct[1].extent, where);
    }
});

test("-Facet -Stacked: one scale for all cells up to the largest stack, also horizontal and on the secondary axis", () => {
    // cell A stacks 5 + 5 = 10, its largest single value is 5; c and d stack on the secondary axis
    const rows = [{ team: "A", x: "p", a: 5, b: 5, c: 0.2, d: 0.3 }, { team: "A", x: "q", a: 1, b: 2, c: 0.1, d: 0.1 }, { team: "B", x: "p", a: 1, b: 1, c: 0.4, d: 0.4 }, { team: "B", x: "q", a: -2, b: -3, c: 0.1, d: 0.1 }];
    const scale = (axes) => axes.map((a) => [a.min, a.max]);
    for (const horizontal of [false, true]) {
        const o = buildOption({ chartType: "bar", data: rows, x: "x", y: ["a", "b"], stacked: true, facet: "team", horizontal }, {});
        // negative values stack apart, as ECharts stacks them: -2 + -3
        assert.deepEqual(scale(horizontal ? o.xAxis : o.yAxis), [[-5, 10], [-5, 10]], `horizontal ${horizontal}`);
    }
    const secondary = buildOption({ chartType: "bar", data: rows, x: "x", y: ["a", "b", "c", "d"], secondaryY: ["c", "d"], stacked: true, facet: "team" }, {});
    assert.deepEqual(scale(secondary.yAxis), [[-5, 10], [0, 0.8], [-5, 10], [0, 0.8]]);
    // -Normalize: every cell up to 100 % (its own axis maximum), not the largest share
    const shares = buildOption({ chartType: "bar", data: rows.filter((r) => r.a > 0), x: "x", y: ["a", "b"], normalize: true, facet: "team" }, {});
    assert.ok(shares.yAxis.every((a) => typeof a.max === "function" && a.max({ max: 100.00000001 }) >= 100 && a.min === 0), JSON.stringify(scale(shares.yAxis)));
});

test("-Facet -Stacked: ECharts stacks each cell on its own, not on the cell before", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    const rows = [{ team: "A", x: "p", a: 5, b: 5 }, { team: "A", x: "q", a: 1, b: 2 }, { team: "B", x: "p", a: 1, b: 1 }, { team: "B", x: "q", a: 2, b: 3 }];
    for (const horizontal of [false, true]) {
        const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 800, height: 400 });
        chart.setOption({ ...(await drawnFacets({ chartType: "bar", data: rows, x: "x", y: ["a", "b"], stacked: true, facet: "team", horizontal }, 800, 12)), animation: false });
        // the top of each bar as ECharts stacked it
        const tops = chart.getModel().getSeries().map((s) => { const d = s.getData(); return d.mapArray(d.getCalculationInfo("stackResultDimension"), (v) => v); });
        chart.dispose();
        assert.deepEqual(tops, [[5, 1], [10, 3], [1, 2], [2, 5]], `horizontal ${horizontal}`);
    }
});

test("-Facet: a click names the row of its own cell, not the first cell's (#383)", () => {
    // rows in mixed order, as a query returns them
    const rows = [...causes].reverse();
    for (const extra of [{}, { horizontal: true }, { y: ["count", "pct"], secondaryY: ["pct"] }]) {
        const o = buildOption({ chartType: "bar", data: rows, x: "cause", y: ["count"], facet: "team", ...extra }, {});
        assert.ok(o.series.length >= 2);
        for (const s of o.series) {
            // the cell's category axis names its facet value through its title, in cell order
            const cell = extra.horizontal ? s.yAxisIndex : s.xAxisIndex;
            const team = o.title[cell].text;
            for (const d of s.data) {
                const row = rowOf(rows, { data: d });
                assert.equal(row.team, team, `${JSON.stringify(extra)}: ${s.name} in cell ${team} names ${JSON.stringify(row)}`);
                assert.equal(row[s.name], Array.isArray(d.value) ? d.value[extra.horizontal ? 0 : 1] : d.value, JSON.stringify(row));
            }
        }
    }
});

test("fitPlot keeps a gauge's radius one number, so -GaugeStyle Ring draws its rings in a wide chart (#58)", async () => {
    const { fitPlot } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const data = [["IaaS", 99.97], ["SQL", 99.91], ["K8s", 99.85], ["Backup", 99.99]].map(([s, v]) => ({ s, v }));
    const o = buildOption({ chartType: "gauge", gaugeStyle: "Ring", data, x: "s", y: ["v"], min: 99, max: 100 }, { locale: "en-US" });
    // wide and low: the rings are made smaller to clear the legend
    const fitted = fitPlot(o, { width: 1200, height: 340 }, undefined).series;
    assert.ok(fitted.every((s) => typeof s.radius === "number"), JSON.stringify(fitted.map((s) => s.radius)));
    assert.ok(fitted[0].radius > fitted[3].radius);
});

test("-MarkArea with -Facet: one range series per cell, unique ids, no legend entry (#350)", () => {
    const rows = ["Mon", "Tue"].flatMap((d) => ["a", "b", "c"].map((x, i) => ({ d, x, v: i + 1 })));
    const o = buildOption({ chartType: "line", data: rows, x: "x", y: ["v"], facet: "d", markArea: [{ from: "b", to: "b", name: "B" }] }, {});
    const ids = o.series.map((s) => s.id).filter(Boolean);
    assert.equal(new Set(ids).size, ids.length, `duplicate series ids: ${ids}`);
    assert.equal(o.series.filter((s) => String(s.id).startsWith("__markArea")).length, 2);
    // one data series: no legend, and no room kept for one
    assert.equal(o.legend.show, false);
    assert.equal(o.facetLayout.legend, false);
});

test("-MarkArea: readable label, no part in a series' hover, one category has its width (#350)", async () => {
    const { themeObject } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js");
    const rows = [];
    for (let w = 1; w <= 4; w++) for (const s of ["Alpha", "Beta"]) rows.push({ Week: `W0${w}`, Series: s, Value: w * 10 });
    const ranges = [{ from: "W01", to: "W01", name: "Estimated", label: { position: "insideBottom" } }, { from: "W02", to: "W03", name: "Estimated" }];
    const o = buildOption({ chartType: "line", data: rows, x: "Week", y: ["Value"], groupBy: "Series", markArea: ranges }, { locale: "en-US", exportIcons });
    // on a category axis the ranges hang on an empty bar series: ECharts fills whole categories only there
    const carrier = o.series.find((s) => s.id === "__markArea");
    assert.equal(carrier.type, "bar");
    assert.deepEqual(carrier.data, []);
    assert.ok(o.series.filter((s) => s.id !== "__markArea").every((s) => !s.markArea));
    // hovering the range highlights no series, hovering a series does not fade the range
    assert.equal(carrier.markArea.silent, true);
    assert.equal(carrier.markArea.emphasis.disabled, true);
    assert.equal(carrier.markArea.blur.itemStyle.opacity, 1);
    // label options per range; otherwise the theme's text colour at the chart's font size
    assert.equal(carrier.markArea.data[0][0].label.position, "insideBottom");
    assert.equal(carrier.markArea.label.fontSize, undefined);
    assert.equal(themeObject("dark", undefined, undefined, {}).markArea.label.color, themeObject("dark", undefined, undefined, {}).markLine.label.color);
    // the toolbox's line, bar and stack switches leave the carrier alone
    const data = o.series.map((s, i) => (s.id === "__markArea" ? -1 : i)).filter((i) => i >= 0);
    assert.deepEqual(o.toolbox.feature.magicType.seriesIndex, { line: data, bar: data, stack: data });
    // one series and a range: still no legend
    const single = buildOption({ chartType: "line", data: rows.filter((r) => r.Series === "Alpha"), x: "Week", y: ["Value"], markArea: ranges }, { locale: "en-US" });
    assert.equal(single.legend.show, false);
    // bars fill categories themselves: the range stays on the first series, no extra bar slot
    const bars = buildOption({ chartType: "bar", data: rows, x: "Week", y: ["Value"], groupBy: "Series", markArea: ranges }, { locale: "en-US" });
    assert.ok(bars.series[0].markArea);
    assert.ok(!bars.series.some((s) => s.id === "__markArea"));
});

// the empty carrier series takes no palette slot: with -Facet a series first seen in a later cell
// keeps the colour it has without -MarkArea (ECharts colours series by name, in order)
test("-MarkArea leaves the series colours as they are, also with -Facet (#350)", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    const rows = [{ d: "x", h: "1", v: 1, g: "A" }, { d: "x", h: "1", v: 2, g: "B" }, { d: "y", h: "1", v: 3, g: "C" }, { d: "y", h: "1", v: 4, g: "A" }];
    const fills = (extra) => {
        const chart = echarts.init(null, null, { renderer: "svg", ssr: true, width: 800, height: 400 });
        chart.setOption({ ...buildOption({ chartType: "line", data: rows, x: "h", y: ["v"], groupBy: "g", facet: "d", ...extra }, { locale: "en-US" }), animation: false });
        const out = chart.getModel().getSeries().filter((s) => !String(s.id).startsWith("__markArea")).map((s) => `${s.name}=${s.getData().getVisual("style").fill}`);
        chart.dispose();
        return out;
    };
    assert.deepEqual(fills({ markArea: [{ from: "1", to: "1", name: "Estimated" }] }), fills({}));
});

/*
 * The types with a grid, a calendar, a matrix, a tree or a block of their own, drawn by the module's
 * ECharts: nothing lies under the icons (#409). Some draw above their plot: a value on the top bar, a
 * reference line's label. The round types are placed by fitPlot, which has tests of its own.
 */
test("no plot, axis label or value lies under the toolbox's icons, with and without a title (#409)", { skip: existsSync(echartsUrl) ? false : "the ECharts module's packages are not installed" }, async () => {
    const echarts = await import(echartsUrl);
    const { fitPlot } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/layout.js");
    const { eventsForHeight } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/events.js");
    const { SIZES } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/themes.js");
    // icons that ECharts can draw and measure
    const square = "path://M0 0h10v10h-10z";
    const icons = { csv: square, xlsx: square, fullscreen: square, onCsv() {}, onXlsx() {}, onFullscreen() {} };
    // the highest values stand on the right, below the icons
    const data = Array.from({ length: 12 }, (_, i) => ({ team: `T${i}`, group: `G${i % 3}`, at: new Date(Date.UTC(2026, 0, 1 + 25 * i)).toISOString().slice(0, 10), end: new Date(Date.UTC(2026, 0, 20 + 25 * i)).toISOString().slice(0, 10), n: 10 * (i + 1), m: 5 * i, low: i, high: 10 * i + 20, volume: 100 * i }));
    const xy = { x: "team", y: ["n"] };
    const line = { markLine: [{ value: 118, name: "Limit" }] };
    const prices = { x: "at", open: "n", close: "m", low: "low", high: "high", ...line };
    const charts = [
        ["bar", xy], ["bar", { ...xy, dataLabels: true }], ["bar", { ...xy, ...line }], ["line", { x: "at", y: ["n"], ...line }], ["scatter", { x: "n", y: ["m"] }],
        ["pareto", xy], ["waterfall", xy], ["histogram", { x: "n" }], ["boxplot", { x: "group", y: ["n"] }], ["strip", { x: "group", y: ["n"] }],
        ["heatmap", { x: "team", y: ["group"], value: "n" }], ["matrix", { x: "team", y: ["group"], value: "n" }], ["calendar", { x: "at", y: ["n"] }],
        ["candlestick", prices], ["candlestick", { ...prices, volume: "volume" }], ["gantt", { x: "at", end: "end", y: ["team"] }], ["bump", { x: "at", y: ["n"], groupBy: "group" }],
        ["themeriver", { x: "at", y: ["n"], groupBy: "group" }], ["events", { x: "at", y: ["team"], eventStyle: "Lanes" }], ["events", { x: "at", y: ["team"], eventStyle: "Grid" }],
        ["tree", { path: ["group", "team"], y: ["n"] }], ["treemap", { path: ["group", "team"], y: ["n"] }], ["funnel", xy], ["pie", xy]
    ];
    const box = (el) => { const r = el.getBoundingRect().clone(); const t = el.getComputedTransform(); if (t) r.applyTransform(t); return r; };
    // what is seen of an element: its box within the clips of its own and of the groups around it
    const seen = (el) => {
        const r = box(el);
        let [x0, y0, x1, y1] = [r.x, r.y, r.x + r.width, r.y + r.height];
        for (let at = el; at; at = at.parent) {
            const clip = at.getClipPath() && box(at.getClipPath());
            if (clip) [x0, y0, x1, y1] = [Math.max(x0, clip.x), Math.max(y0, clip.y), Math.min(x1, clip.x + clip.width), Math.min(y1, clip.y + clip.height)];
        }
        return { x0, y0, x1, y1 };
    };
    const covered = (chart) => {
        const { group } = chart.getViewOfComponentModel(chart.getModel().getComponent("toolbox"));
        const drawn = [];
        group.traverse((el) => { if (el.type === "path" && !el.invisible) drawn.push(box(el)); });
        const [left, top] = ["x", "y"].map((side) => Math.min(...drawn.map((r) => r[side])));
        const [right, bottom] = [["x", "width"], ["y", "height"]].map(([side, size]) => Math.max(...drawn.map((r) => r[side] + r[size])));
        assert.ok(bottom - top > 10 && right - left > 100, `the toolbox is drawn: ${left}, ${top} to ${right}, ${bottom}`);
        const inToolbox = (el) => { for (let at = el; at; at = at.parent) if (at === group) return true; return false; };
        return chart.getZr().storage.getDisplayList(true)
            .filter((el) => !inToolbox(el) && !el.invisible && !el.ignore)
            .map((el) => ({ el, at: seen(el) }))
            .filter(({ at }) => at.x0 <= at.x1 && at.y0 <= at.y1 && at.x0 < right && at.x1 > left && at.y0 < bottom - 0.5 && at.y1 > top + 0.5)
            .map(({ el, at }) => `${el.type} ${el.style?.text ?? ""} at ${Math.round(at.y0)}`);
    };
    for (const [chartType, extra] of charts) {
        for (const width of [480, 900]) {
            for (const titles of [{ title: "Tickets" }, { title: "Tickets", subtitle: "Last week" }, {}]) {
                const props = { chartType, data, ...titles, ...extra };
                const size = { width, height: 400 };
                const chart = echarts.init(null, null, { renderer: "svg", ssr: true, ...size });
                try {
                    const base = eventsForHeight(buildOption(props, { locale: "en-US", exportIcons: icons }), size.height);
                    chart.setOption({ ...fitPlot(optionForWidth(base, responsive(base, props, { locale: "en-US" }), width), size, undefined, SIZES), animation: false });
                    assert.deepEqual(covered(chart), [], `${chartType} ${JSON.stringify({ ...titles, ...extra })} at ${width} px`);
                } finally {
                    chart.dispose();
                }
            }
        }
    }
});

test("without a toolbox a plot keeps its place below the title, also in a tiny chart, which shows none (#409)", () => {
    const data = [{ team: "a", day: "2026-01-02", n: 1 }, { team: "b", day: "2026-02-03", n: 2 }];
    const bar = { chartType: "bar", data, x: "team", y: ["n"], title: "Tickets" };
    const top = (props) => buildOption({ ...props, toolbox: false }, {}).grid.top;
    assert.deepEqual([top(bar), top({ ...bar, subtitle: "Last week" }), top({ ...bar, title: undefined })], [60, 80, 24]);
    assert.equal(buildOption({ chartType: "calendar", data, x: "day", y: ["n"], title: "Tickets", subtitle: "Last week", toolbox: false }, {}).calendar[0].top, 80);
    const tiny = (props) => { const base = buildOption(props, {}); return optionForWidth(base, responsive(base, props), 300); };
    assert.equal(tiny(bar).toolbox.show, false);
    // every part a tiny chart draws starts where it does without a toolbox
    const names = { title: "Tickets", yTitle: "Count", xTitle: "Team", secondaryTitle: "Share" };
    const charts = [bar, { ...bar, y: ["n", "n"], secondaryY: ["n"], ...names }, { ...bar, chartType: "pareto", horizontal: true, ...names }, { ...bar, chartType: "histogram", x: "n" }, { ...bar, chartType: "waterfall" },
        { ...bar, chartType: "heatmap", y: ["day"], value: "n" }, { ...bar, chartType: "matrix", y: ["day"], value: "n" }, { ...bar, chartType: "calendar", x: "day" }, { ...bar, chartType: "bump", x: "day", groupBy: "team" },
        { ...bar, chartType: "candlestick", open: "n", close: "n", low: "n", high: "n", volume: "n" }, { ...bar, chartType: "tree", path: ["team", "day"] }];
    const tops = (option) => ["grid", "matrix", "calendar", "series"].flatMap((key) => [option[key] ?? []].flat()).map((part) => part.top);
    for (const chart of charts) assert.deepEqual(tops(tiny(chart)), tops(tiny({ ...chart, toolbox: false })), chart.chartType);
    // the app's own top wins
    assert.equal(tiny({ ...bar, options: { grid: { top: 90 } } }).grid.top, 90);
});
