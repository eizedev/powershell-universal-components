// The form's stylesheet takes every visual value from a token (AGENTS.md, theme tokens); literals only in
// the --psu-default-survey-* declarations. The default colours are readable in both modes, and theme.js
// hands only tokens to SurveyJS. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contrast, defaultsOf, literals, over, rgba } from "./stylesheet.js";

const component = (name) => readFileSync(new URL(`../../modules/PowerShellUniversal.Component.Survey/Components/${name}`, import.meta.url), "utf8");
const CSS = component("survey.css");
const PREFIX = "--psu-default-survey-";
const LIGHT = defaultsOf(CSS, ":is(.udsv, .sd-theme-root)", PREFIX);
const DARK = { ...LIGHT, ...defaultsOf(CSS, ':root[data-theme="dark"] :is(.udsv, .sd-theme-root)', PREFIX) };

test("the stylesheet sets every visual value from a token: literals only in the default declarations", () => {
    // 1s and 1turn: one turn of the spinner, a motion and no theme value
    assert.deepEqual(literals(CSS, PREFIX, ".udsv-sr").filter((l) => !l.includes("animation:")), []);
});

test("every token has a default, and theme.js uses only tokens the stylesheet resolves", () => {
    const resolved = new Set([...CSS.matchAll(/^\s*(--udsv-[a-z0-9-]+):/gm)].map((m) => m[1]));
    for (const name of resolved) {
        const token = name.slice("--udsv-".length);
        assert.ok(CSS.includes(`var(--psu-survey-${token},`), `--psu-survey-${token}`);
        assert.ok(token === "font-family" || token in LIGHT, `${PREFIX}${token}`);
    }
    const used = new Set(component("theme.js").match(/--udsv-[a-z0-9-]+/g).filter((n) => !n.endsWith("-")));
    assert.deepEqual([...used].filter((n) => !resolved.has(n)), []);
});

for (const [mode, v] of [["light", LIGHT], ["dark", DARK]]) {
    test(`${mode}: text, hints, errors and buttons reach 4.5:1`, () => {
        const failures = [];
        const check = (role, colour, under) => {
            const ratio = contrast(over(rgba(v[colour]), rgba(v[under])), rgba(v[under]));
            if (ratio < 4.5) failures.push(`${role} on ${under} ${ratio.toFixed(2)}`);
        };
        for (const under of ["background", "surface", "card", "field"]) for (const colour of ["text", "muted", "error"]) check(colour, colour, under);
        check("a button's label", "accent", "surface");
        check("a button's label", "accent", "card");
        check("a button's label", "accent", "background");
        check("text on the accent", "on-accent", "accent");
        for (const under of ["card", "field"]) if (contrast(rgba(v["border-field"]), rgba(v[under])) < 3) failures.push(`the edge of a field on ${under}`);
        assert.deepEqual(failures, []);
    });
}
