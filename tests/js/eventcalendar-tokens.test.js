// The event calendar's stylesheet takes every visual value from a token (AGENTS.md, theme tokens;
// decision 0012): colours, font sizes and weights, radii, spacing and sizes. Literals are allowed only
// in the --psu-default-calendar-* declarations, the defaults of each mode. Shapes are no theme values:
// 0, a hairline (1px), 50 % and 100 %, the visually hidden helper (.udec-sr). The container query's
// 760px is in an at-rule's condition, which cannot read a custom property. Like pivotkit's
// test/tokens.test.js. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contrast, defaultsOf, literals, over, rgba } from "./stylesheet.js";

const CSS = readFileSync(new URL("../../modules/PowerShellUniversal.Component.EventCalendar/Components/eventcalendar.css", import.meta.url), "utf8");
const PAGE = readFileSync(new URL("../../docs/eventcalendar/themes.md", import.meta.url), "utf8");

test("the stylesheet sets every visual value from a token: literals only in the default declarations", () => {
    assert.deepEqual(literals(CSS, "--psu-default-calendar-", ".udec-sr"), []);
});

test("the literal check finds colours, lengths and weights, and lets shapes and the defaults through", () => {
    const css = `.udec { --psu-default-calendar-gap: 12px; padding: 4px; color: #fff; border: 1px solid var(--a); }
        .udec .x { font-weight: 600; width: 100%; translate: -50% 0; margin: calc(var(--a) * 2); }
        @container (max-width: 760px) { .udec .y { gap: 0.5rem; } }
        .udec .udec-sr { width: 1px; clip-path: inset(50%); height: 2px; }`;
    assert.deepEqual(literals(css, "--psu-default-calendar-", ".udec-sr").map((l) => l.replace(/^line \d+: /, "")), [
        ".udec { padding: 4px } (4px)",
        ".udec { color: #fff } (colour)",
        ".udec .x { font-weight: 600 } (600)",
        ".udec .y { gap: 0.5rem } (0.5rem)"
    ]);
});

test("the themes page lists every --psu-calendar-* property of the stylesheet, and only those", () => {
    const names = (text) => new Set((text.match(/--psu-calendar-[a-z0-9-]+/g) || []).filter((n) => !/-$/.test(n)));
    const inCss = names(CSS.replace(/\/\*[\s\S]*?\*\//g, ""));
    // the page writes the twelve type colours as "-type-1 ... -type-12", the spacing as "-space-1 ... -space-4"
    const onPage = names(PAGE);
    for (let i = 2; i < 12; i++) onPage.add(`--psu-calendar-type-${i}`);
    for (let i = 2; i < 4; i++) onPage.add(`--psu-calendar-space-${i}`);
    assert.deepEqual([...inCss].filter((n) => !onPage.has(n)).sort(), [], "in the stylesheet, not on the page");
    assert.deepEqual([...onPage].filter((n) => !inCss.has(n)).sort(), [], "on the page, not in the stylesheet");
});

// ---- contrast of the default colours ----------------------------------------------------------------
// color-mix(in srgb, type p%, background): the chip's tint
const mix = (a, b, p) => a.slice(0, 3).map((c, i) => c * p + b[i] * (1 - p)).concat(1);

/** The --psu-default-calendar-* values of the light block (.udec) or the dark one. */
const defaults = (dark) => defaultsOf(CSS, dark ? ':root[data-theme="dark"] .udec' : ".udec", "--psu-default-calendar-");

for (const dark of [false, true]) {
    test(`${dark ? "dark" : "light"}: every type colour reaches 3:1 on the background, and a chip's title and time 4.5:1 on its tint`, () => {
        const v = defaults(dark);
        const background = rgba(v.background);
        const tint = Number(v["event-tint"].replace("%", "")) / 100;
        const failures = [];
        for (let n = 1; n <= 12; n++) {
            // the colour itself draws borders and swatches, never text: WCAG asks 3:1 of graphics (themes.md says so)
            const own = contrast(rgba(v[`type-${n}`]), background);
            if (own < 3) failures.push(`type-${n} on the background ${own.toFixed(2)}`);
            const chip = mix(rgba(v[`type-${n}`]), background, tint);
            // the time and the subtitle: --udec-event-muted, halfway from muted to text (the same black or white, so the alphas' mean)
            const [text, muted] = [rgba(v.text), rgba(v.muted)];
            assert.match(CSS, /--udec-event-muted: color-mix\(in srgb, var\(--udec-muted\), var\(--udec-text\)\);/);
            assert.deepEqual(text.slice(0, 3), muted.slice(0, 3));
            for (const [role, ink] of Object.entries({ text, "event-muted": [...text.slice(0, 3), (text[3] + muted[3]) / 2] })) {
                const ratio = contrast(over(ink, chip), chip);
                if (ratio < 4.5) failures.push(`type-${n} ${role} ${ratio.toFixed(2)}`);
            }
        }
        assert.deepEqual(failures, []);
    });
}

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
        const v = defaults(dark);
        const colors = Array.from({ length: 8 }, (_, i) => rgba(v[`type-${i + 1}`]));
        const close = Object.keys(SIGHT).flatMap((sight) => colors.flatMap((a, i) => colors.slice(0, i).flatMap((b, j) => {
            const distance = 100 * Math.hypot(...seen(a, sight).map((x, n) => x - seen(b, sight)[n]));
            return distance < (sight === "normal" ? 14.5 : 8) ? [`${sight}: type-${j + 1} and type-${i + 1} ${distance.toFixed(1)}`] : [];
        })));
        assert.deepEqual(close, []);
    });
}

for (const dark of [false, true]) {
    test(`${dark ? "dark" : "light"}: muted text, as the days outside the month show their numbers, reaches 4.5:1 on the background`, () => {
        const v = defaults(dark);
        const background = rgba(v.background);
        assert.ok(contrast(over(rgba(v.muted), background), background) >= 4.5);
    });
    test(`${dark ? "dark" : "light"}: the selected view's text reaches 4.5:1 on its accent fill`, () => {
        const v = defaults(dark);
        assert.ok(contrast(rgba(v["on-accent"]), rgba(v.accent)) >= 4.5);
    });
}
