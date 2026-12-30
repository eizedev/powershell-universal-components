// The modules' stylesheets take the shared default look from shared/css/base-values.css, written into them by
// build/base-values.js, so two modules cannot drift apart unnoticed. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ownValues, stylesheets, withBaseValues } from "../../build/base-values.js";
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

// ---- telling the type colours apart -----------------------------------------------------------------
// distance in OKLab times 100, as readers with normal sight see it, then without red, green or blue cones (the
// matrices of Machado, Oliveira and Fernandes 2009, full deficiency, on linear RGB). The limits keep the row as it was chosen: 14.9 and 8.3 are its smallest distances
const SIGHT = {
    normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
    deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
    tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]]
};
const times = (matrix, v) => matrix.map((row) => row.reduce((sum, x, i) => sum + x * v[i], 0));
const linear = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
const oklab = (rgb) => times([[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]],
    times([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]], rgb).map(Math.cbrt));
const seen = (color, sight) => oklab(times(SIGHT[sight], color.slice(0, 3).map(linear)).map((x) => Math.min(1, Math.max(0, x))));

for (const dark of [false, true]) {
    test(`${dark ? "dark" : "light"}: the first eight type colours stay apart, also with a colour vision deficiency`, () => {
        const v = defaultsOf(BASE, dark ? ':root[data-theme="dark"]' : ":root", "--psu-default-");
        const colors = Array.from({ length: 8 }, (_, i) => rgba(v[`type-${i + 1}`]));
        const close = Object.keys(SIGHT).flatMap((sight) => colors.flatMap((a, i) => colors.slice(0, i).flatMap((b, j) => {
            const distance = 100 * Math.hypot(...seen(a, sight).map((x, n) => x - seen(b, sight)[n]));
            return distance < (sight === "normal" ? 14.5 : 8) ? [`${sight}: type-${j + 1} and type-${i + 1} ${distance.toFixed(1)}`] : [];
        })));
        assert.deepEqual(close, []);
    });
}
