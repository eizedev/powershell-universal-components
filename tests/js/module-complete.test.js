// What readers need before they can choose and use a module (docs/development/module-standard.md, "Complete when
// it ships"): its pages, a live example, pictures for both themes, a README section with a film and a demo app. Whether a
// picture or a film shows the best of the module, a person decides.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { SCENES } from "../../docs/site/films/scenes.mjs";

const root = new URL("../../", import.meta.url);
const PREFIX = "PowerShellUniversal.Component.";
const FILMS = "docs/assets/readme/";
/** Whether a file is a WebP image with more than one frame: its header has the animation flag. */
const isAnimated = (file) => file.toString("latin1", 8, 16) === "WEBPVP8X" && (file[20] & 0x02) !== 0;
const files = {
    read: (path) => (existsSync(new URL(path, root)) ? readFileSync(new URL(path, root), "utf8") : ""),
    list: (path) => (existsSync(new URL(path, root)) ? readdirSync(new URL(path, root)) : []),
    animated: (path) => existsSync(new URL(path, root)) && isAnimated(readFileSync(new URL(path, root))),
};
const MODULES = files.list("modules/").filter((name) => existsSync(new URL(`modules/${name}/package.json`, root))).map((name) => name.replace(PREFIX, ""));

/**
 * What a module lacks: a known gap, or a film where a maintainer decided that pictures are enough. A part goes
 * when it is there; a new one needs a maintainer.
 */
const KNOWN = {
    // pictures are enough for these two for now
    Barcode: ["a film for light and dark in its README section"],
    Perspective: ["a demo module", "a film for light and dark in its README section", "a themes page"],
};

