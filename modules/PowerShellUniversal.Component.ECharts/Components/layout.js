import { DARK_TEXT, LIGHT_TEXT, blend, contrastRatio, textOn as contrastingText, lighten, parseColor } from "./contrast.js";
import { EXTREMES } from "./fillText.js";
import { BASE_FONT, TITLE } from "./fonts.js";
import { END_NAME_GAP, TOOLBOX_MARGIN, endNameOf, endNameRoom, isPlainObject, mergeOptions } from "./optionParts.js";
import { fitLineTexts } from "./lineText.js";
import { ICONS, SPACES } from "./look.js";
import { textWidth, widest } from "./textWidth.js";
import { SIZES, chartColors } from "./themes.js";

/*
 * Room for title, toolbox and legend in charts without a cartesian grid. A grid keeps its plot clear
 * of them through grid.top/bottom; funnels, treemaps, pies, sunbursts, gauges and polar/radar charts
 * are laid out by their own box or by a centre and radius relative to the whole chart, so they ran
 * under the toolbox or a legend that wraps over several lines in a narrow container.
 *
 * fitPlot() runs where the chart's size is known (EChart.jsx, after the width rules): it estimates the
 * bands title, toolbox and legend take from the option itself and moves or shrinks the plot out of
 * them. What the user set in -Options for a series or a coordinate system is kept. -Facet grids are
 * the one grid case: layoutFacets() places their cells for the chart's real height.
 */

const RECT_BOX = new Set(["funnel", "treemap"]);
const PIE_BOX = new Set(["pie"]);
const CENTERED = new Set(["sunburst", "gauge"]);
const GAP = 6;

function list(v) {
    return Array.isArray(v) ? v : v ? [v] : [];
}

function pct(value, of) {
    if (typeof value === "number") return value;
    const s = String(value ?? "").trim();
    if (s.endsWith("%")) return (parseFloat(s) / 100) * of;
    const n = parseFloat(s);
    return Number.isFinite(n) ? n : undefined;
}

// the user's -Options part for element i of a generated array (series[i]), or for every element
function userPart(user, key, i) {
    const part = user && user[key];
    if (Array.isArray(part)) return part[i] || {};
    return part && typeof part === "object" ? part : {};
}

function setsAny(part, keys) {
    return keys.some((k) => Object.prototype.hasOwnProperty.call(part, k));
}

// ---- legend ------------------------------------------------------------------------------------

function legendNames(option, legend) {
    if (Array.isArray(legend.data)) return legend.data.map((d) => (d && typeof d === "object" ? d.name : d));
    const names = [];
    for (const s of list(option.series)) {
        if (s.type === "pie" || s.type === "funnel") for (const d of list(s.data)) names.push(d && typeof d === "object" ? d.name : d);
        else if (s.name !== undefined) names.push(s.name);
    }
    return names.map((n) => String(n ?? ""));
}

/*
 * Lines a horizontal legend takes at this width: always one for "scroll" (it pages instead), for
 * "plain" the items packed line by line. Text width is estimated (0.6 em per character), on the safe
 * side for proportional fonts.
 */
export function legendRows(option, width) {
    const legend = list(option.legend)[0];
    if (!legend || legend.show === false || legend.orient === "vertical") return 0;
    if (legend.type !== "plain") return 1;
    const font = (legend.textStyle && legend.textStyle.fontSize) || BASE_FONT;
    const icon = legend.itemWidth ?? 25;
    const gap = legend.itemGap ?? SPACES.normal;
    const room = Math.max(1, width - 20);
    let rows = 1;
    let used = 0;
    for (const name of legendNames(option, legend)) {
        const item = icon + 5 + name.length * font * 0.6;
        if (used > 0 && used + item > room) {
            rows += 1;
            used = 0;
        }
        used += item + gap;
    }
    return rows;
}

function legendHeight(rows, legend) {
    const item = Math.max(legend.itemHeight ?? 14, ((legend.textStyle && legend.textStyle.fontSize) || BASE_FONT) + 2);
    return 10 + rows * item + (rows - 1) * (legend.itemGap ?? SPACES.normal);
}

// ---- bands ---------------------------------------------------------------------------------------

/*
 * The bands at the top and bottom of the chart that the plot must stay out of, in px from the top
 * and from the bottom, and the toolbox's rectangle (it sits top right, so a round plot may pass it).
 */
