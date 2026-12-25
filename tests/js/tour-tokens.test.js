// The tour's stylesheet takes every visual value from a token (AGENTS.md, theme tokens); literals only in the
// --psu-default-tour-* declarations. The default colours are readable in both modes. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contrast, defaultsOf, literals, over, rgba } from "./stylesheet.js";

const component = (name) => readFileSync(new URL(`../../modules/PowerShellUniversal.Component.Tour/Components/${name}`, import.meta.url), "utf8");
const CSS = component("tour.css");
const PREFIX = "--psu-default-tour-";
const LIGHT = defaultsOf(CSS, ":is(.udtour, .driver-active-element)", PREFIX);
const LISTS = defaultsOf(CSS, ":root", PREFIX);
const DARK = { ...LIGHT, ...defaultsOf(CSS, ':root[data-theme="dark"] :is(.udtour, .driver-active-element)', PREFIX) };

test("the stylesheet sets every visual value from a token: literals only in the default declarations", () => {
    // 1ms turns the token's number into a time; 100vw and 100dvh are the reader's window; 1lh is one line
    const UNITS = /\b(1ms|100vw|100dvh|1lh)\b/g;
    assert.deepEqual(literals(CSS.replace(UNITS, "0"), PREFIX, ".udtour-sr"), []);
});

test("every token has a default and an app's own value, and the code reads only tokens the stylesheet resolves", () => {
    const resolved = new Set([...CSS.matchAll(/^\s*(--udtour-[a-z0-9-]+):/gm)].map((m) => m[1]));
    for (const name of resolved) {
        const token = name.slice("--udtour-".length);
        assert.ok(CSS.includes(`var(--psu-tour-${token},`), `--psu-tour-${token}`);
        assert.ok(token === "font-family" || token in LIGHT || token in LISTS, `${PREFIX}${token}`);
    }
    const used = [...`${CSS}${component("tokens.js")}`.matchAll(/(?:var\(|")(--udtour-[a-z0-9-]+)/g)].map((m) => m[1]);
    assert.deepEqual(used.filter((name) => !resolved.has(name)), []);
    assert.deepEqual([...resolved].filter((name) => !used.includes(name)), [], "a token nobody reads");
});

for (const [mode, v] of [["light", LIGHT], ["dark", DARK]]) {
    test(`${mode}: text, buttons and messages reach 4.5:1, the marks 3:1`, () => {
        const failures = [];
        const check = (colour, under, least) => {
            const ratio = contrast(over(rgba(v[colour]), rgba(v[under])), rgba(v[under]));
            if (ratio < least) failures.push(`${colour} on ${under} ${ratio.toFixed(2)}`);
        };
        for (const under of ["background", "hover", "instruction"]) for (const colour of ["text", "muted"]) check(colour, under, 4.5);
        for (const under of ["background", "hover"]) check("accent", under, 4.5);
        check("warning", "background", 4.5);
        check("success", "instruction", 4.5);
        check("on-accent", "accent", 4.5);
        check("on-success", "success", 4.5);
        check("success", "background", 3);
        assert.deepEqual(failures, []);
    });
}
