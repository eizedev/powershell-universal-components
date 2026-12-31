import { FONT_SIZES, SPACES } from "./look.js";
import { textWidth } from "./textWidth.js";

/*
 * The links of a graph whose nodes have places in px: a text longer than its line between the two nodes is
 * left out, it would cover them. The tooltip of the line and the wider chart still show it.
 */
export function fitLineTexts(series) {
    const nodes = new Map(series.data.map((node) => [node.name, node]));
    const fontSize = series.edgeLabel?.fontSize ?? FONT_SIZES.small;
    return series.links.map((link) => {
        const [from, to] = [nodes.get(link.source), nodes.get(link.target)];
        const text = link.label?.show && link.label.formatter;
        if (!from || !to || typeof text !== "string") return link;
        // the names of the nodes stand below them, one line each
        const free = Math.hypot(to.x - from.x, to.y - from.y) - (from.symbolSize + to.symbolSize) / 2 - 2 * (fontSize + SPACES.half);
        return textWidth(text, fontSize) <= free ? link : { ...link, label: { ...link.label, show: false } };
    });
}
