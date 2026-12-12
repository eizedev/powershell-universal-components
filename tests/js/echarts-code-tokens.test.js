// Visual values in the ECharts module's code come from the --psu-chart-* tokens (docs/echarts/themes.md)
// or a parameter; literals live only in the tokens' defaults in Components/themes.js (AGENTS.md, as
// pivotkit's tests/code-tokens.test.js checks its packages). The literals still in the code are listed
// below with their item of #380; the list may only shrink.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

const DIR = new URL("../../modules/PowerShellUniversal.Component.ECharts/Components/", import.meta.url);

// the token defaults: the one place for literals (fillText.js holds the two text colours on fills
// that contrast.js shares with themes.js)
const KEPT = new Set(["themes.js", "fillText.js"]);

/*
 * The visual literals of a line, each as the text that matched:
 * - a colour: hex, rgb(a), hsl(a), or a CSS colour name (also `transparent`) after a colour key;
 * - a font size (also behind `??`, `||`, a condition or Math.max/min) or a font weight;
 * - a corner radius other than a shape;
 * - an opacity between 0 and 1 (0 and 1 are on and off, not a look), also behind a condition;
 * - a frozen table of numbers (`FACET_TEXT = Object.freeze({ title: 12 })`), as one literal.
 * Keys count with or without quotes. Not checked: spacing (padding, margins, gaps, grid offsets),
 * line widths and symbol sizes (#380).
 */
const K = (name) => `["']?(?:${name})["']?`;
const COLOR_NAMES = "aliceblue|antiquewhite|aqua|aquamarine|azure|beige|bisque|black|blanchedalmond|blue|blueviolet|brown|burlywood|cadetblue|chartreuse|chocolate|coral|cornflowerblue|cornsilk|crimson|cyan|darkblue|darkcyan|darkgoldenrod|darkgray|darkgreen|darkgrey|darkkhaki|darkmagenta|darkolivegreen|darkorange|darkorchid|darkred|darksalmon|darkseagreen|darkslateblue|darkslategray|darkslategrey|darkturquoise|darkviolet|deeppink|deepskyblue|dimgray|dimgrey|dodgerblue|firebrick|floralwhite|forestgreen|fuchsia|gainsboro|ghostwhite|gold|goldenrod|gray|green|greenyellow|grey|honeydew|hotpink|indianred|indigo|ivory|khaki|lavender|lavenderblush|lawngreen|lemonchiffon|lightblue|lightcoral|lightcyan|lightgoldenrodyellow|lightgray|lightgreen|lightgrey|lightpink|lightsalmon|lightseagreen|lightskyblue|lightslategray|lightslategrey|lightsteelblue|lightyellow|lime|limegreen|linen|magenta|maroon|mediumaquamarine|mediumblue|mediumorchid|mediumpurple|mediumseagreen|mediumslateblue|mediumspringgreen|mediumturquoise|mediumvioletred|midnightblue|mintcream|mistyrose|moccasin|navajowhite|navy|oldlace|olive|olivedrab|orange|orangered|orchid|palegoldenrod|palegreen|paleturquoise|palevioletred|papayawhip|peachpuff|peru|pink|plum|powderblue|purple|rebeccapurple|red|rosybrown|royalblue|saddlebrown|salmon|sandybrown|seagreen|seashell|sienna|silver|skyblue|slateblue|slategray|slategrey|snow|springgreen|steelblue|tan|teal|thistle|tomato|turquoise|violet|wheat|white|whitesmoke|yellow|yellowgreen|transparent";
const COLOR_KEYS = "color|fill|stroke|background|backgroundColor|borderColor|textBorderColor|shadowColor|textShadowColor";
const PATTERNS = [
    /["'`][^"'`]*?(#[0-9a-fA-F]{3,8}\b|\brgba?\([^)]*\)|\bhsla?\([^)]*\))/g,
    new RegExp(`(?<![\\w$])${K(COLOR_KEYS)}\\s*:\\s*["'\`](?:${COLOR_NAMES})["'\`]`, "gi"),
    new RegExp(`${K("fontSize")}\\s*[:=]\\s*["'\`]?\\d+(\\.\\d+)?|fontSize\\)*\\s*(?:[:=][^,;]*)?(?:\\?\\?|\\|\\|)\\s*\\d+`, "g"),
    // a font size behind a condition or a bound: `wide ? 12 : 10`, `Math.max(10, size)`
    new RegExp(`${K("fontSize")}\\s*:[^,;{}]*\\?\\s*\\d+(\\.\\d+)?\\s*:\\s*\\d+|${K("fontSize")}\\s*:\\s*Math\\.(?:max|min)\\([^)]*\\d`, "g"),
    new RegExp(`${K("fontWeight")}\\s*[:=]\\s*["'\`]?(\\d+|bold|bolder|lighter)`, "g"),
    new RegExp(`(${K("borderRadius")}|\\br)\\s*:\\s*\\[?\\s*(?!0\\b|50%)\\d+`, "g"),
    new RegExp(`${K("opacity")}\\s*:\\s*0?\\.\\d+`, "g"),
    // the same two behind a condition: `type === "donut" ? 4 : 0`
    new RegExp(`${K("borderRadius|opacity")}\\s*:[^,;{}]*\\?\\s*(?:0?\\.\\d+|[1-9]\\d*)\\s*:\\s*[\\d.]+`, "g"),
    // numbers kept in a frozen table under any name: the whole table is one literal
    /\b[A-Za-z_$][\w$]*\s*=\s*Object\.freeze\(\{[^}]*\d[^}]*\}\)/g
];