export function plotBands(option, width) {
    let top = 0;
    let bottom = 0;
    const title = list(option.title)[0];
    if (title && title.show !== false && (title.text || title.subtext)) {
        // padding 5, a main line of about 30 px (18 px bold), a sub line of 20 px (13 px), both growing
        // with the text size (--psu-chart-font-size, fonts.js)
        const main = (title.textStyle && title.textStyle.fontSize) || TITLE;
        const sub = (title.subtextStyle && title.subtextStyle.fontSize) || BASE_FONT;
        top = Math.max(top, 5 + (title.text ? Math.round(main * 5 / 3) : 0) + (title.subtext ? Math.round(sub * 1.5) : 0));
    }
    const legend = list(option.legend)[0];
    const rows = legend ? legendRows(option, width) : 0;
    if (rows) {
        if (legend.bottom !== undefined) bottom = Math.max(bottom, (pct(legend.bottom, 0) || 0) + legendHeight(rows, legend));
        else if (typeof legend.top === "number") top = Math.max(top, legend.top + legendHeight(rows, legend));
    }
    let toolbox = null;
    const tb = list(option.toolbox)[0];
    if (tb && tb.show !== false) {
        const size = tb.itemSize ?? ICONS.size;
        const gap = tb.itemGap ?? SPACES.normal;
        const shown = Object.values(tb.feature || {}).filter((f) => f && f.show !== false).length;
        const y = typeof tb.top === "number" ? tb.top : 0;
        // measured (ECharts 6.1): 5 icons of 15 px with gaps of 10 take 133 px, of 13 px with gaps of
        // 6 take 108 px, ending 15 px left of `right`; the icons start TOOLBOX_MARGIN px below `top`
        const w = shown * (size + gap) + 13;
        toolbox = { x: width - (tb.right ?? 8) - 15 - w, y, w: w + 15, h: TOOLBOX_MARGIN + size + 5 };
    }
    return { top, bottom, toolbox };
}

// a circle closer than GAP to the rectangle counts as touching it
function circleHitsRect(cx, cy, r, rect) {
    const nx = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const ny = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    return (cx - nx) ** 2 + (cy - ny) ** 2 < (r + GAP) ** 2;
}

/*
 * A round plot (centre cx/cy, outer radius r in px) inside the band [top, height - bottom]: moved down
 * past the toolbox when it would run under it, shrunk only when it does not fit otherwise.
 * Returns { cy, scale } or null when it fits as it is.
 */
function fitCircle(cx, cy, r, bands, height) {
    let top = bands.top;
    if (bands.toolbox && circleHitsRect(cx, cy, r, bands.toolbox)) top = Math.max(top, bands.toolbox.y + bands.toolbox.h);
    const bottom = height - bands.bottom;
    if (cy - r >= top + GAP && cy + r <= bottom - GAP) return null;
    const room = Math.max(10, bottom - top - 2 * GAP);
    const nr = Math.min(r, room / 2);
    const ny = Math.min(Math.max(cy, top + GAP + nr), bottom - GAP - nr);
    return { cy: ny, scale: nr / r };
}

// a component or series laid out by centre and radius relative to the whole chart (sunburst, gauge,
// polar, radar): the new centre and radius in px; gauges with one centre (rings) move together
function fitCentered(items, bands, width, height) {
    const groups = new Map();
    for (const item of items) {
        const center = list(item.obj.center).length ? item.obj.center : ["50%", "50%"];
        const key = JSON.stringify(center);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(item);
    }
    for (const [key, group] of groups) {
        const center = JSON.parse(key);
        const cx = pct(center[0], width);
        const cy = pct(center[1], height);
        const size = Math.min(width, height) / 2;
        const radii = group.map((g) => {
            const r = Array.isArray(g.obj.radius) ? g.obj.radius : [0, g.obj.radius ?? g.fallback];
            return [pct(r[0], size) || 0, pct(r[1], size)];
        });
        const outer = Math.max(...radii.map((r) => r[1] || 0));
        if (!(outer > 0) || cx === undefined || cy === undefined) continue;
        const fit = fitCircle(cx, cy, outer, bands, height);
        if (!fit) continue;
        group.forEach((g, i) => {
            if (g.locked) return;
            const outerR = Math.round(radii[i][1] * fit.scale);
            // a gauge takes only one number: with [inner, outer] it draws nothing (#58)
            const radius = g.obj.type === "gauge" ? outerR : [Math.round(radii[i][0] * fit.scale), outerR];
            g.set({ center: [center[0], Math.round(fit.cy)], radius });
        });
    }
}

// ---- text ---------------------------------------------------------------------------------------

// the height ECharts gives a line of text, on the safe side
const lineHeight = (font) => font * 1.25;
const linesOf = (text) => String(text ?? "").split("\n");

// about the size of a label in px
function textSize(text, font) {
    const lines = linesOf(text);
    return { w: widest(lines, font), h: lines.length * lineHeight(font) };
}

// ---- funnel labels -------------------------------------------------------------------------------

/*
 * The stages of a vertical funnel as ECharts lays them out (funnelLayout: the value range [min, max]
 * maps to [minSize, maxSize] of the box width; a stage runs from its own width at the top to the next
 * stage's width at the bottom, the last one to the smallest size).
 */
