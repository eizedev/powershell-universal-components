import { wholeSize } from "./fonts.js";
import { FONT_SIZES, SPACES } from "./look.js";
import { widest } from "./textWidth.js";

/*
 * The room beside a tree that grows to the right: its first name stands left of it and the last ones right
 * of it. Each side takes what its names need, up to MAX_SHARE of the chart's width. The names in between
 * stand left of their nodes: where the levels are too close for them, all names get smaller, down to
 * FONT_SIZES.cell.
 */
const MAX_SHARE = 0.4;

// the nodes at the ends of the branches as they open first; last: the deepest level that shows
function endNodes(node, depth, last) {
    const children = node.children ?? [];
    return children.length === 0 || depth === last ? [node] : children.flatMap((child) => endNodes(child, depth + 1, last));
}

// the names between the first and the last ones, and the number of steps from level to level
function between(node, last, depth = 0) {
    const children = depth === last ? [] : node.children ?? [];
    const below = children.map((child) => between(child, last, depth + 1));
    return { nodes: [...(depth > 0 && children.length > 0 ? [node] : []), ...below.flatMap((b) => b.nodes)], steps: below.reduce((most, b) => Math.max(most, b.steps + 1), 0) };
}

// the largest text, up to `size`, with which the names between two levels do not reach the level before
function sizeFor(size, width, { sides, inner, steps, symbol }) {
    if (inner.length === 0) return size;
    const perPixel = sides + steps * widest(inner, 1);
    const fixed = 2 * (symbol + SPACES.wide) + steps * (symbol + SPACES.normal);
    return Math.max(FONT_SIZES.cell, Math.min(size, Math.floor(((width - fixed) / perPixel) * 2) / 2));
}

// what the names of a tree say, from its first one to the ends of its branches
function namesIn(series) {
    const root = series.data[0];
    // a negative depth opens every level
    const last = series.initialTreeDepth < 0 ? Infinity : series.initialTreeDepth + 1;
    // -LabelTemplate and -LabelColumn show another text than the name
    const format = series.label?.formatter;
    const shown = (node) => (typeof format === "function" ? format({ name: node.name, value: node.value, data: node }) : node.name);
    const { nodes, steps } = between(root, last);
    return { first: [shown(root)], ends: endNodes(root, 0, last).map(shown), inner: nodes.map(shown), steps };
}

/** The option with the sides of a tree and the size of its names; what -Options (`user`) or the app's theme sets for them stays. */
export function fitTree(option, { width }, user, theme) {
    const series = [option?.series].flat()[0];
    if (series?.type !== "tree" || series.orient !== "LR" || !series.data?.[0] || !(width > 0)) return option;
    const mine = [user?.series].flat()[0] ?? {};
    const { first, ends, inner, steps } = namesIn(series);
    const given = series.label?.fontSize ?? FONT_SIZES.small;
    const own = mine.label?.fontSize ?? theme?.tree?.label?.fontSize ?? wholeSize(user, theme);
    const fontSize = own ? given : sizeFor(given, width, { sides: widest(first, 1) + widest(ends, 1), inner, steps, symbol: series.symbolSize });
    const sideOf = (names) => Math.round(Math.min(width * MAX_SHARE, widest(names, fontSize) + series.symbolSize + SPACES.wide));
    return { ...option, series: [{ ...series, left: mine.left ?? sideOf(first), right: mine.right ?? sideOf(ends), label: { ...series.label, fontSize } }] };
}

/** Changes with the width where the names of a tree take another size or room, so it is drawn again (responsive.js layoutKeyOf). size: that of its text. */
export function treeKey(option, width, size, user, theme) {
    const [tree] = [option?.series].flat();
    if (tree?.type !== "tree") return "";
    const { left, right, label } = fitTree({ series: [{ ...tree, label: { fontSize: size, ...tree.label } }] }, { width }, user, theme).series[0];
    // a side at its largest share grows with every pixel: only a real change counts
    const step = (side) => (typeof side === "number" ? Math.round(side / SPACES.wider) : side);
    return [label.fontSize, step(left), step(right), width > 0].join();
}
