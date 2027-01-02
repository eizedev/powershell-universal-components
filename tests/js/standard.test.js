// The module standard's check (build/standard/check.js): what it finds, what it lets through, and how it compares
// with its list. CI runs the check itself (.github/workflows/module-standard.yml).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { RULES, compare, count, lowered, main, measure } from "../../build/standard/check.js";
import { workflow } from "./workflow.js";

const A = "modules/PowerShellUniversal.Component.A";

const LOOK = ":root { --psu-default-text: #101010; --psu-default-muted: rgba(0, 0, 0, 0.6); --psu-default-font-size: max(14px, 1em); --psu-default-radius: 8px; --psu-default-space-2: 8px; --psu-default-space-3: 12px; --psu-default-control-height: 36px; --psu-default-ground-opacity: 0.75; }";

/** A repository with the given files, removed after the test. */
function repository(t, files) {
    const dir = mkdtempSync(join(tmpdir(), "standard-"));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    for (const [path, text] of Object.entries({ [`${A}/Components/index.js`]: "", "shared/js/index.js": "", "shared/css/base-values.css": LOOK, ...files })) {
        mkdirSync(dirname(join(dir, path)), { recursive: true });
        writeFileSync(join(dir, path), text);
    }
    return dir;
}
const gapsOf = async (dir) => (await measure(dir)).map((g) => g.gap);

test("a fixed design value in code is a gap, however it is written", async (t) => {
    const bad = [
        "export const a = { borderRadius: 12 };", 'export const a = { padding: "12px" };', 'export const a = { "color": "#d32f2f" };', "export const a = { lineWidth: 3 };",
        "export const a = (w) => ({ fontSize: w ? 12 : 10 });", "export const a = (s) => ({ opacity: s.opacity ?? 0.5 });", "export const a = (s) => s.label.fontSize || 12;",
        "export const a = (s) => ({ fontSize: Math.max(10, s) });", "export const a = (el) => { el.style.color = \"red\"; };", "export const fontSize = 11;",
        "export const a = { margin: [4, 8] };", "export const a = <path strokeWidth={2} />;", "export const a = { gap: `8px` };",
        "/* eslint-disable */ export const a = { borderRadius: 12 };",
        'export const a = { color: "var(--psu-chart-text, #d32f2f)" };', 'export const a = { width: "var(--x, 12px)" };', 'export const a = { borderBottom: "1px solid #ccc" };', 'export const a = { borderTop: "1px solid #333" };',
        'export const a = { font: "12px sans-serif" };', 'export const a = { "border-radius": 12 };', "export const a = ({ radius = 4 }) => radius;", "export const LABEL_SIZE = 11;", "export const NAME_GAP = 28;",
        'export const a = (el) => el.style.setProperty("--x", "8px");', "export const a = (w) => ({ padding: `${w}px 12px` });", 'export const a = <style>{".a { color: #fff }"}</style>;',
    ];
    for (const code of bad) assert.equal((await gapsOf(repository(t, { [`${A}/Components/View.jsx`]: code }))).length, 1, code);
});

test("tokens, shapes and values that are no design are no gap", async (t) => {
    const good = [
        'export const a = { color: "var(--udec-text)" };', "export const a = (c) => ({ color: c.accent });", 'export const a = { borderRadius: "50%", opacity: 0, margin: 0 };',
        'export const a = { color: "--psu-chart-text" };', "export const a = { width: 300, delay: 200, limit: 12 };", 'export const a = { color: "category", fill: "forwards" };', 'export const a = <Button color="primary" />;', "export const gap = 86400000; export const pageSize = 20;",
        'export const a = matchMedia("(max-width: 600px)");', 'export const a = { href: "#add-event", text: "Issue #123 of 5" };', 'export const a = { background: "transparent" };',
    ];
    for (const code of good) assert.deepEqual(await gapsOf(repository(t, { [`${A}/Components/View.jsx`]: code })), [], code);
});