export function funnelStages(s, width, height, left = pct(s.left, width) ?? 0, boxW = pct(s.width, width) ?? width - left - (pct(s.right, width) ?? 0)) {
    const data = list(s.data).map((d) => (d && typeof d === "object" ? d : { value: d }));
    const value = (d) => (typeof d.value === "number" ? d.value : 0);
    const order = data.map((d, i) => i);
    if (s.sort !== "none") order.sort((a, b) => (s.sort === "ascending" ? value(data[a]) - value(data[b]) : value(data[b]) - value(data[a])));
    const values = data.map(value);
    const min = s.min ?? Math.min(0, ...values);
    const max = s.max ?? Math.max(...values);
    const lo = pct(s.minSize ?? "0%", boxW) ?? 0;
    const hi = pct(s.maxSize ?? "100%", boxW) ?? boxW;
    const size = (v) => (max > min ? lo + ((Math.min(Math.max(v, min), max) - min) / (max - min)) * (hi - lo) : hi);
    const top = pct(s.top, height) ?? 0;
    const boxH = height - top - (pct(s.bottom, height) ?? 0);
    const gap = s.gap || 0;
    const stageH = (boxH - gap * (data.length - 1)) / Math.max(1, data.length);
    // ascending: the smallest stage on top, the funnel widens downwards
    const next = (i) => (i + 1 < order.length ? size(value(data[order[i + 1]])) : lo);
    return order.map((index, i) => ({ index, top: size(value(data[index])), bottom: next(i), height: stageH }));
}

function labelText(s, d, sum) {
    const f = d.label && d.label.formatter !== undefined ? d.label.formatter : s.label && s.label.formatter;
    const p = { name: d.name, value: d.value, percent: sum ? (d.value / sum) * 100 : 0, data: d };
    if (typeof f === "function") return String(f(p));
    if (typeof f === "string") return f.replace(/\{b\}/g, String(d.name ?? "")).replace(/\{c\}/g, String(d.value ?? "")).replace(/\{d\}/g, p.percent.toFixed(2));
    return String(d.name ?? "");
}

/*
 * Labels inside funnel stages that are too small for them (the last stages, or every stage of a low
 * chart with many of them) go to the right of the funnel on one line, with a label line; the funnel
 * gets narrower to make room. When even that leaves no room, they are hidden (the tooltip and the
 * legend still name the stage). A label that sticks out of its stage would otherwise be dark text on
 * the page background in dark mode, or cover the neighbouring labels. A `left` or `width` the app set
 * in -Options (`mine`, the series' part of it) stays: the labels then go out beside the app's box, or
 * are hidden when it leaves no room for them.
 */
export function fitFunnelLabels(s, width, height, mine = {}) {
    if (s.orient === "horizontal" || !isInside(s.label) || !Array.isArray(s.data)) return s;
    const font = s.label.fontSize || BASE_FONT;
    const data = s.data.map((d) => (d && typeof d === "object" ? d : { value: d }));
    const sum = data.reduce((a, d) => a + (typeof d.value === "number" ? d.value : 0), 0);
    const texts = data.map((d) => labelText(s, d, sum));
    const fits = (stage) => {
        const { h } = textSize(texts[stage.index], font);
        if (h > stage.height - SPACES.hairline) return false;
        const widthAt = (y) => stage.top + (stage.bottom - stage.top) * Math.min(1, y / stage.height);
        // each line against the stage at the line's own two edges: stages narrow downwards, so a short last line fits
        return linesOf(texts[stage.index]).every((line, i) => {
            const y = (stage.height - h) / 2 + i * lineHeight(font);
            return textWidth(line, font) + SPACES.normal <= Math.min(widthAt(y), widthAt(y + lineHeight(font)));
        });
    };
    let misfits = funnelStages(s, width, height).filter((st) => !fits(st)).map((st) => st.index);
    if (!misfits.length) return s;
    const oneLine = (t) => t.replace(/\n/g, " ");
    const lineLength = 20;
    const room = Math.max(...misfits.map((i) => textSize(oneLine(texts[i]), font).w)) + lineLength + 5 + GAP;
    const left = Math.max(8, Math.round(width * 0.04));
    const boxW = width - left - room - GAP;
    const out = { ...s };
    // the app's box: the labels need the room right of it; the module's: the funnel keeps 45 % of the width
    const kept = setsAny(mine, ["left", "width"]);
    const appLeft = pct(s.left, width) ?? 0;
    const appRight = appLeft + (pct(s.width, width) ?? width - appLeft - (pct(s.right, width) ?? 0));
    if (kept ? width - appRight >= room : boxW >= width * 0.45) {
        if (!kept) Object.assign(out, { left, width: Math.round(boxW) });
        // narrower: a stage that fitted may not fit any more
        misfits = funnelStages(out, width, height).filter((st) => !fits(st)).map((st) => st.index);
        const base = s.label.formatter;
        const single = typeof base === "function" ? (p) => oneLine(String(base(p))) : base;
        out.data = data.map((d, i) => (misfits.includes(i) ? { ...d, label: { ...(d.label || {}), position: "right", formatter: single }, labelLine: { show: true, length: lineLength, ...(d.labelLine || {}) } } : d));
        // outside labels of thin neighbouring stages may still touch
        out.labelLayout = { hideOverlap: true, ...(s.labelLayout || {}) };
    } else {
        out.data = data.map((d, i) => (misfits.includes(i) ? { ...d, label: { ...(d.label || {}), show: false } } : d));
    }
    return out;
}

