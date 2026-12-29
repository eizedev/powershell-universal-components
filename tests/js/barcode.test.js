// What the barcode module draws, read back: each content of barcode-values.json that New-UDBarcode accepts is
// drawn by draw.js with the installed bwip-js and read by zxing-wasm, a reader of its own. So a code that looks
// fine but holds another text fails here, also after a new version of bwip-js. Needs the module's packages:
// skipped where they are not installed, run without skips by the build job in ci.yml.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";

const root = new URL("../../", import.meta.url);
const module = new URL("modules/PowerShellUniversal.Component.Barcode/", root);
const read = (path, base = module) => readFileSync(new URL(path, base), "utf8");
const skip = !existsSync(new URL("node_modules/@bwip-js/browser", module)) && "the Barcode module's packages are not installed";
const VALUES = JSON.parse(read("tests/js/barcode-values.json", root));
delete VALUES.why;

const wasm = readFileSync(new URL("node_modules/zxing-wasm/dist/reader/zxing_reader.wasm", root));
prepareZXingModule({ overrides: { wasmBinary: wasm.buffer.slice(wasm.byteOffset, wasm.byteOffset + wasm.byteLength) } });

const load = () => import(new URL("Components/draw.js", module));
const contentOf = (entry) => (typeof entry === "string" ? entry : entry.content ?? entry.repeat.repeat(entry.times));
const shown = (text) => (text.length > 40 ? `${text.slice(0, 20)}... (${text.length})` : text);

/** The corners of a path's closed shapes. */
const shapes = (d) => d.split("M").slice(1).map((shape) => [...shape.matchAll(/(-?[\d.]+)[ ,](-?[\d.]+)/g)].map(([, x, y]) => [Number(x), Number(y)]));

/** Where a row crosses the shapes' edges, from left to right: by the even-odd rule, each pair is filled. */
const crossings = (edges, y) => edges.filter(([, from, to]) => from <= y && to > y).map(([x]) => x).sort((one, other) => one - other);

/** The upright edges of the shapes, as x, top and bottom: a code of squares has no slanted ones. */
const uprights = (d) => shapes(d).flatMap((points) => points.map(([x, y], i) => [x, y, ...points[(i + 1) % points.length]]).filter(([x, y, x2, y2]) => x === x2 && y !== y2).map(([x, y, , y2]) => [x, Math.min(y, y2), Math.max(y, y2)]));

/** The drawing as a picture, one pixel per unit. The place of a logo is black, the worst a logo can do. */
function picture({ box: [left, top, width, height], paths, logo }) {
    const data = new Uint8ClampedArray(width * height * 4).fill(255);
    const black = (x, y) => data.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3);
    for (const path of paths) {
        if (path.stroke) {
            for (const [[x1, y1], [, y2]] of shapes(path.d)) {
                const from = Math.round(x1 - path.strokeWidth / 2 - left);
                for (let x = from; x < from + Number(path.strokeWidth); x++) for (let y = Math.round(Math.min(y1, y2) - top); y < Math.round(Math.max(y1, y2) - top); y++) black(x, y);
            }
            continue;
        }
        const edges = uprights(path.d);
        for (let y = 0; y < height; y++) {
            const row = crossings(edges, y + top + 0.5);
            for (let i = 0; i + 1 < row.length; i += 2) for (let x = Math.round(row[i] - left); x < Math.round(row[i + 1] - left); x++) black(x, y);
        }
    }
    if (logo) for (let y = 0; y < logo.side; y++) for (let x = 0; x < logo.side; x++) black(logo.x - left + x, logo.y - top + y);
    return { data, width, height, colorSpace: "srgb" };
}

/** Reads like a scanner that does not guess: Latin-1, unless the code says otherwise. */
async function scan(drawing, more) {
    const [code] = await readBarcodes(picture(drawing), { tryHarder: true, textMode: "Plain", returnCodabarStartEnd: true, characterSet: "ISO8859_1", ...more });
    return code?.text;
}