test("a stylesheet's fixed values stand only in the token defaults", async (t) => {
    const css = ".a { --psu-default-a-radius: 8px; }\n.a .b { border-radius: var(--psu-a-radius, var(--psu-default-a-radius)); font-weight: var(--x, var(--y, var(--z))); }\n.a .c { border-radius: 12px; }\n";
    assert.deepEqual(await measure(repository(t, { [`${A}/Components/a.css`]: css })), [{ module: "A", file: `${A}/Components/a.css`, line: 3, gap: "fixed-value: border-radius: 12px" }]);
    const fallback = ".a { padding: var(--x, 12px); top: var(--x, 0px); color: var(--y, #fff); }";
    assert.deepEqual(await gapsOf(repository(t, { [`${A}/Components/parts/b.css`]: fallback })), ["fixed-value: padding: 12px", "fixed-value: color: colour"]);
});

test("a default outside the shared look is a gap, in a stylesheet and in the defaults of a chart", async (t) => {
    const inCss = (line) => gapsOf(repository(t, { [`${A}/Components/a.css`]: `.a { ${line} }` }));
    const off = {
        "--psu-default-a-text: #d32f2f;": "a-text: #d32f2f", "--psu-default-a-font-size: 15px;": "a-font-size: 15px", "--psu-default-a-radius: 12px;": "a-radius: 12px",
        "--psu-default-a-padding: 8px 10px;": "a-padding: 10px", "--psu-default-a-control-height: 40px;": "a-control-height: 40px", "--psu-default-a-font-size: 0.875rem;": "a-font-size: 0.875rem",
        "--psu-default-a-gap: 10px; /* own: wanted */": "a-gap: 10px",
    };
    for (const [line, gap] of Object.entries(off)) assert.deepEqual(await inCss(line), [`off-standard: ${gap}`], line);
    for (const line of ["--psu-default-a-text: #101010;", "--psu-default-a-muted: rgba(0,0,0,.6);", "--psu-default-a-padding: 8px 12px;", "--psu-default-a-radius: 0;", "--psu-default-a-width: 340px;", "--psu-default-a-shadow: 0 4px 16px rgba(0, 0, 0, 0.14);"])
        assert.deepEqual(await inCss(line), [], line);
    const inJs = (code) => gapsOf(repository(t, { "modules/PowerShellUniversal.Component.ECharts/Components/look.js": code }));
    assert.deepEqual(await inJs("export const FONT_SIZES = { normal: 14, tiny: 9 };"), ["off-standard: FONT_SIZES.tiny: 9"]);
    assert.deepEqual(await inJs('export const LIGHT = { text: "#101010", axis: "#c9cdd4" };'), ["off-standard: LIGHT.axis: #c9cdd4"]);
    assert.deepEqual(await inJs("export const SPACES = { normal: 8, wide: 12 };"), []);
});