// ---- layered network graph -----------------------------------------------------------------------

function isPlacedGraph(s) {
    return s.type === "graph" && s.layout === "none" && list(s.data).some((d) => d && typeof d.x === "number");
}

/*
 * A layered graph's box below title, legend and toolbox and above the bottom, with room for the
 * largest node and the labels under the nodes; the node coordinates rescaled to the box.
 */
function fitGraph(s, bands, width, height, mine) {
    const data = list(s.data);
    const symbol = Math.max(10, ...data.map((d) => (typeof d.symbolSize === "number" ? d.symbolSize : 10)));
    const font = (s.label && s.label.fontSize) || BASE_FONT;
    const labelled = s.label && s.label.show !== false;
    const longest = labelled ? Math.max(0, ...data.map((d) => textSize(d.name, font).w)) : 0;
    const reach = bands.toolbox ? Math.max(bands.top, bands.toolbox.y + bands.toolbox.h) : bands.top;
    const side = Math.round(Math.max(symbol / 2, longest / 2) + GAP);
    if (!setsAny(mine, ["top"])) s.top = Math.round(reach + symbol / 2 + GAP);
    if (!setsAny(mine, ["bottom"])) s.bottom = Math.round(bands.bottom + symbol / 2 + (labelled ? font * 1.25 + 5 : 0) + GAP);
    if (!setsAny(mine, ["left"])) s.left = side;
    if (!setsAny(mine, ["right"])) s.right = side;
    const boxW = width - pct(s.left, width) - pct(s.right, width);
    const boxH = height - pct(s.top, height) - pct(s.bottom, height);
    // ECharts maps the extent of the coordinates onto the box. With the px of the chart as coordinates it moves
    // and scales nothing: the nodes stay round, and the labels on the lines, which ECharts places without that
    // mapping when they have a labelLayout, stand on their lines in their text size
    const span = (key) => {
        const v = data.map((d) => d[key]).filter((n) => typeof n === "number");
        return Math.max(...v) - Math.min(...v);
    };
    const spanX = span("x");
    const spanY = span("y");
    if (boxW > 0 && boxH > 0 && spanX > 0 && spanY > 0 && !setsAny(mine, ["data"])) {
        const [left, top] = [pct(s.left, width), pct(s.top, height)];
        const least = (key) => Math.min(...data.map((d) => d[key]).filter((n) => typeof n === "number"));
        const [minX, minY] = [least("x"), least("y")];
        s.data = data.map((d) => (typeof d.y === "number" ? { ...d, x: left + (d.x - minX) * (boxW / spanX), y: top + (d.y - minY) * (boxH / spanY) } : d));
        s.links = fitLineTexts(s);
    }
}

// ---- radial bars ---------------------------------------------------------------------------------

/*
 * radialbar: the ring names sit right-aligned next to where the rings start (12 o'clock); the round
 * cap of each ring reaches half the ring's width past that line, so the names keep that distance.
 * A ring is at most 80 % of its band (ECharts' barCategoryGap of 20 %).
 */
function fitRingNames(option, width, height, user) {
    const axis = option.radiusAxis;
    if (!axis || axis.type !== "category" || !option.angleAxis || option.angleAxis.type !== "value") return;
    if (setsAny(userPart(user, "radiusAxis", 0).axisLabel || {}, ["margin"])) return;
    const polar = list(option.polar)[0] || {};
    const size = Math.min(width, height) / 2;
    const r = Array.isArray(polar.radius) ? polar.radius : [0, polar.radius ?? "75%"];
    const inner = pct(r[0], size) || 0;
    const outer = pct(r[1], size) || size;
    const rings = Math.max(1, list(axis.data).length);
    const cap = ((outer - inner) / rings) * 0.8 / 2;
    option.radiusAxis = { ...axis, axisLabel: { ...(axis.axisLabel || {}), margin: Math.round(cap + GAP) } };
}

/*
 * The room for -XTitle at the end of an upright x axis (withEndName, endNameRoom) is at most `share` of
 * the chart's width (--psu-chart-axis-name-max, default 30 %), and never more than the plot keeps: half
 * of the width right of the grid's left edge. A longer name is cut with an ellipsis by ECharts'
 * nameTruncate (#397); a share of 0 leaves no room and hides the name. A grid right of -Options or an
 * axis nameTruncate of -Options wins. Lying charts put another name there and reserve no room for it.
 */
export function capEndName(option, width, share, user) {
    const name = endNameOf(option);
    if (!isPlainObject(option.grid) || !name) return option;
    const axes = list(option.xAxis);
    const room = endNameRoom(name);
    const left = Number(option.grid.left);
    const cap = Math.min(Math.round(width * share), Math.floor((width - (Number.isFinite(left) ? left : 0)) / 2));
    if (room <= cap || !(option.grid.right >= room)) return option;
    const out = { ...option };
    if (!setsAny(userPart(user, "grid", 0), ["right"])) out.grid = { ...option.grid, right: cap };
    if (!setsAny(userPart(user, "xAxis", 0), ["nameTruncate"])) {
        const capped = { ...axes[0], nameTruncate: { maxWidth: Math.max(0, cap - END_NAME_GAP) } };
        out.xAxis = Array.isArray(option.xAxis) ? [capped, ...axes.slice(1)] : capped;
    }
    return out;
}

