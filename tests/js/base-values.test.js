// The modules' stylesheets take the shared default look from shared/css/base-values.css, written into them by
// build/base-values.js, so two modules cannot drift apart unnoticed. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ownValues, stylesheets, withBaseValues } from "../../build/base-values.js";
import { declarations } from "../../build/standard/stylesheet-literals.js";
import { SIGHT, contrast, distance, needed, nextColour } from "../../build/type-colours.js";
import { defaultsOf, rgba } from "./stylesheet.js";

const BASE = readFileSync(new URL("../../shared/css/base-values.css", import.meta.url), "utf8");

// modules from before the base values; each leaves the list when it takes them over
const LATER = ["Pivot"];
const files = stylesheets();
const using = files.filter(({ text }) => withBaseValues(text) !== null);

test("every stylesheet with default values takes the base values, but those that follow later", () => {
    const without = files.filter((file) => !using.includes(file)).map(({ path }) => /Component\.(\w+)/.exec(path)?.[1] ?? path);
    assert.deepEqual(without.sort(), LATER, "a module that has the block now leaves LATER; a new one copies the block's two comment lines from build/new-module, with its own names, and runs node build/base-values.js");
});

for (const { path, text } of using) {
    test(`${path} has the current base values, and a reason for each value of its own`, () => {
        assert.ok(withBaseValues(text) === text, "run node build/base-values.js");
        assert.deepEqual(ownValues(text).filter(({ reason }) => !reason).map(({ name }) => name), [], "take the base value, or add /* own: <reason> */ to the line");
    });
}

test("a value of a module's own leaves the shared one for the other theme, and needs a reason", () => {
    const text = [
        "/* base values for .x as --psu-default-x-*: test */", "/* end of the base values */",
        ':root[data-theme="dark"] .x {', "    --psu-default-x-background: #1e1e1e; /* own: a reason */", "    --psu-default-x-accent: #222222;", "}",
        ".x { background: var(--psu-default-x-background); }",
    ].join("\n");
    const written = withBaseValues(text);
    assert.match(written, /\.x \{\n {4}--psu-default-x-background: #ffffff;/);
    assert.ok(written.lastIndexOf("-background: #1e1e1e") > written.indexOf("/* end of the base values */"), "below the block, so it wins");
    assert.deepEqual(ownValues(written), [{ name: "background", reason: true }, { name: "accent", reason: false }]);
});

// ---- telling colours apart ---------------------------------------------------------------------------
// The limits keep the colours as they were chosen: 14.9 and 8.3 are the smallest distances of the row
const valuesOf = (dark) => defaultsOf(BASE, dark ? ':root[data-theme="dark"]' : ":root", "--psu-default-");
const tooClose = (named) => Object.keys(SIGHT).flatMap((sight) => named.flatMap(([a, colorA], i) => named.slice(0, i)
    .map(([b, colorB]) => ({ b, apart: distance(colorA, colorB, sight) }))
    .filter(({ apart }) => apart < needed(sight))
    .map(({ b, apart }) => `${sight}: ${b} and ${a} ${apart.toFixed(1)}`)));

for (const dark of [false, true]) {
    const theme = dark ? "dark" : "light";
    const named = (names) => names.map((name) => [name, rgba(valuesOf(dark)[name])]);
    test(`${theme}: the first eight type colours stay apart, also with a colour vision deficiency`, () => {
        assert.deepEqual(tooClose(named(Array.from({ length: 8 }, (_, i) => `type-${i + 1}`))), []);
    });
    test(`${theme}: good, warning and bad stay apart, also with a colour vision deficiency, and stand out from the ground`, () => {
        const status = named(["status-good", "status-warning", "status-bad"]);
        assert.deepEqual(tooClose(status), []);
        const ground = rgba(valuesOf(dark).background);
        assert.deepEqual(status.filter(([, color]) => contrast(color, ground) < 3).map(([name]) => name), []);
    });
}

// their status colours are text, which needs more contrast than the shared ones have
const OWN_STATUS = ["Media", "Tour"];

test("a module takes good, warning and bad from the shared values", () => {
    const status = /(^|-)(good|ok|success|passed|warning|slow|bad|failed|critical)$/;
    const own = using.filter(({ text }) => declarations(text).some(({ prop, value }) => {
        const name = /^--psu-default-[a-z0-9]+-(.+)$/.exec(prop)?.[1] ?? "";
        return status.test(name) && !name.startsWith("status-") && !name.startsWith("on-") && !value.startsWith("var(");
    }));
    assert.deepEqual(own.map(({ path }) => /Component\.(\w+)/.exec(path)?.[1] ?? path).sort(), OWN_STATUS,
        "read --psu-default-<module>-status-good, -warning or -bad and run node build/base-values.js; a module that does so now leaves OWN_STATUS");
});

test("the next type colour keeps the row and its contrast", () => {
    const rows = [["#1771be", "#d97d00"], ["#71b7ff", "#ffbc82"]];
    const next = nextColour(rows);
    assert.deepEqual(next.filter(({ kept }) => kept < 1), []);
    assert.ok(contrast(rgba(next[0].hex), [255, 255, 255]) >= 3 && contrast(rgba(next[1].hex), [31, 31, 31]) >= 4.4);
});
