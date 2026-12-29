// Writes modules/PowerShellUniversal.Component.Barcode/gs1.json: the GS1 application identifiers the bundled
// bwip-js version knows, with the form of their values and what they need or exclude, and its lists of codes. Get-UDBarcodeGs1Problem.ps1
// checks a value against it on the server.
//   node build/barcode-gs1.js     after a new @bwip-js/browser version (npm ci in the module first)
// tests/js/barcode-upstream.test.js fails while the file does not match the installed version.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const moduleRoot = new URL("../modules/PowerShellUniversal.Component.Barcode/", import.meta.url);
const library = new URL("node_modules/@bwip-js/browser/", moduleRoot);
export const gs1File = new URL("gs1.json", moduleRoot);

/** bwip-js keeps its table to itself: watch the Maps it creates while it draws one GS1 code. */
async function readTable() {
    const { drawingSVG, gs1datamatrix } = await import(new URL("dist/bwip-js.mjs", library));
    const NativeMap = globalThis.Map;
    const maps = new Set();
    globalThis.Map = class extends NativeMap {
        constructor(entries) {
            super(entries);
            maps.add(this);
        }
    };
    try {
        gs1datamatrix({ text: "(01)09521234543213" }, drawingSVG());
    } finally {
        globalThis.Map = NativeMap;
    }
    const find = (what, test) => {
        const found = [...maps].find(test);
        if (!found) throw new Error(`The GS1 ${what} were not found in this version of bwip-js.`);
        return found;
    };
    // a list is known by codes that only it has: numeric and two-letter countries, currencies, media, packages
    const codes = (what, ...known) => [...find(what, (map) => known.every((code) => map.has(code))).keys()].map(text).sort();
    return {
        table: find("identifiers", (map) => map.get("01") instanceof NativeMap && map.get("01").has("parts")),
        lists: {
            iso3166: codes("countries", "276", "004", "250"),
            iso3166alpha2: codes("country letters", "DE", "FR"),
            iso4217: codes("currencies", "978", "840"),
            mediatype: codes("media types", "01", "80", "10"),
            packagetype: codes("package types", "1A", "4G")
        }
    };
}

// bwip-js wraps strings and arrays in views of their buffers
const text = (value) => (typeof value === "string" ? value : String.fromCharCode(...list(value)));
const list = (value) => Array.from({ length: value.length }, (_, i) => (value.b ? value.b[value.o + i] : value[i]));

export async function gs1Table() {
    const { table, lists } = await readTable();
    const identifiers = {};
    for (const ai of [...table.keys()].map(text).sort()) {
        const entry = table.get(ai);
        const parts = list(entry.get("parts")).map((part) => ({
            set: text(part.get("cset")),
            min: part.get("min"),
            max: part.get("max"),
            ...(part.get("opt") && { optional: true }),
            ...(part.get("linters").length > 0 && { checks: list(part.get("linters")).map((name) => text(name).replace(/^lint/, "")) })
        }));
        identifiers[ai] = {
            parts,
            // each entry of "needs": one of these groups must stand beside it, all identifiers of the group
            ...(entry.has("req") && { needs: list(entry.get("req")).map((choice) => list(choice).map((group) => list(group).map(text))) }),
            ...(entry.has("ex") && { excludes: list(entry.get("ex")).map(text) })
        };
    }
    return { version: JSON.parse(readFileSync(new URL("package.json", library), "utf8")).version, lists, identifiers };
}

export const gs1Text = async () => {
    const { version, lists, identifiers } = await gs1Table();
    const lines = Object.entries(identifiers).map(([ai, entry]) => `  ${JSON.stringify(ai)}: ${JSON.stringify(entry)}`);
    const codes = Object.entries(lists).map(([name, values]) => `  ${JSON.stringify(name)}: ${JSON.stringify(values)}`);
    return `{\n "version": ${JSON.stringify(version)},\n "lists": {\n${codes.join(",\n")}\n },\n "identifiers": {\n${lines.join(",\n")}\n }\n}\n`;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) writeFileSync(gs1File, await gs1Text());
