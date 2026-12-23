import { CARTESIAN, endNameOf, endNameRoom, isPlainObject, mergeOptions, normalize } from "./optionParts.js";
import { legendRows, needsFit } from "./layout.js";

// charts on one grid with x and y axes: on a phone their axes get smaller text and less margin
const GRID_CHARTS = new Set([...CARTESIAN, "histogram", "waterfall", "boxplot", "strip", "pareto"]);

// the types whose value labels go on a tiny chart: one per bar or point, too many for that width
const TINY_UNLABELLED = new Set([...CARTESIAN, "histogram", "pareto"]);

// the rules that adapt a chart to its own width, applied on every resize (EChart.jsx)

// ---- responsive rules ----------------------------------------------------------------------------

/*
 * Rules for the chart's own width, applied again on every resize (window size, browser zoom, a card
 * that gets narrower; see optionForWidth). At or below the narrow width the chart keeps what it needs
 * to be read and drops what it cannot fit: outside labels of pie/donut become percentages inside the
 * slices (names stay in the legend and tooltip), text, toolbox and margins shrink. At or below
 * the tiny width value labels and the toolbox go too. What the app set in -Options wins over both.
 *
 * NARROW and TINY are the defaults of -NarrowWidth and -TinyWidth (px); 0 turns a rule off, but a
 * tiny chart keeps the narrow rules (breakpoints).
 */
export const NARROW = 520;

export const TINY = 360;

// the chart's breakpoints in px: -NarrowWidth and -TinyWidth, or the defaults; 0 = rule off. A tiny
// chart is always narrow too: the narrow rules reach at least as far as the tiny ones
export function breakpoints(props = {}) {
    const width = (value, fallback) => (Number.isFinite(Number(value)) && value !== null && value !== "" ? Math.max(0, Number(value)) : fallback);
    const tiny = width(props.tinyWidth, TINY);
    return { narrow: Math.max(width(props.narrowWidth, NARROW), tiny), tiny };
}

// the rules a width falls under: "tiny" (with the narrow rules), "narrow" or "wide"
export function widthBand(width, props) {
    const { narrow, tiny } = breakpoints(props);
    return width > 0 && width <= tiny ? "tiny" : width > 0 && width <= narrow ? "narrow" : "wide";
}

/*
 * The layout key of a chart of this size (EChart.jsx): the option is drawn again only when it changes.
 * The width band of the current props; for charts without a grid, whose plot is placed by size
 * (fitPlot), also the size and the number of legend lines, rounded so small changes do not count.
 * An upright chart with an -XTitle at the end of its x axis also keys on the width, so the name's
 * room follows a resize (capEndName). That costs one redraw per 32 px step for these charts, also
 * when the cap does not bind: the share comes from a CSS token this function cannot read.
 */
export function layoutKeyOf(width, height, option, props = {}) {
    const band = widthBand(width, props);
    const step = Math.round(width / 32);
    if (option && (needsFit(option) || option.eventLanes)) return `${band}|${step}|${Math.round(height / 16)}|${legendRows(option, width)}`;
    // an upright x axis with a name at its end: its room is a share of the width (layout.js capEndName)
    return !props.horizontal && endNameOf(option) ? `${band}|${step}` : band;
}

/*
 * A rule without what the app set in -Options (`user`), so the author's keys win at every width: the
 * option the rules apply to has -Options merged in already (buildOption). Shaped like mergeOptions: an
 * object given for a list of objects (series) applies to every element, lists go element by element
 * (a list the app gave for one part, such as two y axes, takes the rule per element, and elements of
 * the option beyond that list the whole rule; `base` is the option the rule applies to); anything
 * else the app set (a value, a list of values such as a radius) replaces the rule's whole key.
 */
const nested = (v) => isPlainObject(v) || (Array.isArray(v) && v.some(isPlainObject));

export function withoutUserKeys(rule, user, base) {
    if (user === undefined || user === null) return rule;
    const at = (i) => (Array.isArray(base) ? base[i] : undefined);
    if (Array.isArray(rule)) {
        return rule.map((r, i) => (Array.isArray(user) ? (i < user.length ? withoutUserKeys(r, user[i], at(i)) : r) : withoutUserKeys(r, user, at(i))));
    }
    // an object rule for a list the app gave in part: per element of the app's list, and whole for
    // the elements of the option beyond it (base: the option the rule applies to)
    if (Array.isArray(user)) {
        const length = Array.isArray(base) ? Math.max(base.length, user.length) : user.length;
        return Array.from({ length }, (_, i) => (i < user.length ? withoutUserKeys(rule, user[i], at(i)) : rule));
    }
    if (!isPlainObject(rule) || !isPlainObject(user)) return {};
    const out = {};
    for (const [k, v] of Object.entries(rule)) {
        if (!Object.prototype.hasOwnProperty.call(user, k)) out[k] = v;
        else if (nested(v) && nested(user[k])) out[k] = withoutUserKeys(v, user[k], isPlainObject(base) ? base[k] : undefined);
    }
    return out;
}

// the narrow rule of pie and donut: percentages inside the slices from 6 %, a legend at the bottom
// unless the app chose one with -Legend
function narrowPie(type, props, pct, legend) {
    return {
        series: [{
            radius: type === "donut" ? ["38%", "78%"] : [0, "78%"],
            label: { show: true, position: "inside", formatter: (p) => (p.percent >= 6 ? pct.format(p.percent / 100) : ""), fontSize: 11 },
            labelLine: { show: false }
        }],
        legend: props.legend ? legend : { ...(legend || {}), show: true, type: "scroll", bottom: 0 }
    };
}