for (const [type, { accept }] of Object.entries(VALUES)) {
    test(`${type}: a scanner reads what the app wrote`, { skip }, async () => {
        const { draw } = await load();
        for (const entry of accept) {
            const value = contentOf(entry);
            const expected = entry.reads ?? (type.startsWith("Gs1") ? value.replace(/\((\d+)\)/g, "$1") : value);
            // Code 39 as it stands there; the other way to read it has a test of its own
            const text = await scan(draw({ type, value, noText: true }), type === "Code39" ? { formats: ["Code39Std"] } : {});
            // a separator ends a GS1 value of open length: "where a GS1 value ends" checks its place
            assert.equal(type.startsWith("Gs1") ? text?.replaceAll("\x1d", "") : text, expected, shown(value));
        }
    });
}

test("a scanner sees where a GS1 value ends", { skip }, async () => {
    const { draw } = await load();
    for (const type of ["Gs1Code128", "Gs1DataMatrix", "Gs1QRCode"]) {
        assert.equal(await scan(draw({ type, value: "(01)09521234543213(10)A5(17)271231", noText: true })), "010952123454321310A5\x1d17271231", type);
    }
});

test("the list has every type the module draws", { skip }, async () => {
    const { TYPES } = await load();
    assert.deepEqual(Object.keys(VALUES).sort(), Object.keys(TYPES).sort());
});

test("a QR code reads with its middle covered by a logo, at every size", { skip }, async () => {
    const { draw } = await load();
    for (const length of [1, 5, 20, 60, 150, 400, 800, 1200]) {
        const value = "https://example.com/aZ9-".repeat(60).slice(0, length);
        const drawing = draw({ type: "QRCode", value, errorCorrection: "High", logo: true });
        assert.ok(drawing.logo.side > 0);
        assert.equal(await scan(drawing), value, shown(value));
    }
});

test("a scanner with the full ASCII set reads a sign and a letter in Code 39 as one character, as the docs say", { skip }, async () => {
    const { draw } = await load();
    assert.equal(await scan(draw({ type: "Code39", value: "+V" }), { formats: ["Code39Ext"] }), "v");
});

test("what gets past PowerShell and would read wrong is refused in the browser too", { skip }, async () => {
    const { draw } = await load();
    for (const [type, value] of [["Code128", "ü"], ["MicroQRCode", "ü"], ["Interleaved2of5", "123"], ["Gs1QRCode", "(01)09521234543213(10)5%"], ["Nothing", "1"], ["toString", "1"]]) {
        assert.throws(() => draw({ type, value }), undefined, `${type} ${value}`);
    }
});

test("the text, the error correction and bwip-js's options reach the drawing", { skip }, async () => {
    const { draw } = await load();
    const paths = (more) => draw({ type: "Code128", value: "INV-0042", ...more }).paths.length;
    assert.ok(paths() > paths({ noText: true }), "the text below the bars");
    const side = (errorCorrection) => draw({ type: "QRCode", value: "a".repeat(100), errorCorrection }).modules;
    assert.ok(side("High") > side("Low"));
    const height = (options) => draw({ type: "Code128", value: "1", options }).box[3];
    assert.ok(height({ height: 30 }) > height({ height: 10 }));
    assert.throws(() => draw({ type: "QRCode", value: "a", options: { version: "99" } }));
    assert.equal(draw({ type: "QRCode", value: "a".repeat(100), errorCorrection: "Low", logo: true }).modules, side("High"), "a logo needs High");
    assert.ok(draw({ type: "MicroQRCode", value: "a", errorCorrection: "High" }), "a Micro QR code has no High");
    assert.deepEqual(draw({ type: "Code128", value: "1", noText: true, options: { rotate: "r" } }).box, draw({ type: "Code128", value: "1", noText: true }).box, "bwip-js knows only R");
    const [upright, turned] = [undefined, "R"].map((rotate) => draw({ type: "Code128", value: "1", noText: true, options: rotate && { rotate } }).box);
    assert.deepEqual([turned[1], turned[0], turned[3], turned[2]], upright, "the margin turns with the bars");
});
