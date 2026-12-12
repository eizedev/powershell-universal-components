/*
 * Ids that let an update keep its series. viewState.js setOptionForWidth sets every option with
 * `replaceMerge` on `series`, and ECharts matches series there only by id (util/model.js
 * mappingToExists): a series without one is created anew and plays its draw-in animation again, so
 * a chart updated every second was never drawn completely (#385). With these ids the series of the
 * last draw is updated in place and moves to its new data with ECharts' update animation.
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
 * A series with an id of its own (the trend, pareto and mark area helpers, an id from -Options) keeps
 * it as the start of its id: a kept id that does not name its place would keep the series at its old
 * index and leave a hole. So helper ids are found by their start (optionParts.js isHelperSeries).
 */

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
    // an -Options entry past the built series has no type: a fresh chart draws nothing for it, and with
    // an id it would take the place of a series that went
    const series = option.series.filter((s) => s && typeof s === "object" && s.type !== undefined).map((s, i) => {
        // the toolbox's stack switch sets a stack on the kept series: an update brings the built one back
        const own = s.type === "line" || s.type === "bar" ? { stack: s.stack ?? "" } : {};
        // label.show too: ECharts derives the hover label from it only when it builds a series
        const shape = `${shapeOf(s)}|${s.label ? s.label.show : ""}`;
        return { ...s, ...own, id: `${s.id ?? `series-${s.type}-${s.name ?? ""}`}-${i}-${hashOf(shape)}` };
    });
    return { ...option, series };
}
