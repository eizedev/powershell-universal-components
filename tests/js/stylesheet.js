// What the token tests need of a module's stylesheet (eventcalendar-tokens.test.js, survey-tokens.test.js):
// its declarations and literals (build/standard/stylesheet-literals.js), its defaults, and the contrast of two colours.
import { declarations, literals } from "../../build/standard/stylesheet-literals.js";

export { declarations, literals };

/** "#rrggbb" or "rgba(r, g, b, a)" as [r, g, b, a] (0-255, alpha 0-1). */
export function rgba(value) {
    const hex = value.match(/^#([0-9a-f]{6})$/i);
    if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1);
    const fn = value.match(/^rgba?\(([^)]+)\)$/);
    if (!fn) throw new Error(`not a colour: ${value}`);
    const [r, g, b, a = "1"] = fn[1].split(",").map((x) => x.trim());
    return [Number(r), Number(g), Number(b), Number(a)];
}
/** A colour with alpha on an opaque one. */
export const over = (top, under) => top.slice(0, 3).map((c, i) => c * top[3] + under[i] * (1 - top[3])).concat(1);
const luminance = (c) => {
    const [r, g, b] = c.slice(0, 3).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** The contrast ratio of two opaque colours (WCAG 2). */
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

/** The default values a selector's block declares under a prefix, by the rest of their names. */
export function defaultsOf(text, selector, prefix) {
    const found = declarations(text).filter((d) => d.selector === selector && d.prop.startsWith(prefix));
    return Object.fromEntries(found.map((d) => [d.prop.slice(prefix.length), d.value]));
}