// charts whose plot fitPlot() places: their layout depends on the chart's size, so the component
// applies the option again when the size changes noticeably
export function needsFit(option) {
    return Boolean(option && (option.facetLayout || option.polar || option.radar || list(option.series).some((s) => RECT_BOX.has(s.type) || PIE_BOX.has(s.type) || CENTERED.has(s.type) || isPlacedGraph(s))));
}

/*
 * The option with the plot of a non-grid chart moved out of the bands of title, toolbox and legend.
 * size: { width, height } of the chart in px; user: the -Options of the chart; sizes: the lengths
 * of the page's --psu-chart-* size tokens (themes.js chartSizes).
 */
export function fitPlot(option, size, user, sizes = SIZES) {
    const width = size && size.width;
    const height = size && size.height;
    if (option && option.facetLayout) {
        // small multiples: their cells for the measured height; the layout key is not for ECharts
        const { facetLayout, ...rest } = option;
        if (!(height > 0)) return rest;
        // the chart's own title comes first, then one per cell. A cell title as drawn before keeps all
        // but its place: -Options, the width rules and the text sizes (sizeText ran before) are in it
        // already, and its band above the cell is measured from it
        const own = facetLayout.title ? 1 : 0;
        const title = list(rest.title).slice();
        const cells = layoutFacets(facetLayout, height, { ...drawnFacetText(title.slice(own), list(rest.yAxis)), gap: sizes.facetTitleGap });
        cells.title.forEach((t, i) => {
            const drawn = title[own + i];
            title[own + i] = drawn ? { ...drawn, left: t.left, top: t.top } : t;
        });
        return { ...rest, grid: cells.grid.map((g, i) => mergeOptions(g, userPart(user, "grid", i))), title };
    }
    if (!(width > 0 && height > 0) || !option) return option;
    if (!needsFit(option)) return capEndName(option, width, sizes.endNameShare ?? SIZES.endNameShare, user);
    const series = list(option.series);
    const bands = plotBands(option, width);
    const out = { ...option, series: series.map((s) => ({ ...s })) };
    const centered = [];
    out.series.forEach((s, i) => {
        const mine = userPart(user, "series", i);
        if (RECT_BOX.has(s.type)) {
            // a funnel's widest stage and a treemap span the width: below title, toolbox and top legend
            const reach = bands.toolbox ? Math.max(bands.top, bands.toolbox.y + bands.toolbox.h) : bands.top;
            if (!setsAny(mine, ["top"])) s.top = Math.max(pct(s.top, height) || 0, reach + GAP);
            if (!setsAny(mine, ["bottom"])) s.bottom = Math.max(pct(s.bottom, height) || 0, bands.bottom + GAP);
            if (s.type === "funnel") Object.assign(s, fitFunnelLabels(s, width, height, mine));
        } else if (isPlacedGraph(s)) {
            fitGraph(s, bands, width, height, mine);
        } else if (PIE_BOX.has(s.type)) {
            if (setsAny(mine, ["top", "bottom", "center", "radius"])) return;
            // the pie sits in its box (top/bottom); centre and radius relative to that box
            const boxTop = pct(s.top, height) || 0;
            const boxBottom = Math.max(pct(s.bottom, height) || 0, bands.bottom + GAP);
            const boxH = height - boxTop - boxBottom;
            const center = list(s.center).length ? s.center : ["50%", "50%"];
            const r = Array.isArray(s.radius) ? s.radius : [0, s.radius ?? "50%"];
            const outer = pct(r[1], Math.min(width, boxH) / 2);
            const cx = pct(center[0], width);
            const cy = boxTop + pct(center[1], boxH);
            s.bottom = boxBottom;
            const fit = outer > 0 ? fitCircle(cx, cy, outer, { ...bands, bottom: boxBottom }, height) : null;
            if (fit) s.top = Math.max(boxTop, Math.round(fit.cy - outer * fit.scale - GAP));
        } else if (CENTERED.has(s.type)) {
            centered.push({ obj: s, fallback: s.type === "gauge" ? "75%" : "100%", locked: setsAny(mine, ["center", "radius"]), set: (v) => Object.assign(s, v) });
        }
    });
    for (const key of ["polar", "radar"]) {
        if (!option[key]) continue;
        const parts = list(option[key]).map((p) => ({ ...p }));
        parts.forEach((p, i) => centered.push({ obj: p, fallback: key === "radar" ? "75%" : "100%", locked: setsAny(userPart(user, key, i), ["center", "radius"]), set: (v) => Object.assign(p, v) }));
        out[key] = Array.isArray(option[key]) ? parts : parts[0];
    }
    fitCentered(centered, bands, width, height);
    fitRingNames(out, width, height, user);
    return out;
}

