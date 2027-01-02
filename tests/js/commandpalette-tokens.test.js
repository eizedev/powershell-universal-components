// The command palette's stylesheet takes every visual value from a token (AGENTS.md, theme tokens); literals only in
// the --psu-default-commandpalette-* declarations. The default colours are readable in both modes.
// Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { contrast, defaultsOf, literals, over, rgba } from "./stylesheet.js";

const read = (path) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");
const CSS = read("modules/PowerShellUniversal.Component.CommandPalette/Components/commandpalette.css");
const PREFIX = "--psu-default-commandpalette-";
const LIGHT = defaultsOf(CSS, ".udcommandpalette", PREFIX);
const DARK = { ...LIGHT, ...defaultsOf(CSS, ':root[data-theme="dark"] .udcommandpalette', PREFIX) };
const resolved = [...new Set([...CSS.matchAll(/^\s*--udcommandpalette-([a-z0-9-]+):/gm)].map((m) => m[1]))];

test("the stylesheet sets every visual value from a token: literals only in the default declarations", () => {
    assert.deepEqual(literals(CSS, PREFIX, ".udcommandpalette-sr"), []);
});

test("every token has a default, an app's own value, a reader and a line in the documentation", () => {
    const page = read("docs/commandpalette/themes.md");
    for (const token of resolved) {
        assert.ok(CSS.includes(`var(--psu-commandpalette-${token},`), `--psu-commandpalette-${token}`);
        assert.ok(token === "font-family" || token in LIGHT, `${PREFIX}${token}`);
        assert.ok(CSS.includes(`var(--udcommandpalette-${token})`), `nothing reads ${token}`);
        assert.ok(page.includes(`\`--psu-commandpalette-${token}\``), `${token} is not in the table of themes.md`);
    }
    const used = [...CSS.matchAll(/var\(--udcommandpalette-([a-z0-9-]+)/g)].map((m) => m[1]);
    assert.deepEqual(used.filter((name) => !resolved.includes(name)), []);
});

for (const [mode, v] of [["light", LIGHT], ["dark", DARK]]) {
    test(`${mode}: every text reaches 4.5:1 on the window, under the mouse and on the selected entry`, () => {
        const grounds = {
            window: rgba(v.background),
            hover: rgba(v.hover),
            selected: over([...rgba(v.accent).slice(0, 3), parseFloat(v["highlight-share"]) / 100], rgba(v.background)),
        };
        const low = Object.entries(grounds).flatMap(([name, under]) => ["text", "muted", "accent", "danger"]
            .map((colour) => [colour, name, contrast(over(rgba(v[colour]), under), under)])).filter(([, , value]) => value < 4.5);
        assert.deepEqual(low, []);
    });
}