// the narrow rule of grid charts: smaller margins, but an upright x axis keeps the room for its name
// at its end (-XTitle, withEndName), so the name is not cut off (#397)
function narrowGrid(option, props) {
    return { left: 4, right: Math.max(8, endNameRoom(!props.horizontal && endNameOf(option))) };
}

// a tiny chart shows no toolbox: its plot starts where it would without one (optionParts.js plotTop)
function bareTops(option) {
    if (!option.toolbox) return {};
    const topOf = (part) => (typeof part?.top === "number" && part.bareTop !== undefined ? { top: part.bareTop } : {});
    const parts = ["grid", "matrix", "calendar", "singleAxis", "series"].filter((key) => [option[key]].flat().some((part) => topOf(part).top !== undefined));
    return Object.fromEntries(parts.map((key) => [key, Array.isArray(option[key]) ? option[key].map(topOf) : topOf(option[key])]));
}

// the rules for the chart's breakpoints, without the keys the app set in -Options
function rulesFor(props, narrow, tiny, option) {
    const at = breakpoints(props);
    return [{ maxWidth: at.narrow, option: narrow }, { maxWidth: at.tiny, option: tiny }]
        .filter((r) => r.maxWidth > 0)
        .map((r) => ({ ...r, option: normalize(withoutUserKeys(r.option, props.options, option)) }));
}

export function responsive(option, props, ctx = {}) {
    const type = String(props.chartType || "line").toLowerCase();
    const series = Array.isArray(option.series) ? option.series : [];
    const pct = new Intl.NumberFormat(ctx.locale || "en-US", { style: "percent", maximumFractionDigits: 0 });
    const narrow = {
        toolbox: option.toolbox ? { itemSize: 13, itemGap: 6, feature: { magicType: { show: false }, dataZoom: { show: false }, brush: { show: false } } } : undefined,
        legend: option.legend && option.legend.show ? { itemGap: 6, itemWidth: 14, textStyle: { fontSize: 11 } } : undefined,
        title: option.title ? { textStyle: { fontSize: 14 }, subtextStyle: { fontSize: 11 } } : undefined
    };
    if (type === "pie" || type === "donut") {
        Object.assign(narrow, narrowPie(type, props, pct, narrow.legend));
    } else if (GRID_CHARTS.has(type)) {
        narrow.grid = narrowGrid(option, props);
        narrow.xAxis = { axisLabel: { fontSize: 10 } };
        narrow.yAxis = { axisLabel: { fontSize: 10 }, nameTextStyle: { fontSize: 10 } };
        // value labels go only when the chart is tiny (see below); the tooltip still shows them
        if (props.dataLabels && type !== "waterfall") {
            narrow.series = series.map(() => ({ label: { fontSize: 10 } }));
        }
    } else if (type === "heatmap") {
        narrow.xAxis = { axisLabel: { rotate: 45, fontSize: 9 } };
        narrow.yAxis = { axisLabel: { fontSize: 9 } };
        // values in the cells only as small text; they overlap on a phone otherwise
        narrow.series = [{ label: { fontSize: 8 } }];
    } else if (type === "tree" || type === "graph") {
        narrow.series = [{ label: { fontSize: 9 }, left: type === "tree" ? 60 : undefined, right: type === "tree" ? 90 : undefined }];
    } else if (type === "chord") {
        narrow.series = [{ radius: ["52%", "60%"], label: { fontSize: 9 } }];
    } else if (type === "parallel") {
        narrow.parallel = { left: 20, right: 30 };
        narrow.parallelAxis = { nameTextStyle: { fontSize: 9 }, axisLabel: { fontSize: 9 } };
    } else if (type === "matrix") {
        narrow.matrix = { x: { label: { fontSize: 9 } }, y: { label: { fontSize: 9 }, levelSize: 70 } };
    } else if (type === "treemap") {
        narrow.series = [{ upperLabel: { show: false }, label: { fontSize: 10 } }];
    } else if (type === "sunburst") {
        narrow.series = [{ label: { fontSize: 9, minAngle: 12 } }];
    } else if (type === "radar") {
        narrow.radar = { radius: "55%", axisName: { fontSize: 9 } };
    } else if (type === "sankey") {
        narrow.series = [{ label: { fontSize: 9 }, nodeGap: 6, left: 4, right: 60 }];
    } else if (type === "gauge") {
        narrow.series = [{ detail: { fontSize: 18 }, axisLabel: { fontSize: 9, distance: 18 } }];
    }
    const tiny = {
        legend: option.legend && option.legend.show ? { textStyle: { fontSize: 10 }, itemWidth: 10, itemHeight: 8 } : undefined,
        toolbox: option.toolbox ? { show: false } : undefined,
        series: props.dataLabels && TINY_UNLABELLED.has(type) ? series.map(() => ({ label: { show: false } })) : undefined,
        ...bareTops(option)
    };
    return rulesFor(props, narrow, tiny, option);
}

/*
 * The option for a chart of the given width: the base option with every rule whose maxWidth the
 * width is below merged over it. (ECharts' own media queries do not combine with replaceMerge,
 * which live updates need, so the component applies the rules itself on resize.)
 */
export function optionForWidth(option, rules, width) {
    return rulesAt(rules, width).reduce((o, r) => mergeOptions(o, r.option), option);
}

// the rules whose maxWidth the width is below
export function rulesAt(rules, width) {
    return rules.filter((r) => width > 0 && width <= r.maxWidth);
}
