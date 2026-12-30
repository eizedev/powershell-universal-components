/*
 * A webpack loader that leaves the font OCR-A out of bwip-js. Its makers do not allow to pass it on for profit
 * (https://tsukurimashou.org/ocr.pdf), which the module's MIT licence would. No type of New-UDBarcode uses it:
 * they write in OCR-B, which is free. bwip-js falls back to the second font it loads, OCR-B, now the first.
 */
const CHANGES = [
    [/^FontLib\.loadFont\("OCR-A",.*\);\r?\n/m, ""],
    ["return fontid === undefined ? 1 : fontid;", "return fontid === undefined ? 0 : fontid;"]
];

module.exports = (source) => CHANGES.reduce((text, [from, to]) => {
    const changed = text.replace(from, to);
    if (changed === text) throw new Error(`bwip-js has changed: ${from} is not in it. Look at how it loads its fonts, and adapt freeFonts.cjs.`);
    return changed;
}, source);

/** The file of bwip-js that carries the fonts. */
module.exports.FILES = /[\\/]@bwip-js[\\/]browser[\\/]dist[\\/]bwip-js\.mjs$/;
