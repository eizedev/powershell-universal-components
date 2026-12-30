// How far apart two colours are for readers with and without a colour vision deficiency, and the next colour for the
// shared row of types (shared/css/base-values.css). It keeps the row as it is and looks for the hue that is
// farthest from every colour in it, in both themes: node build/type-colours.js
import { readFileSync } from "node:fs";
import { declarations } from "./standard/stylesheet-literals.js";

// readers with normal sight, then without red, green or blue cones (the matrices of Machado, Oliveira and
// Fernandes 2009, full deficiency, on linear RGB)
export const SIGHT = {
    normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
    deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
    tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]]
};
/** The distance two colours need: the one for normal sight, and the one with a deficiency. */
export const needed = (sight) => (sight === "normal" ? 14.5 : 8);

const times = (matrix, v) => matrix.map((row) => row.reduce((sum, x, i) => sum + x * v[i], 0));
const linear = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
const encoded = (c) => Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055));
const oklab = (rgb) => times([[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]],
    times([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]], rgb).map(Math.cbrt));
const fromOklab = (lab) => times([[4.0767416621, -3.3077115913, 0.2309699292], [-1.2684380046, 2.6097574011, -0.3413193965], [-0.0041960863, -0.7034186147, 1.707614701]],
    times([[1, 0.3963377774, 0.2158037573], [1, -0.1055613458, -0.0638541728], [1, -0.0894841775, -1.291485548]], lab).map((x) => x ** 3));
const seen = (color, sight) => oklab(times(SIGHT[sight], color.slice(0, 3).map(linear)).map((x) => Math.min(1, Math.max(0, x))));

/** The distance of two colours ([r, g, b], 0 to 255) in OKLab times 100, as a reader with that sight sees them. */
export const distance = (a, b, sight) => {
    const other = seen(b, sight);
    return 100 * Math.hypot(...seen(a, sight).map((x, i) => x - other[i]));
};

const luminance = (color) => times([[0.2126, 0.7152, 0.0722]], color.slice(0, 3).map(linear))[0];
/** The contrast of two colours, as WCAG counts it. */
export const contrast = (a, b) => {
    const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
};

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => from + i * step);
const THEMES = [
    { name: "light", ground: "#ffffff", contrast: 3.05, lightness: range(0.44, 0.68, 0.02), chroma: range(0.05, 0.19, 0.02) },
    { name: "dark", ground: "#1f1f1f", contrast: 4.5, lightness: range(0.6, 0.86, 0.02), chroma: range(0.05, 0.15, 0.02) }
];

/** The best colour of a hue beside a row: how much of the needed distance it keeps to the nearest one, and the colour. */
function best(theme, row, hue) {
    const angle = (hue * Math.PI) / 180;
    return theme.lightness.flatMap((l) => theme.chroma.map((c) => fromOklab([l, c * Math.cos(angle), c * Math.sin(angle)])))
        .filter((color) => color.every((x) => x >= 0 && x <= 1))
        .map((color) => color.map(encoded))
        .filter((color) => contrast(color, rgb(theme.ground)) >= theme.contrast)
        .map((color) => ({ color, kept: Math.min(...row.flatMap((other) => Object.keys(SIGHT).map((sight) => distance(color, other, sight) / needed(sight)))) }))
        .reduce((a, b) => (b.kept > a.kept ? b : a), { kept: -1 });
}

/** The next colour of the two rows, light and dark, in the same hue. */
export function nextColour(rows) {
    return range(0, 354, 6)
        .map((hue) => THEMES.map((theme, i) => best(theme, rows[i].map(rgb), hue)))
        .reduce((a, b) => (Math.min(...b.map((x) => x.kept)) > Math.min(...a.map((x) => x.kept)) ? b : a))
        .map(({ color, kept }) => ({ hex: `#${color.map((x) => x.toString(16).padStart(2, "0")).join("")}`, kept }));
}

if (process.argv[1] === import.meta.filename) {
    const types = declarations(readFileSync(new URL("../shared/css/base-values.css", import.meta.url), "utf8")).filter(({ prop }) => prop.startsWith("--psu-default-type-"));
    const next = nextColour([false, true].map((dark) => types.filter(({ selector }) => selector.includes("dark") === dark).map(({ value }) => value)));
    next.forEach(({ hex, kept }, i) => console.log(`${THEMES[i].name}: ${hex}, ${Math.round(100 * kept)} % of the needed distance to the nearest colour of the row`));
}
