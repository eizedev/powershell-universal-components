// The upgrade guard of the Barcode module: the GS1 rules PowerShell checks and the overview of the types belong to
// the installed bwip-js. In a file of its own, because gs1.json is read while bwip-js builds its table, once per
// process. Skipped where the module's packages are not installed, run without skips by the build job in ci.yml.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const module = new URL("modules/PowerShellUniversal.Component.Barcode/", root);
const read = (path, base = module) => readFileSync(new URL(path, base), "utf8");
const skip = !existsSync(new URL("node_modules/@bwip-js/browser", module)) && "the Barcode module's packages are not installed";

test("gs1.json is what the installed bwip-js knows", { skip }, async () => {
    const { gs1Text } = await import(new URL("build/barcode-gs1.js", root));
    assert.equal(read("gs1.json"), await gs1Text(), "run node build/barcode-gs1.js");
});

test("library.json names every type of the installed bwip-js, and the types of -Type", { skip }, async () => {
    const parts = JSON.parse(read("library.json")).groups.flatMap((group) => group.parts);
    const known = [...read("node_modules/@bwip-js/browser/dist/bwip-js.mjs").matchAll(/^export function (\w+)\(opts/gm)].map((match) => match[1]);
    assert.ok(known.length > 100);
    assert.deepEqual(known.filter((name) => !parts.some((part) => part.name === name)), [], "a new version brings these: say what becomes of them");
    const inType = parts.flatMap((part) => /^-Type (\w+)$/.exec(part.parameter ?? "")?.[1] ?? []);
    const types = Object.keys(JSON.parse(read("tests/js/barcode-values.json", root))).filter((name) => name !== "why").sort();
    assert.deepEqual(inType.sort(), types);
});
