// Writes the shared default look (shared/css/base-values.css) into the stylesheets that carry a block for it.
// A block gets the values its stylesheet reads, under the module's names. For another value, leave the block
// alone and declare the name in a rule below it, with the reason on that line. The usual CSS order decides: a
// colour that is the same in both themes is declared for light and for dark.
//     :root[data-theme="dark"] .udgauge {
//         --psu-default-gauge-background: #000000; /* own: the dial needs the contrast */
//     }
// Run it after a change to the base values or to what a stylesheet reads; tests/js/base-values.test.js fails until then.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { declarations } from "./standard/stylesheet-literals.js";

const ROOT = new URL("../", import.meta.url);
const BLOCK = /(\/\* base values for (\.[\w-]+) as (--psu-default-[a-z0-9]+-)\*: [^\n]*\n)[\s\S]*?(\/\* end of the base values \*\/)/;

const base = declarations(readFileSync(new URL("shared/css/base-values.css", ROOT), "utf8"))
    .map(({ selector, prop, value }) => ({ dark: selector.includes("dark"), name: prop.replace("--psu-default-", ""), value }));

/** The stylesheets with default values, by their path in the repository. */
export const stylesheets = () => [...readdirSync(new URL("modules/", ROOT)).map((name) => `modules/${name}`), "build/new-module/component"]
    .flatMap((folder) => {
        try { return readdirSync(new URL(`${folder}/Components/`, ROOT)).map((name) => `${folder}/Components/${name}`); }
        catch { return []; } // a demo module has no components
    })
    .filter((path) => path.endsWith(".css"))
    .map((path) => ({ path, text: readFileSync(new URL(path, ROOT), "utf8") }))
    .filter(({ text }) => text.includes("--psu-default-"));

/** The base values a stylesheet with a block declares itself: their names, and whether the line gives a reason. */
export function ownValues(text) {
    const [block, , , prefix] = BLOCK.exec(text);
    const names = new Set(base.map((value) => value.name));
    const rest = text.replace(block, "");
    const lines = rest.split("\n");
    return declarations(rest).filter((d) => d.prop.startsWith(prefix) && names.has(d.prop.slice(prefix.length)))
        .map((d) => ({ name: d.prop.slice(prefix.length), reason: /\/\* own: \S.*\*\//.test(lines[d.line - 1]) }));
}

/** A stylesheet with its block written anew, or null when it has none. */
export function withBaseValues(text) {
    const found = BLOCK.exec(text);
    if (!found) return null;
    const [block, head, selector, prefix, end] = found;
    const read = new Set([...text.matchAll(new RegExp(`var\\(${prefix}([\\w-]+)`, "g"))].map(([, name]) => name));
    const lines = (dark) => base.filter((value) => value.dark === dark && read.has(value.name))
        .map(({ name, value }) => `    ${prefix}${name}: ${value};\n`).join("");
    return text.replace(block, () => `${head}${selector} {\n${lines(false)}}\n:root[data-theme="dark"] ${selector} {\n${lines(true)}}\n${end}`);
}

if (process.argv[1] === import.meta.filename) {
    for (const { path, text } of stylesheets()) writeFileSync(new URL(path, ROOT), withBaseValues(text) ?? text);
}
