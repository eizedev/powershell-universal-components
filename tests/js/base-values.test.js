// The modules' stylesheets take the shared default look from shared/css/base-values.css, written into them by
// build/base-values.js, so two modules cannot drift apart unnoticed. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { ownValues, stylesheets, withBaseValues } from "../../build/base-values.js";

// modules from before the base values; each leaves the list when it takes them over
const LATER = ["Barcode", "Media", "Pivot", "Survey", "Tour"];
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
