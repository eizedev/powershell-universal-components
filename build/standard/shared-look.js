// The values of the shared look (shared/css/base-values.css), and whether a module's default is one of them.
// A name says what a value is for: a font size, a corner, a distance, the opacity of a ground, the height of a control. Colours are
// found by their notation. For the module standard's check (check.js).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { COLOUR, declarations } from "./stylesheet-literals.js";

const KINDS = Object.freeze({
    "font size": /(font|text|title|small)-?sizes?(-|$)/,
    corner: /(^|-)radi(us|i)(-|$)/,
    control: /(^|-)(control|button|touch)-?(height|size|target)(-|$)/,
    "ground opacity": /(^|-)ground-opacity(-|$)/,
    distance: /(^|-)(space|gap|padding|margin|distance)s?(-|$)/,
});
/** Shadows are no part of the shared scales yet. */
const LATER = /shadow/;
/** Colours written as hex, rgb() or hsl(); any other notation, such as a name, is never a shared one. */
const COLOURS = /#[\da-f]{3,8}\b|\b(?:rgba?|hsla?)\((?!from)[^)]*\)/gi;
const SIZE = /(?<![\w.#-])-?(\d*\.?\d+)(px|rem|em|pt)?(?![\w.%])/g;

const kebab = (name) => name.replace(/([a-z\d])([A-Z])/g, "$1-$2").replaceAll(/[_.]/g, "-").toLowerCase();
/** "#FFF" as "#ffffff" and "rgba(0,0,0,.5)" as "rgba(0, 0, 0, 0.5)", so one colour has one spelling. */
const spelled = (colour) => {
    const text = colour.toLowerCase().replace(/^#([\da-f])([\da-f])([\da-f])$/, "#$1$1$2$2$3$3");
    return text.startsWith("#") ? text : text.replace(/\s+/g, "").replace(/([(,])\./g, "$10.").replaceAll(",", ", ");
};
const coloursIn = (value) => {
    const found = (value.match(COLOURS) ?? []).map(spelled);
    const other = COLOUR.exec(value.replace(COLOURS, ""));
    return other ? [...found, other[0].toLowerCase()] : found;
};
const kindOf = (name) => Object.keys(KINDS).find((kind) => KINDS[kind].test(kebab(name)));
const pixels = (value) => [...value.matchAll(SIZE)].filter(([, , unit]) => !unit || unit === "px").map(([, n]) => Number(n));

/** The shared values of a repository: the colours, and the sizes of each kind in px. */
export function sharedLook(dir) {
    const look = { colours: new Set(), ...Object.fromEntries(Object.keys(KINDS).map((kind) => [kind, new Set()])) };
    for (const { prop, value } of declarations(readFileSync(join(dir, "shared", "css", "base-values.css"), "utf8"))) {
        const name = prop.replace("--psu-default-", "");
        coloursIn(value).forEach((colour) => look.colours.add(colour));
        if (kindOf(name)) pixels(value).forEach((n) => look[kindOf(name)].add(n));
    }
    return look;
}

/** What in a default is not in the shared look: "7px", "#d32f2f". 0, 1px and a share are shapes. */
export function offStandard(look, name, value) {
    if (LATER.test(name)) return [];
    const text = String(value);
    const colours = coloursIn(text).filter((colour) => !look.colours.has(colour));
    const kind = kindOf(name);
    if (!kind || coloursIn(text).length > 0) return colours;
    return [...text.replace(/var\([^()]*\)/g, "").matchAll(SIZE)].filter(([, n, unit]) => {
        const size = Number(n);
        // 1em is the text around it; any other share of a font size is a size of its own
        return unit && unit !== "px" ? size !== 1 : !(size === 0 || size === 1 || look[kind].has(size));
    }).map(([found]) => found);
}
