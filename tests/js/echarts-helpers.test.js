// Tests for the ECharts module's formats, the export with its formats, tooltip markup, templates and text
// contrast (modules/PowerShellUniversal.Component.ECharts/Components). Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { formatter, formatDuration, formatBytes } from "../../shared/js/formatters.js";

test("formats", () => {
    assert.equal(formatter("number:1", "de-DE")(1234.56), "1.234,6");
    assert.equal(formatter("integer", "en-US")(1234.56), "1,235");
    assert.equal(formatter("percent", "en-US")(0.25), "25%");
    assert.equal(formatter("percent100", "en-US")(25), "25%");
    assert.match(formatter("currency:EUR", "de-DE")(1234.5), /1\.234,50\s€/);
    assert.equal(formatter("bytes", "en-US")(1536), "1.5 KB");
    assert.equal(formatter("duration:h", "en-US")(2.5), "2 h 30 min");
    assert.equal(formatter("text", "en-US")(null), "");
    assert.equal(formatter("number", "en-US")("abc"), "abc");
    assert.equal(formatter(undefined, "en-US"), null);
    // a currency code Intl does not know shows numbers, as an unknown format name does
    assert.equal(formatter("currency:EURO", "de-DE")(1234.5), "1.234,5");
    assert.equal(formatter("compactcurrency:XX", "en-US")(1234.5), "1,234.5");
});

test("durations and bytes", () => {
    assert.equal(formatDuration(45, "en-US"), "45 s");
    assert.equal(formatDuration(3700, "en-US"), "1 h 1 min");
    assert.equal(formatDuration(90000, "en-US"), "1 d 1 h");
    assert.equal(formatDuration(-120, "en-US"), "-2 min");
    assert.equal(formatBytes(0, "en-US"), "0 B");
    assert.equal(formatBytes(5 * 1024 ** 3, "en-US"), "5 GB");
});

test("html: interpolations escaped, nested html and markers kept", async () => {
    const { html, joinHtml, trusted, escapeHtml } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/html.js");
    assert.equal(escapeHtml(`<img src='x' onerror="a&b">`), "&lt;img src=&#39;x&#39; onerror=&quot;a&amp;b&quot;&gt;");
    const name = "<script>x</script>";
    assert.equal(String(html`<b>${name}</b>`), "<b>&lt;script&gt;x&lt;/script&gt;</b>");
    assert.equal(String(html`${trusted("<span></span>")}${html`<i>${"&"}</i>`}`), "<span></span><i>&amp;</i>");
    assert.equal(String(joinHtml([html`${"a<"}`, "b>"], "<br/>")), "a&lt;<br/>b&gt;");
});

test("template: columns case-insensitive, formats, lists, escaping, unknown kept", async () => {
    const { compileTemplate, columnsTemplate } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/template.js");
    const keys = ["name", "cpu", "ramGB", "tags"];
    const row = { name: "vm<1>", cpu: 4, ramGB: 16, tags: ["prod", "db"] };
    const t = compileTemplate("{Name}: {CPU} vCPU, {RamGB:integer} GB [{Tags}] {Nope}", keys, "en-US");
    assert.equal(t(row), "vm<1>: 4 vCPU, 16 GB [prod, db] {Nope}");
    assert.equal(compileTemplate("{Name}\n{Cpu}", keys, "en-US")(row, true), "vm&lt;1&gt;<br/>4");
    assert.equal(columnsTemplate(["Cpu", "RamGB:bytes"]), "Cpu: {Cpu}\nRamGB: {RamGB:bytes}");
    assert.equal(columnsTemplate(["Memory (GB)=RamGB:number:1"]), "Memory (GB): {RamGB:number:1}");
});

test("textOn: the text colour with the higher WCAG contrast to the fill", async () => {
    const { textOn, contrastRatio, parseColor, lighten, DARK_TEXT, LIGHT_TEXT } = await import("../../modules/PowerShellUniversal.Component.ECharts/Components/contrast.js");
    // the palette of the funnel report: dark and middle blue take white, the light grey dark text
    assert.equal(textOn("#003452"), LIGHT_TEXT);
    assert.equal(textOn("#4D7186"), LIGHT_TEXT);
    assert.equal(textOn("#A8B7C4"), DARK_TEXT);
    assert.equal(textOn("#ffd10a"), DARK_TEXT);
    assert.equal(textOn("rgb(0, 52, 82)"), LIGHT_TEXT);
    assert.equal(textOn("#fff"), DARK_TEXT);
    // not a colour it can read: the label is left alone
    assert.equal(textOn("steelblue"), undefined);
    assert.equal(textOn({ type: "linear" }), undefined);
    assert.ok(contrastRatio(parseColor("#000"), parseColor("#fff")) > 20.9);
    // only commas: ECharts mixes the colours of a scale itself and takes the form with spaces for black
    assert.deepEqual(parseColor("rgb(255,255,255)"), [255, 255, 255]);
    assert.equal(parseColor("rgb(255 255 255)"), undefined);
    // as ECharts' lift(): half way to white, rounded down
    assert.equal(lighten("#003452", 0.5), "#7f99a8");
});

test("export: the CSV writes a column's format with the module's formatter", async () => {
    const { toCsv } = await import("../../shared/js/exporter.js");
    const rows = [{ day: "2026-11-05T10:00:00", owner: "OPS" }];
    const line = toCsv(rows, [{ field: "day", type: "text", format: "date" }], "de-DE", formatter).split("\r\n")[1];
    assert.equal(line, "05.11.2026");
});
