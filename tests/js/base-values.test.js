// The modules' stylesheets take the shared default look from shared/css/base-values.css, written into them by
// build/base-values.js, so two modules cannot drift apart unnoticed. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ownValues, stylesheets, withBaseValues } from "../../build/base-values.js";
import { COLOUR, declarations } from "../../build/standard/stylesheet-literals.js";
import { FONT_SIZES, RADII, SPACES } from "../../modules/PowerShellUniversal.Component.ECharts/Components/look.js";
import { contrast, defaultsOf, rgba } from "./stylesheet.js";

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

test("ECharts draws on a canvas with the shared sizes, each in its own role", () => {
    const shared = Object.fromEntries(declarations(BASE).map(({ prop, value }) => [prop.replace("--psu-default-", ""), Number(/(\d+)px/.exec(value)?.[1])]));
    const roles = {
        normal: "font-size", small: "font-size-small", narrow: "font-size-narrow", dense: "font-size-dense", title: "font-size-title", figure: "font-size-figure-small", figureNarrow: "font-size-figure-narrow", titleNarrow: "font-size-title-narrow",
        hairline: "space-hairline", tight: "space-tight", half: "space-1", wide: "space-3", wider: "space-4", section: "space-5", row: "space-6"
    };
    const drawn = { ...SPACES, ...FONT_SIZES };
    for (const [role, name] of Object.entries(roles)) assert.equal(drawn[role], shared[name], `${role} is --psu-default-${name}`);
    assert.deepEqual([SPACES.normal, RADII.small], [shared["space-2"], shared["radius-small"]]);
});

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
// readers with normal sight, then without red, green or blue cones (the matrices of Machado, Oliveira and
// Fernandes 2009, full deficiency, on linear RGB)
const SIGHT = {
    normal: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
    protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
    deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
    tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]]
};
const needed = (sight) => (sight === "normal" ? 14.5 : 8);
const times = (matrix, v) => matrix.map((row) => row.reduce((sum, x, i) => sum + x * v[i], 0));
const linear = (c) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
const oklab = (rgb) => times([[0.2104542553, 0.793617785, -0.0040720468], [1.9779984951, -2.428592205, 0.4505937099], [0.0259040371, 0.7827717662, -0.808675766]],
    times([[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566], [0.0883024619, 0.2817188376, 0.6299787005]], rgb).map(Math.cbrt));
const seen = (color, sight) => oklab(times(SIGHT[sight], color.slice(0, 3).map(linear)).map((x) => Math.min(1, Math.max(0, x))));

/** The distance of two colours ([r, g, b], 0 to 255) in OKLab times 100, as a reader with that sight sees them. */
const distance = (a, b, sight) => {
    const other = seen(b, sight);
    return 100 * Math.hypot(...seen(a, sight).map((x, i) => x - other[i]));
};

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

test("the accent, and orange, green and errors as text, reach 4.5:1 on every ground of both themes; the edge of a field 3:1", () => {
    for (const dark of [false, true]) {
        const values = valuesOf(dark);
        const low = (names, needed) => names.flatMap((name) => ["background", "surface", "surface-hover", "hover", "field"].filter((ground) => contrast(rgba(values[name]), rgba(values[ground])) < needed).map((ground) => `${dark ? "dark" : "light"}: ${name} on ${ground}`));
        assert.deepEqual([...low(["accent", "orange-text", "green-text", "danger"], 4.5), ...low(["border-field"], 3)], []);
    }
});

test("white or the dark text on a fill reaches 4.5:1 on every type colour of both themes", () => {
    for (const dark of [false, true]) {
        const values = { ...valuesOf(false), ...valuesOf(dark) };
        const low = Object.keys(values).filter((name) => /^type-/.test(name) && Math.max(...["#ffffff", values["on-fill"]].map((text) => contrast(rgba(text), rgba(values[name])))) < 4.5);
        assert.deepEqual(low, []);
    }
});

// Names of a status with a colour of the module's own: until https://github.com/eizedev/powershell-universal-components/issues/785,
// and the text of an error in a form, which is the shared "danger"
const OWN_STATUS = ["media-good", "media-bad", "tour-success", "tour-on-success", "tour-warning", "survey-error"];
const STATUS = /-(good|ok|success|passed|warning|slow|bad|failed|error|critical)$/;

/** The names in a stylesheet that give a status a colour of the module's own. It does not see colours set in JavaScript. */
function ownStatus(text) {
    const rest = text.replace(/\/\* base values for [\s\S]*?\/\* end of the base values \*\//, "");
    const own = declarations(rest).filter(({ prop, value }) => /^--psu-default-\w+-status-/.test(prop) || (/^--/.test(prop) && STATUS.test(prop) && COLOUR.test(value)));
    return [...new Set(own.map(({ prop }) => prop.replace(/^--(psu-default-)?/, "")))];
}

test("every stylesheet takes good, warning and bad from the shared values, also when it gives a reason", () => {
    assert.deepEqual(files.flatMap(({ text }) => ownStatus(text)).sort(), [...OWN_STATUS].sort(),
        "use --psu-default-<module>-status-good, -warning or -bad and run node build/base-values.js; a name that is gone leaves OWN_STATUS");
});

test("the check of the status colours finds a new name, a changed shared value and a colour in a fallback", () => {
    const text = `/* base values for .x as --psu-default-x-*: test */
:root .x { --psu-default-x-status-bad: #c62828; }
/* end of the base values */
.x { --psu-default-x-status-bad: var(--psu-default-x-type-3); /* own: a reason */ --psu-default-media-failed: red; --udx-slow: var(--y, #ffaa00); --udx-ok: var(--psu-default-x-status-good); }`;
    assert.deepEqual(ownStatus(text), ["x-status-bad", "media-failed", "udx-slow"]);
});

test("the calendar's run history takes the shared status colours", () => {
    const { text } = files.find(({ path }) => path.endsWith("/eventcalendar.css"));
    const last = Object.fromEntries(declarations(text).filter(({ prop }) => /^--udec-history-(slow|failed)$/.test(prop)).map(({ prop, value }) => [prop, /(--psu-default-[\w-]+)\)+$/.exec(value)?.[1]]));
    assert.deepEqual(last, { "--udec-history-slow": "--psu-default-calendar-status-warning", "--udec-history-failed": "--psu-default-calendar-status-bad" });
});