// ---- labels on fills -----------------------------------------------------------------------------

function itemColor(item) {
    return item && typeof item === "object" && item.itemStyle && typeof item.itemStyle.color === "string" ? item.itemStyle.color : undefined;
}

function withLabelColor(item, color) {
    if (!color) return item;
    const base = item && typeof item === "object" ? item : { value: item };
    // a colour the user gave the label stays
    if (base.label && base.label.color) return base;
    return { ...base, label: { ...(base.label || {}), color } };
}

// palette colour per name in order of first appearance, as ECharts picks it per series
function paletteByName(palette) {
    const seen = new Map();
    return (name) => {
        if (!seen.has(name)) seen.set(name, palette[seen.size % palette.length]);
        return seen.get(name);
    };
}

// only labels placed on the shape: ECharts' default for pie and funnel labels is outside
function isInside(label) {
    return Boolean(label && label.show !== false && (String(label.position).startsWith("inside") || label.position === "center"));
}

// bars with an opacity of their own: the label colour for their fill as drawn over the page
function translucentLabels(data, fill, textOn) {
    if (!Array.isArray(data)) return data;
    const opacityOf = (d) => (d && typeof d === "object" && d.itemStyle && typeof d.itemStyle.opacity === "number" ? d.itemStyle.opacity : 1);
    return data.some((d) => opacityOf(d) < 1) ? data.map((d) => (opacityOf(d) < 1 ? withLabelColor(d, textOn(fill, opacityOf(d))) : d)) : data;
}

// the label of one data item: its own position wins over the series'
function itemLabel(series, item) {
    const own = item && typeof item === "object" && item.label;
    return own ? { ...(series.label || {}), ...own } : series.label;
}

// a fill at an opacity as the eye sees it, in a form contrast.js reads: any colour ECharts can draw, a
// translucent one over the page; undefined for what is no colour, such as a gradient
function seenFill(fill, background, colorTool, opacity = 1) {
    const read = (color) => (typeof color === "string" ? colorTool.parse(color) : undefined);
    const opaque = (rgba) => rgba && colorTool.stringify(rgba.slice(0, 3), "rgb");
    const drawn = read(fill);
    return drawn && blend(opaque(drawn), opaque(read(background)), drawn[3] * opacity);
}

// textOn: the darker or the lighter text token, whichever contrasts more with a fill (at an opacity); lift: a
// colour made lighter as ECharts does. Without the library, both read hex and rgb() only
function fillTools(background, theme, echarts) {
    const seen = echarts ? (fill, opacity) => seenFill(fill, background, echarts.color, opacity) : (fill, opacity = 1) => blend(fill, background, opacity);
    return { textOn: (fill, opacity) => contrastingText(seen(fill, opacity), theme.fillTextDark, theme.fillTextLight), lift: echarts ? echarts.color.lift : lighten };
}

/*
 * The place in `inks` (dark, light, black, white) of the text colour for a cell: the better one of the first
 * two, and on a fill between them, where neither reaches 4.5:1, black or white. fill: as ECharts drew it,
 * which may be translucent over `background`.
 */
function inkOn(fill, background, inks, colorTool) {
    const seen = parseColor(seenFill(fill, background, colorTool));
    if (!seen) return 0;
    const ratios = inks.map((ink) => contrastRatio(parseColor(ink), seen));
    const better = (a, b) => (ratios[a] >= ratios[b] ? a : b);
    return ratios[better(0, 1)] >= 4.5 ? better(0, 1) : better(2, 3);
}

// a formatter given as text, as ECharts fills it in: {a}, {b}, {c}, then a column as {@[2]}, {@2} or {@value}
function fillTemplate(template, p, textFormat) {
    const values = list(p.value);
    const column = (name) => (/^\[?\d+\]?$/.test(name) ? values[Number(name.replace(/[[\]]/g, ""))] : values[(p.dimensionNames || []).indexOf(name)]);
    return textFormat.formatTpl(template, p).replace(/\{@([^{}]+)\}/g, (_, name) => String(column(name) ?? ""));
}

// the values in the cells of a heatmap: each text takes its colour from the fill ECharts drew, when it draws it
function cellLabels(s, theme, background, echarts) {
    const format = s.label && s.label.formatter;
    // a text with styles of its own, {name|text}, has its colours
    if (!echarts || !(s.label && s.label.show) || theme.cellText || /\{[^{}|]+\|/.test(typeof format === "string" ? format : "")) return s;
    const inks = [parseColor(theme.fillTextDark) ? theme.fillTextDark : DARK_TEXT, parseColor(theme.fillTextLight) ? theme.fillTextLight : LIGHT_TEXT, ...EXTREMES];
    const styled = (p) => {
        const text = typeof format === "function" ? format(p) : fillTemplate(format || "{@value}", p, echarts.format);
        if (p.data && p.data.label && p.data.label.color) return text;
        const ink = inkOn(p.color, background, inks, echarts.color);
        // a style of ECharts' rich text ends at the line and at a brace
        return String(text).replace(/[^}\n]+/g, (part) => `{ink${ink}|${part}}`);
    };
    return { ...s, label: { ...s.label, formatter: styled, rich: { ...s.label.rich, ...Object.fromEntries(inks.map((color, i) => [`ink${i}`, { color }])) } } };
}