function visualLiterals(line) {
    const found = [];
    for (const re of PATTERNS) {
        for (const m of line.matchAll(re)) {
            // the colour itself, not the quote before it
            found.push((m[1] && m[1].startsWith("#")) || (m[1] && /^(rgb|hsl)/.test(m[1])) ? m[1] : m[0].replace(/\s+/g, " "));
        }
    }
    return found;
}

// file: { literal: [count, item] } - what is left today; lower a count or remove an entry when its code
// takes a token. Items: those of #380 (B1 narrow text sizes, B4 facet titles, B5 secondary text sizes,
// A16 gantt bars); "fine": an opacity set once in a builder, which #380 rates as reachable through
// -Options; "new": a literal #380 does not list (white ticks of the grade gauge, text on -MarkPoint pins,
// the donut's corner radius); "hidden": a helper series drawn invisible on purpose (the waterfall's base
// bars, the series that carries -MarkArea), not a look
const ALLOWED = {
    "buildOption.js": { "fontSize: 14": [1, "B5"] },
    "cartesian.js": { "opacity: 0.25": [1, "fine"], "opacity: 0.75": [1, "fine"], "opacity: 0.2": [1, "fine"], "color: \"transparent\"": [1, "hidden"] },
    "distribution.js": {
        "borderRadius: type === \"donut\" ? 4 : 0": [1, "new"], "opacity: random ? 0.6 : 0.75": [1, "fine"],
        "color: \"transparent\"": [1, "hidden"], "borderColor: \"transparent\"": [1, "hidden"]
    },
    "events.js": { "opacity: 0.8": [2, "fine"] },
    "layout.js": { "FACET_TEXT = Object.freeze({ title: 12, label: 10 })": [1, "B4"] },
    "network.js": {
        "fontSize: 10": [1, "B5"], "fontSize: 11": [9, "B5"], "r: 3": [1, "A16"],
        "opacity: 0.4": [1, "fine"], "opacity: 0.6": [1, "fine"], "opacity: 0.2": [1, "fine"], "opacity: 0.3": [2, "fine"], "opacity: 0.7": [1, "fine"],
        "opacity: rows.length > 200 ? 0.25 : 0.55": [1, "fine"]
    },
    "optionParts.js": { "#fff": [1, "new"], "fontSize: 11": [1, "B5"] },
    "polar.js": {
        "#fff": [2, "new"], "fontSize: 22": [2, "B5"], "fontSize: 11": [3, "B5"], "fontSize: 24": [1, "B5"],
        "opacity: 0.15": [2, "fine"]
    },
    "trend.js": { "fontSize: 11": [1, "B5"], "fontWeight: \"bold": [1, "B5"] },
    "responsive.js": {
        "fontSize: 11": [3, "B1"], "fontSize: 14": [1, "B1"], "fontSize: 10": [6, "B1"], "fontSize: 9": [12, "B1"],
        "fontSize: 8": [1, "B1"], "fontSize: 18": [1, "B1"]
    }
};

