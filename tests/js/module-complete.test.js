// What readers need before they can choose and use a module (docs/development/module-standard.md, "Complete when
// it ships"): its pages, a live example, pictures for both themes, a README section and a demo app. Whether a
// picture shows the best of the module, a person decides.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const PREFIX = "PowerShellUniversal.Component.";
const files = {
    read: (path) => (existsSync(new URL(path, root)) ? readFileSync(new URL(path, root), "utf8") : ""),
    list: (path) => (existsSync(new URL(path, root)) ? readdirSync(new URL(path, root)) : []),
};
const MODULES = files.list("modules/").filter((name) => existsSync(new URL(`modules/${name}/package.json`, root))).map((name) => name.replace(PREFIX, ""));

/** What a module is known to lack. A line goes when the part is there; a new line needs a maintainer. */
const KNOWN = { Perspective: ["a demo module", "a themes page"] };

/** The section of a page that links to the module, from its heading to the next one of the same level. */
const sectionOf = (text, level, link) => text.split(new RegExp(`^(?=${level} )`, "m")).find((section) => section.startsWith(`${level} `) && section.includes(link)) ?? "";
const inBothThemes = (section) => [...section.matchAll(/([\w/.-]+)-dark\.png/g)].some(([, name]) => section.includes(`${name}-light.png`));

/**
 * The parts a module lacks.
 * @param {string} name such as "Gantt"
 * @param {{ read: (path: string) => string, list: (path: string) => string[] }} source the repository's files
 */
function missing(name, { read, list }) {
    const folder = name.toLowerCase();
    const pages = list(`docs/${folder}/`).filter((page) => page.endsWith(".md"));
    const parts = {
        "a start page in docs/": pages.includes("index.md"),
        "a themes page": pages.includes("themes.md"),
        "a live example on its pages": pages.some((page) => /--8<-- "examples\/|data-example=/.test(read(`docs/${folder}/${page}`))),
        "a live example under Try it live": /data-example=/.test(sectionOf(read("docs/try.md"), "##", `(${folder}/index.md)`)),
        "a picture for light and dark on the start page": inBothThemes(sectionOf(read("docs/index.md"), "##", `(${folder}/`)),
        "a README section with a picture for light and dark": inBothThemes(sectionOf(read("README.md"), "###", `.eize.dev/${folder}/`)),
        "a demo module": list("modules/").includes(`${PREFIX}${name}.Demo`),
    };
    return Object.keys(parts).filter((part) => !parts[part]);
}

test("a module without pages, examples, pictures and a demo is found", () => {
    const pages = {
        "docs/a/index.md": '--8<-- "examples/a.md"',
        "docs/try.md": '# Try\n\n## A\n<div data-example="a"></div>\n[A](a/index.md)\n\n## B\n[B](b/index.md)\n',
        "docs/index.md": "## A\n![A](assets/a-light.png#only-light)\n![A](assets/a-dark.png#only-dark)\n[A](a/index.md)\n\n## B\n![B](assets/b-light.png)\n[B](b/index.md)\n",
        "README.md": "## Modules\n\n### A\na-light.png a-dark.png https://x.eize.dev/a/\n\n### B\nhttps://x.eize.dev/b/\n",
    };
    const source = { read: (path) => pages[path] ?? "", list: (path) => ({ "docs/a/": ["index.md", "themes.md"], "modules/": [`${PREFIX}A.Demo`] })[path] ?? [] };
    assert.deepEqual(missing("A", source), []);
    assert.equal(missing("B", source).length, 7);
});

for (const name of MODULES) {
    test(`${name}: readers find its pages, live examples, pictures and demo`, () => {
        assert.deepEqual(missing(name, files).sort(), [...(KNOWN[name] ?? [])].sort(), "add what is missing (docs/development/module-standard.md, Complete when it ships), or take a part that is there now out of KNOWN");
    });
}