test("a fixed value does not hide in a composed colour, in an argument or inside a function of the defaults", async (t) => {
    const E = "modules/PowerShellUniversal.Component.ECharts/Components";
    const found = async (code, file = `${E}/themes.js`, more = {}) => gapsOf(repository(t, { [file]: code, ...more }));
    // the two lines that once passed the check, in the file of defaults and elsewhere
    const line = 'export function under(c) { return `rgba(${c.join(",")},0.75)`; }';
    for (const file of [`${E}/themes.js`, `${A}/Components/View.jsx`]) assert.deepEqual(await found(line, file), ["hidden-value: colour: 0.75"], file);
    assert.deepEqual(await found("function seeThrough(color, opacity) { return [color, opacity]; }\nexport const theme = (c) => ({ ground: seeThrough(c.tooltip, 0.75) });"), ["hidden-value: seeThrough(opacity): 0.75"]);
    assert.deepEqual(await found('import { fade } from "./fade.js";\nexport const a = (c) => fade(c, 0.4);', `${A}/Components/View.jsx`, { [`${A}/Components/fade.js`]: "export const fade = (color, opacity) => [color, opacity];" }), ["hidden-value: fade(opacity): 0.4"]);
    assert.deepEqual(await found('export const a = (c) => "rgba(" + c + ", 0.5)";', `${A}/Components/View.jsx`), ["hidden-value: colour: 0.5"]);
    // the same value in other notations
    const colours = { '`color-mix(in srgb, var(--type-5) 75%, ${c})`': "75%", '`rgba(${c},${0.75})`': "0.75", '`oklch(${c} / 0.75)`': "0.75", '["rgba(", c, ",0.75)"].join("")': "0.75", '"rgba(" + c + `,${0.75})`': "0.75", '`rgba(${c},${c.dark ? 0.4 : 0.75})`': "0.4, 0.75", '`rgba(${c},${c.strong ?? 0.75})`': "0.75", '[`rgba(${c},0.75)`, c].join(";")': "0.75" };
    for (const [code, value] of Object.entries(colours)) assert.deepEqual(await found(`export const a = (c) => ${code};`, `${A}/Components/View.jsx`), [`hidden-value: colour: ${value}`], code);
    // another function of that name, or a comment, does not hide the parameter
    const twice = { [`${A}/Components/fade.js`]: "export const fade = (color, opacity) => [color, opacity];", [`${A}/Components/other.js`]: "// function fade(x, y)\nexport function fade(x, y) { return [x, y]; }" };
    assert.deepEqual(await found("const fade = (list, at) => list[at];\nexport const a = (list) => fade(list, 2);", `${A}/Components/View.jsx`, twice), [], "the function of the same file counts");
    for (const made of ["const h = { fade(color, opacity) { return [color, opacity]; } };", "const h = { fade: (color, opacity) => [color, opacity] };", "class H { fade(color, opacity) { return [color, opacity]; } }\nconst h = new H();"]) {
        assert.deepEqual(await found(`${made}\nexport const a = (c) => h.fade(c, 0.4);`, `${A}/Components/View.jsx`), ["hidden-value: fade(opacity): 0.4"], made);
    }
    assert.deepEqual(await found("const seen = new Map();\nexport const a = (c) => seen.fade(c, 3);", `${A}/Components/View.jsx`, twice), [], "a method of something else with that name");
    // a method and a function of the same name are two things, in both directions
    assert.deepEqual(await found('import { fade } from "./fade.js";\nexport const o = { fade(x) { return x; } };\nexport const a = (c) => fade(c, 0.4);', `${A}/Components/View.jsx`, { [`${A}/Components/fade.js`]: twice[`${A}/Components/fade.js`] }), ["hidden-value: fade(opacity): 0.4"]);
    const method = { [`${A}/Components/o.js`]: "export const o = { pick(key, color) { return [key, color]; } };" };
    assert.deepEqual(await found('import { pick } from "library";\nexport const a = () => pick(2, 3);', `${A}/Components/View.jsx`, method), []);
    assert.deepEqual(await found('import { o } from "./o.js";\nexport const a = () => o.pick(2, 3);', `${A}/Components/View.jsx`, method), ["hidden-value: pick(color): 3"]);
    assert.deepEqual(await found('import * as library from "library";\nexport const a = () => library.pick(2, 3);', `${A}/Components/View.jsx`, method), []);
    assert.deepEqual(await found('import * as f from "./fade.js";\nexport const a = (c) => f.fade(c, 0.4);', `${A}/Components/View.jsx`, twice), ["hidden-value: fade(opacity): 0.4"]);
    assert.deepEqual(await found("export const theme = () => ({ lineStyle: { opacity: 0.25 } });"), ["hidden-value: opacity: 0.25"]);
    for (const good of ["export const under = (c, opacity) => `rgba(${c.join(\",\")},${opacity})`;", "export const LIGHT = { text: \"#101010\" };", "export const a = (c) => `#${c}`;", "export const a = (x) => Math.round(x * 0.5);"]) assert.deepEqual(await found(good), [], good);
    assert.deepEqual(await found("export const BOTH = { groundOpacity: 0.6 };"), ["off-standard: BOTH.groundOpacity: 0.6"], "an own default stands beside the shared one");
});

test("tokens read from the page instead of the component are a gap", async (t) => {
    const read = (what) => gapsOf(repository(t, { [`${A}/Components/tokens.js`]: what }));
    assert.deepEqual(await read("export const s = window.getComputedStyle(document.documentElement);"), ["page-tokens: getComputedStyle(<html>)"]);
    assert.deepEqual(await read("export function s() { const root = document.documentElement; return getComputedStyle(root); }"), ["page-tokens: getComputedStyle(<html>)"]);
    assert.deepEqual(await read("export const s = (element) => getComputedStyle(element);"), []);
});

