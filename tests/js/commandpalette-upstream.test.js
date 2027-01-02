// The upgrade guard of the CommandPalette module: everything the module takes from kbar still exists in the
// installed version, and library.json names all it offers. A Dependabot pull request that bumps the package fails
// here with the names. Needs the module's packages: skipped where they are not installed, run without skips by the
// build job in ci.yml. How it behaves in a page is checked in tests/browser/site-commandpalette.spec.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const module = new URL("../../modules/PowerShellUniversal.Component.CommandPalette/", import.meta.url);
const lib = new URL("node_modules/kbar/lib/", module);
const skip = existsSync(lib) ? false : "the CommandPalette module's packages are not installed";

const read = (path, base = module) => readFileSync(new URL(path, base), "utf8");
const sources = readdirSync(new URL("Components/", module)).filter((file) => /\.jsx?$/.test(file)).map((file) => read(`Components/${file}`)).join("\n");
/** The body of a type in kbar's types.d.ts. */
const typeOf = (name) => new RegExp(`(?:type ${name} = |interface ${name} )\\{([\\s\\S]*?)\\n\\}`).exec(read("types.d.ts", lib))?.[1] ?? "";
const keysOf = (name) => [...typeOf(name).matchAll(/^ {4}(\w+)\??:/gm)].map((match) => match[1]);

test("kbar exports every part the module imports", { skip }, () => {
    const exported = [...read("index.d.ts", lib).matchAll(/export (?:type )?\{([^}]+)\}/g)].flatMap((match) => match[1].split(",").map((name) => name.trim()));
    const imported = [...sources.matchAll(/import \{([^}]+)\} from "kbar"/g)].flatMap((match) => match[1].split(",").map((name) => name.trim()));
    assert.ok(imported.length > 5, "the test looks for the wrong imports");
    assert.deepEqual(imported.filter((name) => !exported.includes(name)), []);
});

test("kbar still has the files the module takes the reading of keys from", { skip }, () => {
    const files = [...sources.matchAll(/from "kbar\/(lib\/[\w.]+)"/g)].map((match) => match[1]);
    assert.deepEqual(files, ["lib/tinykeys.js", "lib/utils.js"]);
    const require = createRequire(new URL("package.json", module));
    assert.equal(typeof require("kbar/lib/tinykeys.js").default, "function");
    assert.equal(typeof require("kbar/lib/utils.js").shouldRejectKeystrokes, "function");
});

test("kbar has every command the module calls", { skip }, () => {
    const called = [...new Set([...sources.matchAll(/\bkbar\.(\w+)\(/g)].map((match) => match[1]))];
    assert.ok(called.length > 2, "the test looks for the wrong calls");
    assert.deepEqual(called.filter((name) => !keysOf("KBarQuery").includes(name)), []);
});

test("library.json says what becomes of every key of an entry and every option", { skip }, () => {
    const named = JSON.parse(read("library.json")).groups.flatMap((group) => group.parts.map((part) => part.name));
    const missing = [...keysOf("Action"), ...keysOf("KBarOptions")].filter((name) => !named.some((known) => known === name || known.startsWith(`${name}.`)));
    assert.deepEqual(missing, [], "a new version of kbar brings these: say in library.json what becomes of them");
});
