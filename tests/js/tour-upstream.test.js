// The upgrade guard of the Tour module: everything the module takes from driver.js (the methods of its three
// parts and the classes of their elements) still exists in the installed version. A Dependabot pull request that
// bumps the package fails here with the names that are gone, instead of shipping a tour that ignores a call or
// lost its look. Needs the module's packages: skipped where they are not installed, run without skips by the
// build job in ci.yml. How it behaves in a page is checked in tests/browser/site-tour.spec.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const module = new URL("../../modules/PowerShellUniversal.Component.Tour/", import.meta.url);
const dist = new URL("node_modules/driver.js/dist/", module);
const skip = existsSync(dist) ? false : "the Tour module's packages are not installed";

const sources = () => readdirSync(new URL("Components/", module)).map((file) => readFileSync(new URL(`Components/${file}`, module), "utf8")).join("\n");
const used = (pattern) => [...new Set([...sources().matchAll(pattern)].map((m) => m[1]))].sort();

test("driver.js has every method the module calls", { skip }, async () => {
    const { driver } = await import(new URL("driver.js.mjs", dist));
    const { hints } = await import(new URL("hints.mjs", dist));
    const { checklist } = await import(new URL("checklist.mjs", dist));
    const parts = {
        driver: driver({ steps: [] }),
        hints: hints({ hints: [] }),
        list: checklist({ id: "list", items: [] })
    };
    for (const [name, part] of Object.entries(parts)) {
        const methods = used(new RegExp(`(?<![\\w-])${name}\\??\\.(\\w+)\\(`, "g"));
        assert.ok(methods.length > 0, `the module calls no method of "${name}": the test looks for the wrong name`);
        assert.deepEqual(methods.filter((m) => typeof part[m] !== "function"), [], `driver.js's ${name} no longer has these methods`);
    }
});

test("driver.js still gives its elements the classes the module styles and looks for", { skip }, () => {
    const code = ["driver.js.mjs", "hints.mjs", "checklist.mjs", "driver.css", "hints.css", "checklist.css"].map((file) => readFileSync(new URL(file, dist), "utf8")).join("\n");
    const classes = used(/\.(driver-[a-z][a-z-]*[a-z])/g).filter((name) => name !== "driver-js");
    assert.ok(classes.length > 30);
    // a side's class is put together from two parts
    const gone = classes.filter((name) => !code.includes(name) && !code.includes(name.replace(/(top|right|bottom|left)$/, "")));
    assert.deepEqual(gone, []);
});
