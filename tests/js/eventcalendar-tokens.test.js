// The event calendar's stylesheet takes every visual value from a token (AGENTS.md, theme tokens;
// decision 0012): colours, font sizes and weights, radii, spacing and sizes. Literals are allowed only
// in the --psu-default-calendar-* declarations, the defaults of each mode. Shapes are no theme values:
// 0, a hairline (1px), 50 % and 100 %, the visually hidden helper (.udec-sr). The container query's
// 760px is in an at-rule's condition, which cannot read a custom property. Like pivotkit's
// test/tokens.test.js. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const CSS = readFileSync(new URL("../../modules/PowerShellUniversal.Component.EventCalendar/Components/eventcalendar.css", import.meta.url), "utf8");
const PAGE = readFileSync(new URL("../../docs/eventcalendar/themes.md", import.meta.url), "utf8");

/** The declarations of a stylesheet with their rule's selector and line; at-rule conditions are not declarations. */
function declarations(text) {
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

const COLOUR = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\(|\b(?:white|black|red|green|blue|gray|grey|silver|orange|yellow|purple|navy|teal)\b/i;
const LENGTH = /(?<![\w-])-?\d*\.?\d+(?:px|rem|em|%|vh|vw|vmin|vmax|ch|ex|pt|cm|mm|in|deg|ms|s)\b/g;
const SHAPES = new Set(["1px", "50%", "-50%", "100%"]);
const UNITLESS = new Set(["font-weight", "opacity", "line-height", "z-index"]);

/** What in the stylesheet is a literal outside the default declarations: one line per finding. */
function literals(text) {
    const found = [];
    for (const d of declarations(text)) {
        if (d.prop.startsWith("--psu-default-calendar-") || d.selector.includes(".udec-sr")) continue;
        const value = d.value.replace(/var\([^()]*\)/g, "var()");
        const bad = [];
        if (COLOUR.test(value)) bad.push("colour");
        for (const m of value.match(LENGTH) || []) if (!SHAPES.has(m)) bad.push(m);
        if (UNITLESS.has(d.prop) && !/^(?:var\(\)|0|1|inherit|normal)$/.test(value)) bad.push(value);
        if (bad.length) found.push(`line ${d.line}: ${d.selector} { ${d.prop}: ${d.value} } (${bad.join(", ")})`);
    }
    return found;
}

test("the stylesheet sets every visual value from a token: literals only in the default declarations", () => {
    assert.deepEqual(literals(CSS), []);
});

test("the literal check finds colours, lengths and weights, and lets shapes and the defaults through", () => {
    const css = `.udec { --psu-default-calendar-gap: 12px; padding: 4px; color: #fff; border: 1px solid var(--a); }
        .udec .x { font-weight: 600; width: 100%; translate: -50% 0; margin: calc(var(--a) * 2); }
        @container (max-width: 760px) { .udec .y { gap: 0.5rem; } }
        .udec .udec-sr { width: 1px; clip-path: inset(50%); height: 2px; }`;
    assert.deepEqual(literals(css).map((l) => l.replace(/^line \d+: /, "")), [
        ".udec { padding: 4px } (4px)",
        ".udec { color: #fff } (colour)",
        ".udec .x { font-weight: 600 } (600)",
        ".udec .y { gap: 0.5rem } (0.5rem)"
    ]);
});

test("the themes page lists every --psu-calendar-* property of the stylesheet, and only those", () => {
    const names = (text) => new Set((text.match(/--psu-calendar-[a-z0-9-]+/g) || []).filter((n) => !/-$/.test(n)));
    const inCss = names(CSS.replace(/\/\*[\s\S]*?\*\//g, ""));
    // the page writes the twelve type colours as "-type-1 ... -type-12", the spacing as "-space-1 ... -space-4"
    const onPage = names(PAGE);
    for (let i = 2; i < 12; i++) onPage.add(`--psu-calendar-type-${i}`);
    for (let i = 2; i < 4; i++) onPage.add(`--psu-calendar-space-${i}`);
    assert.deepEqual([...inCss].filter((n) => !onPage.has(n)).sort(), [], "in the stylesheet, not on the page");
    assert.deepEqual([...onPage].filter((n) => !inCss.has(n)).sort(), [], "on the page, not in the stylesheet");
});

// ---- contrast of the default colours ----------------------------------------------------------------
/** "#rrggbb" or "rgba(r, g, b, a)" as [r, g, b, a] (0-255, alpha 0-1). */
function rgba(value) {
    const hex = value.match(/^#([0-9a-f]{6})$/i);
    if (hex) return [0, 2, 4].map((i) => parseInt(hex[1].slice(i, i + 2), 16)).concat(1);
    const fn = value.match(/^rgba?\(([^)]+)\)$/);
    if (!fn) throw new Error(`not a colour: ${value}`);
    const [r, g, b, a = "1"] = fn[1].split(",").map((x) => x.trim());
    return [Number(r), Number(g), Number(b), Number(a)];
}
const over = (top, under) => top.slice(0, 3).map((c, i) => c * top[3] + under[i] * (1 - top[3])).concat(1);
// color-mix(in srgb, type p%, background): the chip's tint
const mix = (a, b, p) => a.slice(0, 3).map((c, i) => c * p + b[i] * (1 - p)).concat(1);
const luminance = (c) => {
    const [r, g, b] = c.slice(0, 3).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

/** The --psu-default-calendar-* values of the light block (.udec) or the dark one. */
function defaults(dark) {
    const selector = dark ? ':root[data-theme="dark"] .udec' : ".udec";
    const values = {};
    for (const d of declarations(CSS)) {
        if (d.selector === selector && d.prop.startsWith("--psu-default-calendar-")) values[d.prop.slice("--psu-default-calendar-".length)] = d.value;
    }
    return values;
}

for (const dark of [false, true]) {
    test(`${dark ? "dark" : "light"}: every type colour reaches 4.5:1 on the background, and a chip's title and time on its tint`, () => {
        const v = defaults(dark);
        const background = rgba(v.background);
        const tint = Number(v["event-tint"].replace("%", "")) / 100;
        const failures = [];
        for (let n = 1; n <= 12; n++) {
            // the colour itself, as the swatches of the type filter and the list show it (themes.md says 4.5:1)
            const own = contrast(rgba(v[`type-${n}`]), background);
            if (own < 4.5) failures.push(`type-${n} on the background ${own.toFixed(2)}`);
            const chip = mix(rgba(v[`type-${n}`]), background, tint);
            for (const role of ["text", "muted"]) {
                const ratio = contrast(over(rgba(v[role]), chip), chip);
                if (ratio < 4.5) failures.push(`type-${n} ${role} ${ratio.toFixed(2)}`);
            }
        }
        assert.deepEqual(failures, []);
    });
}

for (const dark of [false, true]) {
    test(`${dark ? "dark" : "light"}: muted text, as the days outside the month show their numbers, reaches 4.5:1 on the background`, () => {
        const v = defaults(dark);
        const background = rgba(v.background);
        assert.ok(contrast(over(rgba(v.muted), background), background) >= 4.5);
    });
    test(`${dark ? "dark" : "light"}: the selected view's text reaches 4.5:1 on its accent fill`, () => {
        const v = defaults(dark);
        assert.ok(contrast(rgba(v["on-accent"]), rgba(v.accent)) >= 4.5);
    });
}