// the value of a tree's node: its own, or the sum of the nodes below it
function nodeValue(node) {
    const own = Number(list(node.value)[0]);
    return node.value !== undefined && node.value !== null && Number.isFinite(own) ? own : (node.children || []).reduce((sum, child) => sum + nodeValue(child), 0);
}

/*
 * The palette colour of each top-level node: ECharts hands them out in the order it draws, largest first.
 * A treemap counts every tile. A sunburst goes by name, also for a node with a colour of its own when a
 * ring outside it has none: that ring takes the node's palette colour.
 */
function topColors(s, colors) {
    const nodes = s.data || [];
    const values = nodes.map(nodeValue);
    const order = nodes.map((_, i) => i);
    const sorted = s.sort === undefined || (s.type === "sunburst" ? s.sort !== null : Boolean(s.sort));
    // of two equal ones, a treemap draws the later one first, a sunburst the earlier one; ascending the other way round
    const tie = s.type === "sunburst" ? 1 : -1;
    if (s.sort === "asc") order.sort((a, b) => values[a] - values[b] || (b - a) * tie);
    else if (sorted) order.sort((a, b) => values[b] - values[a] || (a - b) * tie);
    const byName = paletteByName(colors);
    const picks = (node) => !itemColor(node) || (node.children || []).some(picks);
    const picked = [];
    order.forEach((node, place) => {
        if (s.type === "treemap") picked[node] = colors[place % colors.length];
        else if (picks(nodes[node])) picked[node] = byName(String(nodes[node].name ?? node));
    });
    return picked;
}

// the names in the tiles of a treemap and the rings of a sunburst; another series stays as it is
function treeLabels(s, colors, textOn, lift) {
    if (s.type !== "treemap" && s.type !== "sunburst") return s;
    const top = topColors(s, colors);
    const height = (nodes) => (nodes || []).reduce((h, n) => Math.max(h, 1 + height(n.children)), 0);
    const treeHeight = height(s.data);
    const walk = (nodes, depth, inherited) => (nodes || []).map((n, i) => {
        let fill = itemColor(n) || (depth === 1 ? top[i] : inherited);
        // the rings outside a sunburst's first one start from its palette colour, also when it has its own
        const passed = s.type !== "sunburst" ? fill : depth === 1 ? top[i] : inherited;
        // ECharts: sunburst rings below the first are lighter by depth (its tree height counts
        // the root it adds above the data; measured: the second of two rings 25 % lighter)
        if (s.type === "sunburst" && depth > 1 && !itemColor(n)) fill = lift(inherited, ((depth - 1) / treeHeight) * 0.5);
        // (a treemap's group headers sit on the gap colour of the theme, not on the fill: left alone)
        const node = withLabelColor(n, textOn(fill));
        return n.children ? { ...node, children: walk(n.children, depth + 1, passed) } : node;
    });
    return { ...s, data: walk(s.data, 1) };
}

/*
 * Labels drawn on a fill (stacked bars, funnel stages, pie slices with inside labels, treemap tiles,
 * sunburst rings, heatmap cells) get the text colour with the higher contrast to that fill. The fills are the
 * palette colours ECharts assigns: per data item for funnel and pie, per top-level node, by size, for treemap
 * (children keep it) and sunburst (deeper rings lighter, as ECharts draws them). A bar drawn at an
 * opacity of its own (the dimmed bars of -Type pareto) is read as its fill over `background`, the page.
 * `theme` (themes.js chartColors) holds the two text colours on fills and the muted colour of the
 * lines to funnel labels outside their stages.
 * `echarts` is the library, which reads any colour it can draw (a CSS name, hsl(), a translucent one) and the
 * templates of heatmap cells. Without it, only hex and rgb() fills count and heatmap cells stay as they are.
 */