/** The section of a page that links to the module, from its heading to the next one of the same or a higher level. */
const sectionOf = (text, level, link) => text.split(new RegExp(`^(?=#{2,${level}} )`, "m")).find((section) => section.startsWith(`${"#".repeat(level)} `) && section.includes(link)) ?? "";
/** Whether the section shows a picture for both themes that exists: the site copies those of assets/ to docs/assets/images/. */
const inBothThemes = (section, exists) => [...section.matchAll(/(?:\]\(|src(?:set)?=")([\w/.-]+)-dark\.(png|webp)/g)].some(([, name, type]) =>
    section.includes(`${name}-light.${type}`) && ["dark", "light"].every((theme) => exists(`${name.split("/").pop()}-${theme}.${type}`)));
/** The two files of a film. */
const filmOf = (name) => ["light", "dark"].map((theme) => `${FILMS}${name}-${theme}.webp`);

/**
 * The parts a module lacks.
 * @param {string} name such as "Gantt"
 * @param {{ read: (path: string) => string, list: (path: string) => string[], animated: (path: string) => boolean }} source the repository's files
 */
function missing(name, { read, list, animated }) {
    const folder = name.toLowerCase();
    const pages = list(`docs/${folder}/`).filter((page) => page.endsWith(".md"));
    const exists = (picture) => ["assets/", "docs/assets/", "docs/assets/readme/"].some((path) => list(path).includes(picture));
    const section = sectionOf(read("README.md"), 3, `.eize.dev/${folder}/)`);
    const parts = {
        "a start page in docs/": pages.includes("index.md"),
        "a themes page": pages.includes("themes.md"),
        "a live example on its pages": pages.some((page) => /--8<-- "examples\/|data-example=/.test(read(`docs/${folder}/${page}`))),
        "a live example under Try it live": /data-example=/.test(sectionOf(read("docs/try.md"), 2, `(${folder}/index.md)`)),
        "a picture for light and dark on the start page": inBothThemes(sectionOf(read("docs/index.md"), 2, `(${folder}/index.md)`), exists),
        "a README section with a picture for light and dark": inBothThemes(section, exists),
        "a film for light and dark in its README section": filmOf(folder).every((film) => section.includes(film) && animated(film)),
        "a demo module": list("modules/").includes(`${PREFIX}${name}.Demo`),
    };
    return Object.keys(parts).filter((part) => !parts[part]);
}

/**
 * What does not belong together: a film is recorded from its scene in scenes.mjs, which plays an app of examples/.
 * @param {Record<string, { app: string }>} scenes
 * @param {{ read: (path: string) => string, list: (path: string) => string[], animated: (path: string) => boolean }} source
 */
function filmProblems(scenes, { read, list, animated }) {
    const readme = read("README.md");
    const found = [];
    for (const [name, { app }] of Object.entries(scenes)) {
        if (!list("examples/").includes(`${app}.ps1`)) found.push(`the scene "${name}" plays examples/${app}.ps1, which does not exist`);
        for (const film of filmOf(name)) {
            if (!animated(film)) found.push(`the scene "${name}" has no film ${film}`);
            else if (!readme.includes(film)) found.push(`the README does not show ${film}`);
        }
    }
    const recorded = Object.keys(scenes).flatMap(filmOf);
    for (const film of list(FILMS).map((file) => FILMS + file)) {
        if (animated(film) && !recorded.includes(film)) found.push(`${film} has no scene in docs/site/films/scenes.mjs`);
    }
    return found;
}

test("a module without pages, examples, pictures, a film and a demo is found", () => {
    const pages = {
        "docs/a/index.md": '--8<-- "examples/a.md"',
        "docs/try.md": '# Try\n\n## A\n<div data-example="a"></div>\n[A](a/index.md)\n\n## B\n[B](b/index.md)\n',
        "docs/index.md": "## A\n![A](assets/a-light.png#only-light)\n![A](assets/a-dark.png#only-dark)\n[A](a/index.md)\n\n## B\n![B](assets/b-light.png)\n[B](b/index.md)\n",
        "README.md": "## Modules\n\n### A\n<source srcset=\"docs/assets/readme/a-dark.webp\"><img src=\"docs/assets/readme/a-light.webp\"> (https://x.eize.dev/a/)\n\n### B\n(https://x.eize.dev/b/)\n\n## Quick start\n<source srcset=\"a-dark.png\"><img src=\"a-light.png\">\n",
    };
    const source = { read: (path) => pages[path] ?? "", list: (path) => ({ "docs/a/": ["index.md", "themes.md"], "docs/assets/": ["a-light.png", "a-dark.png"], [FILMS]: ["a-light.webp", "a-dark.webp"], "modules/": [`${PREFIX}A.Demo`] })[path] ?? [], animated: () => true };
    assert.deepEqual(missing("A", source), []);
    assert.equal(missing("B", source).length, 8);
    assert.deepEqual(missing("A", { ...source, animated: () => false }), ["a film for light and dark in its README section"], "a still picture is no film");
});

test("a film without its app, its scene or its place in the README is found", () => {
    const shown = filmOf("a");
    const source = { read: () => shown.join(" "), list: (path) => (path === FILMS ? ["a-light.webp", "a-dark.webp", "still-light.webp"] : ["app.ps1"]), animated: (path) => shown.includes(path) };
    assert.deepEqual(filmProblems({ a: { app: "app" } }, source), []);
    assert.equal(filmProblems({ a: { app: "gone" } }, source).length, 1, "no app");
    assert.equal(filmProblems({ a: { app: "app" }, b: { app: "app" } }, source).length, 2, "no film");
    assert.equal(filmProblems({}, source).length, 2, "no scene");
    assert.equal(filmProblems({ a: { app: "app" } }, { ...source, read: () => "" }).length, 2, "not in the README");
});

test("each film of the README has its scene and its app", () => {
    assert.deepEqual(filmProblems(SCENES, files), [], "docs/development/index.md, This site, says how a film is made");
});

for (const name of MODULES) {
    test(`${name}: readers find its pages, live examples, film, pictures and demo`, () => {
        assert.deepEqual(missing(name, files).sort(), [...(KNOWN[name] ?? [])].sort(), "add what is missing (docs/development/module-standard.md, Complete when it ships), or take a part that is there now out of KNOWN. Only a maintainer adds one to it. A film is " + filmOf(name.toLowerCase()).join(" and ") + ", both animated");
    });
}