test("a command that draws something takes -ClassName and -Style, and shared parameters have their shared name", async (t) => {
    const command = (parameters) => gapsOf(repository(t, { [`${A}/Public/New-UDA.ps1`]: `function New-UDA {\n    <# .PARAMETER FileName #>\n    param(\n${parameters}\n    )\n}\n` }));
    assert.deepEqual(await command("        [string]$Id = [guid]::NewGuid().ToString(),\n        [string]$ClassName"), ["parameters: New-UDA without -Style"]);
    assert.deepEqual(await command("        [string]$Id,\n        [string]$ClassName,\n        [hashtable]$Style,\n        [string]$FileName"), ["parameters: New-UDA -FileName instead of -ExportFileName"]);
    assert.deepEqual(await command("        [string]$Id,\n        [string]$ClassName,\n        [hashtable]$Style,\n        [Alias('FileName')][string]$ExportFileName = $FileName"), []);
    assert.deepEqual(await command("        [string]$Title"), []);
});

test("a gap fails beyond the list, a closed one until the list is lowered, and an exception may stay", () => {
    const list = { gaps: { A: { x: 2 } }, exceptions: { A: { y: { count: 1, reason: "why" } } } };
    assert.deepEqual(compare(list, { A: { x: 2, y: 1 } }), { added: [], stale: [] });
    assert.deepEqual(compare(list, { A: { x: 3, y: 2 }, B: { x: 1 } }), { added: ["A: x (3, listed 2)", "A: y (2, listed 0)", "B: x (1, listed 0)"], stale: [] });
    assert.deepEqual(compare(list, { A: { x: 1 } }), { added: [], stale: ["A: x (1, listed 2)"] });
    assert.deepEqual(lowered(list, { A: { x: 1, z: 5 } }), { gaps: { A: { x: 1 } }, exceptions: list.exceptions });
    assert.deepEqual(count([{ module: "A", gap: "x" }, { module: "A", gap: "x" }]), { A: { x: 2 } });
});

test("moved code is no new gap, and an exception comes on top of the listed gaps", () => {
    const list = { gaps: { A: { x: 2 } }, exceptions: {} };
    assert.deepEqual(compare(list, { shared: { x: 2 } }), { added: [], stale: [] });
    assert.deepEqual(compare(list, { A: { x: 2 }, shared: { x: 1 } }).added, ["shared: x (1, listed 0)"]);
    assert.deepEqual(lowered(list, { A: { x: 1 }, shared: { x: 1 } }).gaps, { A: { x: 1 }, shared: { x: 1 } });
    assert.deepEqual(lowered(list, { shared: { x: 3 } }).gaps, { A: { x: 2 } });
    const excepted = { gaps: { A: { x: 2 } }, exceptions: { A: { x: { count: 1, reason: "why" } } } };
    for (const n of [2, 3]) assert.deepEqual(compare(excepted, { A: { x: n } }), { added: [], stale: [] });
    assert.equal(compare(excepted, { A: { x: 4 } }).added.length, 1);
});

test("the list of a change does not excuse it when main's list is used, and --update never adds a gap", async (t) => {
    const dir = repository(t, {
        [`${A}/Components/View.jsx`]: "export const a = { borderRadius: 12 };",
        "build/standard/list.json": JSON.stringify({ gaps: { A: { "fixed-value: borderRadius: 12": 1 } }, exceptions: {} }),
        "main.json": JSON.stringify({ gaps: {}, exceptions: {} }),
    });
    const lines = [];
    const run = (...argv) => main(["--dir", dir, ...argv], (line) => lines.push(line));
    assert.equal(await run("--new"), 0);
    assert.equal(await run("--new", "--known-stale", "--list", join(dir, "main.json")), 1);
    assert.match(lines.join("\n"), /View\.jsx:1 {2}fixed-value: borderRadius: 12/);
    assert.equal(await run("--update", "--list", join(dir, "main.json")), 1);
    assert.deepEqual(JSON.parse(readFileSync(join(dir, "main.json"), "utf8")), { gaps: {}, exceptions: {} });
});

