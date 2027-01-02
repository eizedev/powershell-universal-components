// Reads a module's stylesheet: its declarations, and the literals outside the token defaults. For the
// module standard (check.js) and the token tests (tests/js/*-tokens.test.js).

/** The declarations of a stylesheet with their rule's selector, the rules around it and the line; at-rule conditions are not declarations. */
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
                out.push({ selector: stack.at(-1), around: stack.slice(0, -1), prop: decl.slice(0, colon).trim(), value: decl.slice(colon + 1).trim(), line: lineAt(start + decl.search(/\S/)) });
            }
            if (ch === "}") stack.pop();
            start = i + 1;
        }
    }
    return out;
}

export const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\((?!from var\(\))|\b(?:white|black|red|green|blue|gray|grey|silver|orange|yellow|purple|navy|teal)\b/i;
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
        // a fallback stays to be read: var(--x, 12px) is a fixed value too, 0 is none
        const value = d.value.replace(/var\(--[\w-]+\s*(,[^()]*)?\)/g, (_, fallback = "") => `var()${/^,\s*(?:0(?:px)?)?$/.test(fallback) ? "" : fallback}`);
        const bad = [];
        if (COLOUR.test(value)) bad.push("colour");
        for (const m of value.match(LENGTH) || []) if (!SHAPES.has(m)) bad.push(m);
        if (UNITLESS.has(d.prop) && !/^(?:var\(\)(?:, ?(?:0|1|inherit|normal))?|0|1|inherit|normal)$/.test(value)) bad.push(value);
        if (bad.length) found.push(`line ${d.line}: ${d.selector} { ${d.prop}: ${d.value} } (${bad.join(", ")})`);
    }
    return found;
}
