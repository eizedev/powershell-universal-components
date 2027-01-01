/*
 * The reader's switch to line, bar or stack in the toolbox (ECharts' toolbox/feature/MagicType.js). ECharts
 * forgets it with every new option and theme. Here it is kept per chart and set again the way the toolbox sets it,
 * as a change on top of the built option: Restore still brings the chart the app built.
 */

// per chart: { type: "line" | "bar", stack: the stack the switch sets, titles, applied, built: what kindOf says of the option }
const switches = new WeakMap();

// the stack ECharts' switch sets, by which it finds on the next click that the series are stacked
const STACKED = "__ec_magicType_stack__";

// the series the switch changes: lines and bars, without the helpers the toolbox leaves out (cartesian.js)
function switchable(series, feature) {
    const own = feature?.seriesIndex?.line;
    return series.map((s, index) => ({ s, index })).filter(({ s, index }) => (s?.type === "line" || s?.type === "bar") && (!own || own.includes(index)));
}

const featureOf = (option) => [option.toolbox].flat()[0]?.feature?.magicType;

// what the app built: when it draws another type itself, the reader's switch is over
const kindOf = (option) => [...new Set(switchable([option.series ?? []].flat(), featureOf(option)).map(({ s }) => `${s.type} ${Boolean(s.stack)}`))].sort().join();

// the types and stacks as drawn, for a tooltip that reads them (tooltipMode.js); null without a switch
export function switchedSeries(chart) {
    return switches.get(chart)?.applied ? (chart.getOption().series || []).map((s) => ({ type: s.type, stack: s.stack || undefined })) : null;
}

// the toolbox switched or restored the chart: `event` is ECharts' magictypechanged or restore. Returns switchedSeries
export function keepSwitch(chart, { currentType, newTitle }) {
    const before = switches.get(chart);
    const stacks = { stack: STACKED, tiled: "" };
    const now = currentType in stacks ? { stack: stacks[currentType], titles: newTitle } : { type: currentType };
    switches.set(chart, currentType ? { ...before, ...now, applied: true } : { built: before?.built });
    return switchedSeries(chart);
}

// the switch to hand over to the chart that replaces this one (viewState.js)
export function readSwitch(chart) {
    const kept = switches.get(chart);
    return kept?.applied ? kept : undefined;
}

export function takeSwitch(chart, kept) {
    const built = switches.get(chart)?.built;
    if (!built || built === kept.built) switches.set(chart, kept);
}

// whether the option about to be drawn gets the switch again. A chart without rows keeps it for the next ones
export function switchStays(chart, option) {
    const kept = switches.get(chart);
    const built = kindOf(option);
    if (!built) return false;
    const stays = Boolean(kept?.applied) && (kept.built === undefined || kept.built === built);
    switches.set(chart, stays ? { ...kept, built } : { built });
    return stays;
}

// category axes get room at both ends for bars and none for lines, as the toolbox does
function axisRoom(model, type) {
    const room = (mainType) => model.queryComponents({ mainType }).map((axis) => (axis.option.type === "category" ? { boundaryGap: type === "bar" } : {}));
    return type ? { xAxis: room("xAxis"), yAxis: room("yAxis") } : {};
}

// sets the kept switch on the drawn chart, silently
export function applySwitch(chart) {
    const { type, stack, titles } = readSwitch(chart) || {};
    const model = chart.getModel();
    const feature = model?.getComponent("toolbox")?.get(["feature", "magicType"]);
    if (!feature || (type === undefined && stack === undefined)) return;
    const stacked = stack !== undefined;
    const drawn = [];
    model.eachSeries((s) => { drawn[s.componentIndex] = s.option; });
    const series = switchable(drawn, feature).map(({ s }) => ({ ...s, ...(type && { type }), ...(stacked && { stack }) }));
    const iconStatus = { ...(type && { line: "normal", bar: "normal", [type]: "emphasis" }), ...(stacked && { stack: stack ? "emphasis" : "normal" }) };
    chart.dispatchAction({
        type: "changeMagicType",
        currentType: type || (stack ? "stack" : "tiled"),
        newOption: { ...axisRoom(model, type), series, toolbox: { feature: { magicType: { iconStatus } } } },
        newTitle: titles,
        featureName: "magicType"
    }, { silent: true });
}
