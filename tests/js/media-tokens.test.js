// The media module's stylesheet takes every visual value from a token (AGENTS.md, theme tokens); literals only
// in the --psu-default-media-* declarations. The default colours are readable in both modes.
// Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contrast, defaultsOf, literals, over, rgba } from "./stylesheet.js";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const CSS = read("modules/PowerShellUniversal.Component.Media/Components/media.css");
const PREFIX = "--psu-default-media-";
const LIGHT = defaultsOf(CSS, ".udmd", PREFIX);
const DARK = { ...LIGHT, ...defaultsOf(CSS, ':root[data-theme="dark"] .udmd', PREFIX) };

const SIZES = new Set(["Gallery.jsx", "Carousel.jsx"].flatMap((file) => [...read(`modules/PowerShellUniversal.Component.Media/Components/${file}`).matchAll(/"(--udmd-[a-z0-9-]+)": \d/g)].map((m) => m[1])));

test("the stylesheet sets every visual value from a token: literals only in the default declarations", () => {
    // 0px and not 0: NumberFlow calculates with it, so it needs its unit
    assert.deepEqual(literals(CSS, PREFIX, ".udmd-sr").filter((l) => !l.includes("--number-flow-mask-height: 0px")), []);
});

test("every token has a default, is used, and stands on the themes page", () => {
    const page = read("docs/media/themes.md");
    const resolved = new Set([...CSS.matchAll(/^\s*(--udmd-[a-z0-9-]+): var\(--psu-media-/gm)].map((m) => m[1]));
    for (const name of resolved) {
        const token = name.slice("--udmd-".length);
        assert.ok(token in LIGHT, `${PREFIX}${token}`);
        // a size a library takes as a number is read by the component
        assert.ok(CSS.includes(`var(${name})`) || SIZES.has(name), `${name} is used`);
        assert.ok(page.includes(`--psu-media-${token}\``), `--psu-media-${token} on the themes page`);
    }
    for (const token of Object.keys(LIGHT)) assert.ok(resolved.has(`--udmd-${token}`), `${PREFIX}${token} is resolved`);
});

for (const [mode, v] of [["light", LIGHT], ["dark", DARK]]) {
    test(`${mode}: text, changes, links and what stands over a picture reach 4.5:1`, () => {
        const failures = [];
        const check = (colour, under, below = under, least = 4.5) => {
            const ground = over(rgba(under), rgba(below));
            const ratio = contrast(over(rgba(colour), ground), ground);
            if (ratio < least) failures.push(`${colour} on ${under} ${ratio.toFixed(2)}`);
        };
        for (const colour of ["text", "muted", "accent", "good", "bad"]) check(v[colour], v.surface);
        for (const colour of ["text", "muted"]) check(v[colour], v.field);
        // a change stands on a tint of its own colour, an icon on one of the accent
        const tint = (colour) => { const [red, green, blue] = rgba(colour); return `rgba(${red}, ${green}, ${blue}, ${parseFloat(v.tint) / 100})`; };
        for (const colour of ["good", "bad"]) check(v[colour], tint(v[colour]), v.surface);
        check(v.accent, tint(v.accent), v.surface, 3);
        // the worst picture behind a white text is a white one
        check(v["on-overlay"], v.overlay, "#ffffff");
        assert.deepEqual(failures, []);
    });
}