function literalsOf(name) {
    // without comments: they name issues (#380) and colours in words
    const code = readFileSync(new URL(name, DIR), "utf8").replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " ")).replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
    const counts = {};
    code.split("\n").forEach((line) => visualLiterals(line).forEach((l) => { counts[l] = (counts[l] || 0) + 1; }));
    return counts;
}

test("the code check finds colours, font sizes and weights, radii and opacities written as literals", () => {
    const bad = [
        'fill: "#fff"', 'color: "#5470c6"', 'areaStyle: { color: "rgba(128,128,128,0.14)" }', 'background: "hsl(0, 0%, 7%)"',
        "textStyle: { fontSize: 16 }", 'textStyle: { fontSize: "16px" }', "const font = s.label.fontSize || 12;", "const font = (legend.textStyle && legend.textStyle.fontSize) || 12;", "fontWeight: \"bold\"", "fontWeight: 600",
        "itemStyle: { borderRadius: 4 }", "shape: { x, y, width, height, r: 3 }", "lineStyle: { opacity: 0.5 }", "areaStyle: { opacity: .2 }",
        'itemStyle: { borderRadius: type === "donut" ? 4 : 0 }', "lineStyle: { opacity: rows.length > 200 ? 0.25 : 0.55 }",
        "export const FACET_TEXT = Object.freeze({ title: 12, label: 10 });", "export const SIZES = Object.freeze({ facetTitleGap: 6 });",
        'itemStyle: { color: "white" }', "lineStyle: { borderColor: 'Transparent' }", '"color": "#333"', '{ "fontSize": 12 }', "fontSize: wide ? 12 : 10",
        "label: { fontSize: Math.max(10, size) }", "'opacity': 0.4"
    ];
    const good = [
        "fill: colors.muted", "color: ctx.colors.rise", "areaStyle: { color: ctx.colors.shade }", "fontSize: style.fontSize", "const font = s.label.fontSize || BASE_FONT;",
        "itemStyle: { borderRadius: 0 }", "lineStyle: { opacity: 0 }", "blur: { itemStyle: { opacity: 1 } }", "const m = /^#([0-9a-f]{3})$/.exec(s);",
        "fontWeight: theme.weight", "value: rows.length * 0.5", "itemStyle: { opacity: s.hidden ? 0 : 1 }",
        "export const MODES = Object.freeze({ light: \"psu-light\" });", 'lineStyle: { color: "source" }', 'pointer: { itemStyle: { color: "auto" } }',
        'detail: { color: "inherit" }', "const tan = Math.tan(a);", "fontSize: size ?? BASE_FONT"
    ];
    assert.deepEqual(bad.filter((l) => visualLiterals(l).length === 0), []);
    assert.deepEqual(good.filter((l) => visualLiterals(l).length > 0), []);
    assert.deepEqual(visualLiterals('style: { fill: "#fff", fontSize: 11 }'), ["#fff", "fontSize: 11"]);
});

test("visual values in the ECharts module's code come from tokens; the literals left from #380 may only shrink", () => {
    const names = readdirSync(DIR).filter((n) => /\.jsx?$/.test(n) && !KEPT.has(n));
    const problems = [];
    for (const name of names) {
        const found = literalsOf(name);
        const allowed = ALLOWED[name] || {};
        for (const [literal, count] of Object.entries(found)) {
            const [max = 0] = allowed[literal] || [];
            if (count > max) problems.push(`${name}: ${count - max} more "${literal}": use a --psu-chart-* token (themes.js) or a parameter`);
        }
        for (const [literal, [max]] of Object.entries(allowed)) {
            const count = found[literal] || 0;
            if (count < max) problems.push(`${name}: "${literal}" ${count} instead of ${max}: lower its count in ALLOWED`);
        }
    }
    for (const name of Object.keys(ALLOWED)) if (!names.includes(name)) problems.push(`${name}: listed, but not in Components/`);
    assert.deepEqual(problems, []);
});
