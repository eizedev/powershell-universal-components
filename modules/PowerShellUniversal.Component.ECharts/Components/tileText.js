import { FONT_SIZES, SPACES } from "./look.js";
import { inFont, textWidth } from "./textWidth.js";

/*
 * The texts in the tiles of a treemap. ECharts cuts a line that is too long, and a cut amount reads as
 * another one: "€1…" for €19,312. So a line with a number stands there whole or not at all, and a name or another text is shortened
 * only while a few letters of it are left. The tooltip always has both.
 */

// ECharts keeps 5 px between a tile's edge and its text, and rounds the tile
const PADDING = SPACES.tight;
const SHORTEST = "Abc...";

/** The lines of a tile that can be read in this width. The tile's name and lines without a digit can be cut. */
export function tileText(text, name, width, fontSize) {
    const fits = (line) => textWidth(line, fontSize) <= width - 2 * PADDING;
    return text.split("\n").filter((line) => fits(line) || ((line === name || !/\p{Nd}/u.test(line)) && fits(SHORTEST))).join("\n");
}

/** The option whose treemap writes what fits its tiles: ECharts asks for each text when the tile has its size, also after a zoom. */
export function fitTiles(option, chart, family) {
    const fitted = (s) => {
        const format = s.label?.formatter;
        if (s.type !== "treemap" || typeof format !== "function") return s;
        const formatter = (p) => {
            const tile = chart.getModel()?.getSeriesByIndex(p.seriesIndex)?.getData().getItemLayout(p.dataIndex);
            return tile?.width > 0 ? inFont(family, () => tileText(String(format(p)), p.name, tile.width - 2 * (tile.borderWidth || 0), s.label.fontSize ?? FONT_SIZES.dense)) : format(p);
        };
        return { ...s, label: { ...s.label, formatter } };
    };
    return Array.isArray(option.series) ? { ...option, series: option.series.map(fitted) } : option;
}
