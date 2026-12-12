/*
 * Ids that let an update keep its series. EChart.jsx sets every option with `replaceMerge` on
 * `series`, and ECharts matches series there only by id (util/model.js mappingToExists): a series
 * without one is created anew and plays its draw-in animation again, so a chart updated every second
 * was never drawn completely (#385). With these ids the series of the last draw is updated in place
 * and moves to its new data with ECharts' update animation.
 *
 * An id is only kept where the series stays the same:
 * - its place in the series array: a series ECharts keeps stays at its old index, and the new ones
 *   fill the free places in order, so with the place in the id ECharts' series index stays the index
 *   in the built array (the toolbox, visualMap and the tooltip refer to series by that index);
 * - its type and name, so a -GroupBy group that comes or goes draws the later ones anew instead of
 *   moving one group's line to another's data;
 * - the keys it is built with: a kept series is merged, not replaced, so a key the new option lacks
 *   (a stack, an area, a label a width rule set) would stay from the last draw. A series whose keys
 *   changed gets a new id and is built anew.
 * The module's helper series (trend, pareto, mark area) keep their id as its start: a fixed id that does
 * not name its place would keep the series at its old index and leave a hole, so helpers are found by
 * the start of their id (optionParts.js isHelperSeries). An id an app sets with -Options stays as it is,
 * for its own handlers: -Options sets series by their place, so that id keeps its place too.
 */
import { isHelperSeries } from "./optionParts.js";


// the keys of an option part, nested objects included; arrays and values are leaves, as ECharts
// replaces them on a merge
function shapeOf(value) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
        return "";
    }
    return Object.keys(value)
        .filter((k) => value[k] !== undefined)
        .sort()
        .map((k) => `${k}{${shapeOf(value[k])}}`)
        .join(",");
}

// a short hash of the shape (FNV-1a), so ids stay readable in getOption()
function hashOf(text) {
    let h = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
        h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
    }
    return (h >>> 0).toString(36);
}

export function withSeriesIds(option) {
    if (!option || !Array.isArray(option.series)) {
        return option;
    }
    const series = option.series.map((s, i) => {
        if (!s || typeof s !== "object") {
            return s;
        }
        // the toolbox's stack switch sets a stack on the kept series: an update brings the built one back
        const own = s.type === "line" || s.type === "bar" ? { stack: s.stack ?? "" } : {};
        const appId = s.id !== undefined && s.id !== null && !isHelperSeries(s);
        return { ...s, ...own, id: appId ? s.id : `${s.id ?? `series-${s.type}-${s.name ?? ""}`}-${i}-${hashOf(shapeOf(s))}` };
    });
    return { ...option, series };
}
