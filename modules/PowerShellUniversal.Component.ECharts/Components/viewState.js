/*
 * What the reader did to a chart and a theme change must not undo: the zoom, the series hidden in the
 * legend, the brushed range and the toolbox's switch to line, bar or stack (typeSwitch.js). ECharts' setTheme builds the chart from its option again and drops
 * them, and PSU mounts the component again on the first light/dark switch after a page loads (the
 * hand-over below covers every remount of a chart with the same id in the same task). Both read the
 * view before and set it again afterwards, with silent actions, so no -OnZoom, -OnSelect or
 * -OnLegendChange fires.
 * The option itself is set here too (setOptionForWidth): which parts are replaced and which merged,
 * and when the view is set again because other width rules apply.
 */
import { createHandOver } from "../../../shared/js/handOver.js";
import { rulesAt } from "./responsive.js";
import { withSeriesIds } from "./seriesIds.js";
import { applySwitch, readSwitch, switchStays, takeSwitch } from "./typeSwitch.js";

// the view of a living chart, or null when there is nothing to keep (also before its first option,
// when ECharts has no model yet)
export function readView(chart) {
    const model = chart && !chart.isDisposed() ? chart.getModel() : undefined;
    if (!model) {
        return null;
    }
    const option = chart.getOption() || {};
    // getOption leaves the toolbox's own dataZoom out as null, at its index: after an option without
    // a slider (-Data @()) the slider comes after it (#404). The index stays the one ECharts counts
    const zoom = (option.dataZoom || []).flatMap((z, dataZoomIndex) => (z ? [{ dataZoomIndex, start: z.start, end: z.end }] : []));
    const legend = Object.assign({}, ...(option.legend || []).map((l) => l.selected || {}));
    const brushModel = model.getComponent("brush");
    // the range in data values and the grid it is drawn in; ECharts computes the pixels again
    const brush = ((brushModel && brushModel.areas) || []).map((a) => ({ brushType: a.brushType, coordRange: a.coordRange, panelId: a.panelId }));
    const switched = readSwitch(chart);
    return zoom.length || Object.keys(legend).length || brush.length || switched ? { zoom, legend, brush, ...(switched && { switched }) } : null;
}

export function applyView(chart, view) {
    if (!chart || !view) {
        return;
    }
    const silent = { silent: true };
    // first: it draws the series again
    if (view.switched) {
        takeSwitch(chart, view.switched);
        applySwitch(chart);
    }
    if (view.zoom.length) {
        chart.dispatchAction({ type: "dataZoom", batch: view.zoom }, silent);
    }
    for (const [name, shown] of Object.entries(view.legend)) {
        chart.dispatchAction({ type: shown ? "legendSelect" : "legendUnSelect", name }, silent);
    }
    if (view.brush.length) {
        chart.dispatchAction({ type: "brush", areas: view.brush }, silent);
    }
}

export function setThemeKeepingView(chart, theme) {
    const view = readView(chart);
    chart.setTheme(theme);
    applyView(chart, view);
}

// components replaced (not merged) on every update, so a live update that changes the shape of the
// chart leaves no stale axes, coordinate systems or graphics ("No data", #405) behind; zoom and legend
// state are kept. A series that stays the same keeps its id (seriesIds.js) and is updated in place,
// without its draw-in animation (#385)
export const REPLACED = ["series", "xAxis", "yAxis", "grid", "dataset", "visualMap", "calendar", "radar", "parallel", "parallelAxis", "singleAxis", "matrix", "polar", "angleAxis", "radiusAxis", "markArea", "graphic"];

// the width rules (responsive.js) each chart was last drawn with: their maxWidths and the parts they change
const drawnRules = new WeakMap();

// the top-level keys the rules set
const partsOf = (rules) => rules.flatMap((r) => Object.keys(r.option));

// the built option (buildOption) each chart was last drawn from
const drawnFrom = new WeakMap();

// a tree drawn again from the same data, at another width, keeps the branches the viewer opened and closed
function keepBranches(chart, option, source) {
    const again = source !== undefined && drawnFrom.get(chart) === source;
    drawnFrom.set(chart, source);
    const [tree] = [option.series].flat();
    const drawn = again && tree?.type === "tree" ? chart.getModel()?.getSeriesByIndex(0)?.getData().tree : undefined;
    if (!drawn) return option;
    const kept = (node, shown) => (shown && node.children?.length ? { ...node, collapsed: !shown.isExpand, children: node.children.map((child, i) => kept(child, shown.children[i])) } : node);
    // ECharts puts a root of its own above the first node
    return { ...option, series: [{ ...tree, data: tree.data.map((node, i) => kept(node, drawn.root.children[i])) }] };
}

/*
 * Sets the option drawn for the chart's width, with the width rules `rules` (responsive.js) applied
 * already. While the same rules apply, the parts in REPLACED are replaced and the rest is merged. When
 * other rules apply (another width band, or new -NarrowWidth or -TinyWidth), the parts the rules change
 * are replaced too, those of the rules drawn before included (both rules turned off at the same width),
 * and the legend selection and brush are set again: the rules set keys in merged parts (toolbox buttons,
 * legend and title sizes) that the option without them leaves out, and merged they would stay (#395).
 * dataZoom stays merged, so zoom and slider are kept.
 * `source`, the built option, tells a new width from new data (keepBranches).
 * The reader's switch to line, bar or stack is set again on top (typeSwitch.js); the option alone is then not
 * drawn first (lazyUpdate), so a live chart does not draw its lines in anew with every update.
 * `restyled` (another style of -Type events) draws anew: the other style's axes and zoom go entirely.
 */
export function setOptionForWidth(chart, option, { width, rules = [], restyled = false, source }) {
    const applied = rulesAt(rules, width).map((r) => r.maxWidth).join();
    const before = drawnRules.get(chart);
    const anew = before !== undefined && before.applied !== applied;
    drawnRules.set(chart, { applied, parts: partsOf(rules) });
    const view = anew && !restyled ? readView(chart) : null;
    const replaced = anew ? [...new Set([...REPLACED, ...before.parts, ...partsOf(rules)])] : REPLACED;
    const switched = switchStays(chart, option);
    chart.setOption(withSeriesIds(keepBranches(chart, option, source)), restyled ? { notMerge: true } : { replaceMerge: replaced, lazyUpdate: switched });
    if (switched) applySwitch(chart);
    applyView(chart, view && { ...view, switched: undefined });
}

// PSU's remount (handOver.js): PSU mounts the new chart before it sets the new data-theme, so both
// charts start in the old mode; the theme follows through setThemeKeepingView
const views = createHandOver();

export function handOverView(id, chart) {
    views.give(id, readView(chart));
}

export function takeHandedOverView(id) {
    return views.take(id);
}