test("a rule that main's list does not know counts against the change's own list only, and the older rules go on", async (t) => {
    const css = (extra) => `:root {\n    --psu-default-a-font-size: 17px;\n}\n${extra}`;
    const list = (gaps, rules) => JSON.stringify({ ...(rules && { rules }), gaps, exceptions: {} });
    const files = (extra) => ({
        [`${A}/Components/a.css`]: css(extra),
        "build/standard/list.json": list({}, RULES),
        "old.json": list({}),
        "main.json": list({}, RULES),
    });
    const run = async (dir, name) => {
        const lines = [];
        const code = await main(["--dir", dir, "--new", "--known-stale", "--list", join(dir, name)], (line) => lines.push(line));
        return { code, text: lines.join("\n") };
    };
    const dir = repository(t, files(""));
    const old = await run(dir, "old.json");
    assert.equal(old.code, 0);
    assert.match(old.text, /does not know the rule yet: off-standard/);
    assert.equal((await run(dir, "build/standard/list.json")).code, 1);
    assert.equal((await run(dir, "main.json")).code, 1, "once it is merged, main's list holds it too");
    const both = await run(repository(t, files(".a { color: #123456; }\n")), "old.json");
    assert.equal(both.code, 1);
    assert.match(both.text, /fixed-value: color: colour/);
});

test("the list of this repository names every rule, and lowering it keeps them", () => {
    const list = JSON.parse(readFileSync(new URL("../../build/standard/list.json", import.meta.url), "utf8"));
    assert.deepEqual([...list.rules].sort(), [...RULES].sort());
    assert.deepEqual(lowered(list, {}).rules, list.rules);
});

test("CI holds every change against the standard, with the check and the list on main too", () => {
    const job = workflow("ci.yml").jobs.standard;
    assert.deepEqual(job, { needs: "gate", uses: "./.github/workflows/module-standard.yml" });
    assert.ok(workflow("ci.yml").jobs.done.needs.includes("standard"));
    const runs = workflow("module-standard.yml").jobs.standard.steps.map((step) => step.run ?? "").join("\n");
    assert.match(runs, /^node build\/standard\/check\.js --new$/m);
    assert.match(runs, /node \.standard-main\/build\/standard\/check\.js .*--list \.standard-main\/build\/standard\/list\.json/);
});

test("every exception in the list has a reason", () => {
    const { exceptions } = JSON.parse(readFileSync(new URL("../../build/standard/list.json", import.meta.url), "utf8"));
    for (const [module, values] of Object.entries(exceptions)) for (const [gap, { count: n, reason }] of Object.entries(values)) assert.ok(n > 0 && reason?.length > 10, `${module}: ${gap}`);
});

test("a control of the shared height needs a rule for a touch screen", async (t) => {
    const css = (extra) => ({ [`${A}/Components/a.css`]: `.a .a-button, .a .a-close { min-height: var(--a-control-height); }\n.a .a-grip::after { height: var(--a-control-height); }\n${extra}` });
    const touch = async (extra) => (await gapsOf(repository(t, css(extra)))).filter((gap) => gap.startsWith("touch:"));
    assert.deepEqual(await touch(""), ["touch: .a-button", "touch: .a-close"]);
    assert.deepEqual(await touch("@media (pointer: coarse) { .a .a-bar { width: var(--a-touch-size); } }"), ["touch: .a-button", "touch: .a-close"], "a rule for something else is none");
    assert.deepEqual(await touch("@media (pointer: coarse) { .a :is(.a-button, .a-close) { margin: var(--a-touch-size); } }"), ["touch: .a-button", "touch: .a-close"], "nor is one that makes no control larger");
    assert.deepEqual(await touch("@media (pointer: coarse) { .a .a-button { padding-block: calc((var(--a-touch-size) - 1lh) / 2); } }"), ["touch: .a-close"], "padding makes a control larger");
    assert.deepEqual(await touch("@media (pointer: coarse) { .a .a-button { padding-inline: var(--a-touch-size); } }"), ["touch: .a-button", "touch: .a-close"], "but not higher when it is at its sides");
    assert.deepEqual(await touch("@media (pointer: coarse) { .a .a-button { min-height: var(--a-touch-size); } }"), ["touch: .a-close"]);
    assert.deepEqual(await touch("@media not (pointer: coarse) { .a :is(.a-button, .a-close) { min-height: var(--a-touch-size); } }"), ["touch: .a-button", "touch: .a-close"]);
    assert.deepEqual(await touch("@media (pointer: coarse) { .a :is(.a-button, .a-close)::before { inset: min(0%, (100% - var(--a-touch-size)) / 2); } }"), []);
    assert.deepEqual(await touch("@media (pointer: coarse) { .a { --a-control-height: max(36px, var(--a-touch-size)); } }"), []);
});