export function insideLabelColors(option, palette, text, background, theme = chartColors("light", undefined, undefined, {}), echarts = undefined) {
    const colors = Array.isArray(option && option.color) && option.color.length ? option.color : palette;
    if (!option || !Array.isArray(colors) || !colors.length) return option;
    const { textOn, lift } = fillTools(background, theme, echarts);
    let changed = false;
    // ECharts gives a series the palette colour of its name, in the order the names first appear, so
    // series of the same name (one per -Facet cell) share a colour; a series without a name gets its own
    const seriesColor = paletteByName(colors);
    const series = list(option.series).map((s, index) => {
        const paletteFill = seriesColor(s.name !== undefined && s.name !== null ? String(s.name) : `\u0000${index}`);
        // a label colour the app set for the whole series (-Options) stays
        if (s.label && s.label.color) return s;
        // labels inside the bars of a stack, on the fill of their series; with -NegativeColor each bar
        // has the fill of its sign, so each label gets its own colour
        const negative = s.itemStyle && typeof s.itemStyle.color === "function" && s.itemStyle.color.negative;
        if (s.type === "bar" && isInside(s.label) && negative && Array.isArray(s.data)) {
            changed = true;
            return {
                ...s,
                data: s.data.map((d) => {
                    const value = d && typeof d === "object" && !Array.isArray(d) ? d.value : d;
                    return withLabelColor(d, textOn(negative.valueOf(value) < 0 ? negative.color : paletteFill));
                })
            };
        }
        if (s.type === "bar" && isInside(s.label) && !(s.itemStyle && typeof s.itemStyle.color === "function")) {
            const fill = (s.itemStyle && typeof s.itemStyle.color === "string" && s.itemStyle.color) || paletteFill;
            const color = textOn(fill);
            if (!color) return s;
            changed = true;
            return { ...s, label: { ...s.label, color }, data: translucentLabels(s.data, fill, textOn) };
        }
        if ((s.type === "funnel" || s.type === "pie") && Array.isArray(s.data)) {
            if (!isInside(s.label)) return s;
            const pick = paletteByName(colors);
            changed = true;
            return {
                ...s,
                data: s.data.map((d) => {
                    const fill = itemColor(d) || pick(String(d && typeof d === "object" ? d.name : d));
                    // a label moved out of its stage (fitFunnelLabels) sits on the page: page text colour,
                    // its line in the muted colour unless the series or the item sets a line style
                    if (isInside(itemLabel(s, d))) return withLabelColor(d, textOn(fill));
                    const item = withLabelColor(d, text);
                    const lineStyle = { color: theme.muted, ...((s.labelLine && s.labelLine.lineStyle) || {}), ...(item.labelLine && item.labelLine.lineStyle) };
                    return item.labelLine && item.labelLine.show ? { ...item, labelLine: { ...item.labelLine, lineStyle } } : item;
                })
            };
        }
        const labelled = s.type === "heatmap" ? cellLabels(s, theme, background, echarts) : treeLabels(s, colors, textOn, lift);
        changed = changed || labelled !== s;
        return labelled;
    });
    return changed ? { ...option, series: Array.isArray(option.series) ? series : series[0] } : option;
}

// ECharts' padding around a title (ECharts 6.1), where the cell title sets none; the -Facet render test
// in tests/js/echarts.test.js fails if an ECharts update changes it
const TITLE_PADDING = 5;

const lineOf = (style, size) => (style && (style.lineHeight ?? style.fontSize)) || size;

// the text of the -Facet cells as it will be drawn: the cell titles' padding above the text and
// line height, and the line height of the value axes' labels, the largest of each
function drawnFacetText(titles, yAxes) {
    const padding = (t) => (Array.isArray(t.padding) ? t.padding[0] : t.padding) ?? TITLE_PADDING;
    const shown = yAxes.filter((a) => !(a.axisLabel && a.axisLabel.show === false));
    return {
        padding: Math.max(0, ...titles.map(padding)),
        title: Math.max(0, ...titles.map((t) => lineOf(t.textStyle, BASE_FONT))),
        label: Math.max(0, ...shown.map((a) => lineOf(a.axisLabel, BASE_FONT)))
    };
}

/*
 * The grids and cell titles of small multiples for a chart `height` px high, in percent of it
 * (ECharts has no calc()): the bands of title, toolbox and legend and each cell's title are in px,
 * the cells share the rest. A cell's title band holds the title's padding and line, the gap, and
 * the half of the top value label that ECharts draws above the plot, centred on its top line.
 * text: { padding, title, label, gap } in px as drawn; without it the defaults.
 */
export function layoutFacets(layout, height, text = {}) {
    const pct = (px) => (px / height) * 100;
    const rows = Math.ceil(layout.names.length / layout.columns);
    const headPct = pct((layout.title ? 50 : 8) + (layout.toolbox ? 28 : 0));
    const legendPct = layout.legend ? pct(30) : pct(6);
    const { padding = TITLE_PADDING, title: titleLine = BASE_FONT, label = BASE_FONT, gap = SIZES.facetTitleGap } = text;
    const labelPct = pct(padding + titleLine + gap + label / 2); // the small title above each cell
    const cellH = (100 - headPct - legendPct) / rows;
    const cellW = 100 / layout.columns;
    const grid = [];
    const title = [];
    layout.names.forEach((name, i) => {
        const col = i % layout.columns;
        const cellTop = headPct + Math.floor(i / layout.columns) * cellH;
        grid.push({ left: `${col * cellW + 1}%`, width: `${cellW - 3}%`, top: `${cellTop + labelPct}%`, height: `${Math.max(5, cellH - labelPct - pct(28))}%`, containLabel: true });
        title.push({ text: name, textStyle: { fontWeight: "normal" }, left: `${col * cellW + 1.5}%`, top: `${cellTop}%` });
    });
    return { grid, title };
}
