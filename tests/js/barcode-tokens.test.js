// The barcode's stylesheet takes every visual value from a token (AGENTS.md, theme tokens; decision 0012):
// literals only in the --psu-default-barcode-* declarations, the themes page lists every token, and the default
// colours are readable. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contrast, defaultsOf, literals, over, rgba } from "./stylesheet.js";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const CSS = read("modules/PowerShellUniversal.Component.Barcode/Components/barcode.css");
const PREFIX = "--psu-default-barcode-";
const LIGHT = defaultsOf(CSS, ".udbarcode", PREFIX);
const DARK = { ...LIGHT, ...defaultsOf(CSS, ':root[data-theme="dark"] .udbarcode', PREFIX) };

test("the stylesheet sets every visual value from a token: literals only in the default declarations", () => {
    assert.deepEqual(literals(CSS, PREFIX, ".udbarcode-label"), []);
});

test("the themes page lists every --psu-barcode-* property of the stylesheet, and only those", () => {
    const names = (text) => [...new Set(text.replace(/\/\*[\s\S]*?\*\//g, "").match(/--psu-barcode-[a-z0-9-]*[a-z0-9]/g))].sort();
    assert.deepEqual(names(read("docs/barcode/themes.md")), names(CSS));
});

test("every token the rules read has a value, and every value is read", () => {
    const resolved = [...CSS.matchAll(/^ *(--udbarcode-[a-z0-9-]+):/gm)].map((match) => match[1]);
    const used = [...CSS.matchAll(/var\((--udbarcode-[a-z0-9-]+)/g)].map((match) => match[1]);
    // set by Picture.jsx and by the kind of the code
    assert.deepEqual(used.filter((name) => ![...resolved, "--udbarcode-modules", "--udbarcode-unit"].includes(name)), []);
    assert.deepEqual(resolved.filter((name) => !used.includes(name)), []);
});

for (const [mode, values] of [["light", LIGHT], ["dark", DARK]]) {
    test(`${mode}: the code has the strongest contrast, texts reach 4.5:1 and the focus ring 3:1`, () => {
        const ratio = (colour, under) => contrast(over(rgba(values[colour]), rgba(values[under])), rgba(values[under]));
        assert.equal(Math.round(ratio("ink", "field")), 21);
        for (const under of ["background", "hover"]) for (const colour of ["text", "muted"]) assert.ok(ratio(colour, under) >= 4.5, `${colour} on ${under}`);
        assert.ok(ratio("accent", "background") >= 3);
    });
}
