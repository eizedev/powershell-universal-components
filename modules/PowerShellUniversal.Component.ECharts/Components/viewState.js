/*
 * What the reader did to a chart and a theme change must not undo: the zoom, the series hidden in the
 * legend and the brushed range. ECharts' setTheme builds the chart from its option again and drops
 * them, and PSU mounts the component again on the first light/dark switch after a page loads (the
 * hand-over below covers every remount of a chart with the same id in the same task). Both read the
 * view before and set it again afterwards, with silent actions, so no -OnZoom, -OnSelect or
 * -OnLegendChange fires. A toolbox switch to line, bar or stack is not kept: the option is set anew.
 */
import { createHandOver } from "./handOver.js";

// the view of a living chart, or null when there is nothing to keep (also before its first option,
// when ECharts has no model yet)
export function readView(chart) {
    const model = chart && !chart.isDisposed() ? chart.getModel() : undefined;
    if (!model) {
        return null;
    }
    const option = chart.getOption() || {};
    const zoom = (option.dataZoom || []).map((z, dataZoomIndex) => ({ dataZoomIndex, start: z.start, end: z.end }));
    const legend = Object.assign({}, ...(option.legend || []).map((l) => l.selected || {}));
    const brushModel = model.getComponent("brush");
    // the range in data values and the grid it is drawn in; ECharts computes the pixels again
    const brush = ((brushModel && brushModel.areas) || []).map((a) => ({ brushType: a.brushType, coordRange: a.coordRange, panelId: a.panelId }));
    return zoom.length || Object.keys(legend).length || brush.length ? { zoom, legend, brush } : null;
}

export function applyView(chart, view) {
    if (!chart || !view) {
        return;
    }
    const silent = { silent: true };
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

// PSU's remount (handOver.js): PSU mounts the new chart before it sets the new data-theme, so both
// charts start in the old mode; the theme follows through setThemeKeepingView
const views = createHandOver();

export function handOverView(id, chart) {
    views.give(id, readView(chart));
}

export function takeHandedOverView(id) {
    return views.take(id);
}
