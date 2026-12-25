// Reads a module's stylesheet for the token tests (eventcalendar-tokens.test.js, survey-tokens.test.js):
// its declarations, the literals outside the token defaults, and the contrast of two colours.

/** The declarations of a stylesheet with their rule's selector and line; at-rule conditions are not declarations. */
export function declarations(text) {
    const source = text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
    const stack = [];
    const out = [];
    let start = 0;
    const lineAt = (i) => source.slice(0, i).split("\n").length;
    for (let i = 0; i < source.length; i++) {
        const ch = source[i];
        if (ch === "{") {
            stack.push(source.slice(start, i).trim().replace(/\s+/g, " "));
            start = i + 1;
        } else if (ch === ";" || ch === "}") {
            const decl = source.slice(start, i);
            const colon = decl.indexOf(":");
            if (colon !== -1 && stack.length && !stack.at(-1).startsWith("@")) {
                out.push({ selector: stack.at(-1), prop: decl.slice(0, colon).trim(), value: decl.slice(colon + 1).trim(), line: lineAt(start + decl.search(/\S/)) });
            }
            if (ch === "}") stack.pop();
            start = i + 1;
        }
    }
    return out;
}

const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\((?!from var\(\))|\b(?:white|black|red|green|blue|gray|grey|silver|orange|yellow|purple|navy|teal)\b/i;
const LENGTH = /(?<![\w-])-?\d*\.?\d+(?:px|rem|em|%|vh|vw|vmin|vmax|ch|ex|pt|cm|mm|in|deg|ms|s)\b/g;
const SHAPES = new Set(["1px", "50%", "-50%", "100%"]);
const UNITLESS = new Set(["font-weight", "opacity", "line-height", "z-index"]);

/**
 * What in a stylesheet is a literal outside the default declarations: one line per finding. A colour made
 * from a token, lab(from var(...) ...), is none.
 * @param {string} prefix the default declarations, such as "--psu-default-calendar-"
 * @param {string} hidden the class of the visually hidden helper, whose sizes are no theme values
 */
export function literals(text, prefix, hidden) {
    const found = [];
    for (const d of declarations(text)) {
        if (d.prop.startsWith(prefix) || d.selector.includes(hidden)) continue;
        const value = d.value.replace(/var\([^()]*\)/g, "var()");
        const bad = [];
        if (COLOUR.test(value)) bad.push("colour");
        for (const m of value.match(LENGTH) || []) if (!SHAPES.has(m)) bad.push(m);
        if (UNITLESS.has(d.prop) && !/^(?:var\(\)|0|1|inherit|normal)$/.test(value)) bad.push(value);
        if (bad.length) found.push(`line ${d.line}: ${d.selector} { ${d.prop}: ${d.value} } (${bad.join(", ")})`);
    }
    return found;
}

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
