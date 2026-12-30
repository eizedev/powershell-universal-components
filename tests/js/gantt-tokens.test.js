// The Gantt chart's stylesheet takes every visual value from a token (AGENTS.md, theme tokens; decision
// 0012), as eventcalendar-tokens.test.js checks for the calendar: literals only in the
// --psu-default-gantt-* declarations, the themes page lists every token, and the default colours are
// readable. Also: the icon stylesheet is the one build/gantt-icons.js writes. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contrast, defaultsOf, literals, over, rgba } from "./stylesheet.js";
import { stylesheet } from "../../build/gantt-icons.js";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const CSS = read("modules/PowerShellUniversal.Component.Gantt/Components/gantt.css");
const PAGE = read("docs/gantt/themes.md");
const PREFIX = "--psu-default-gantt-";

test("the stylesheet sets every visual value from a token: literals only in the default declarations", () => {
    assert.deepEqual(literals(CSS, PREFIX, ".udgt-sr"), []);
});

test("the icons are those build/gantt-icons.js writes from icons.js", () => {
    assert.equal(read("modules/PowerShellUniversal.Component.Gantt/Components/svarIcons.css"), stylesheet(), "run node build/gantt-icons.js");
});

test("no stylesheet names an address", () => {
    assert.ok(!/https?:|@import/.test(CSS.replace(/\/\*[\s\S]*?\*\//g, "")));
});

test("the themes page lists every --psu-gantt-* property of the stylesheet, and only those", () => {
    const names = (text) => new Set((text.match(/--psu-gantt-[a-z0-9-]+/g) || []).filter((n) => !/-$/.test(n)));
    const inCss = names(CSS.replace(/\/\*[\s\S]*?\*\//g, ""));
    // the page writes the twelve type colours as "-type-1 ... -type-12", the spacing as "-space-1 ... -space-4"
    const onPage = names(PAGE);
    for (let i = 2; i < 12; i++) onPage.add(`--psu-gantt-type-${i}`);
    for (let i = 2; i < 4; i++) onPage.add(`--psu-gantt-space-${i}`);
    assert.deepEqual([...inCss].filter((n) => !onPage.has(n)).sort(), [], "in the stylesheet, not on the page");
    assert.deepEqual([...onPage].filter((n) => !inCss.has(n)).sort(), [], "on the page, not in the stylesheet");
});

// color-mix(in srgb, colour p%, background): a bar and its done part
const mix = (a, b, p) => a.slice(0, 3).map((c, i) => c * p + b[i] * (1 - p)).concat(1);
const percent = (v) => Number(v.replace("%", "")) / 100;

for (const dark of [false, true]) {
    const mode = dark ? "dark" : "light";
    const v = defaultsOf(CSS, dark ? ':root[data-theme="dark"] .udgt' : ".udgt", PREFIX);
    const background = rgba(v.background);

    test(`${mode}: every type colour stands out from the background, and a title is readable on a bar and its done part`, () => {
        const failures = [];
        for (const name of [...Array.from({ length: 12 }, (_, i) => `type-${i + 1}`), "summary", "accent"]) {
            const colour = rgba(v[name]);
            // it draws borders, fills and swatches, never text: WCAG asks 3:1 of graphics (themes.md says so)
            if (contrast(colour, background) < 3) failures.push(`${name} on the background ${contrast(colour, background).toFixed(2)}`);
            for (const tint of ["tint", "progress-tint"]) {
                const bar = mix(colour, background, percent(v[tint]));
                const ratio = contrast(over(rgba(v.text), bar), bar);
                if (ratio < 4.5) failures.push(`text on ${name} ${tint} ${ratio.toFixed(2)}`);
            }
        }
        assert.deepEqual(failures, []);
    });

    test(`${mode}: the done part of a phase of every type differs from its bar`, () => {
        const failures = [];
        const [black, white] = [rgba("#000000"), rgba("#ffffff")];
        for (const name of [...Array.from({ length: 12 }, (_, i) => `type-${i + 1}`), "summary"]) {
            const bar = rgba(v[name]);
            // away from the title: black under a white one (site-gantt.spec.mjs checks the titles)
            const shade = contrast(white, bar) > contrast(black, bar) ? black : white;
            const ratio = contrast(bar, mix(bar, shade, percent(v["summary-progress-tint"])));
            // a light colour has little room up to white
            if (ratio < 1.35) failures.push(`${name} ${ratio.toFixed(2)}`);
        }
        assert.deepEqual(failures, []);
    });

    test(`${mode}: muted text, the danger colour and the active view reach 4.5:1, lines and links 3:1`, () => {
        for (const ground of ["background", "surface"]) assert.ok(contrast(over(rgba(v.muted), rgba(v[ground])), rgba(v[ground])) >= 4.5, `muted on ${ground}`);
        assert.ok(contrast(rgba(v.danger), background) >= 4.5, "danger");
        assert.ok(contrast(rgba(v["on-accent"]), rgba(v.accent)) >= 4.5, "on-accent");
        for (const name of ["today", "marker", "link"]) assert.ok(contrast(rgba(v[name]), background) >= 3, name);
    });
}
