// The README's table of contents and its lines on the demo apps, against the modules in modules/: a new module or a
// renamed heading must not leave a link that jumps nowhere or a command that does not exist.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { SCENES } from "../../docs/site/films/scenes.mjs";

const root = new URL("../../", import.meta.url);
const PREFIX = "PowerShellUniversal.Component.";
const readme = readFileSync(new URL("README.md", root), "utf8");
/** The README without its code: a comment in PowerShell looks like a heading. */
const prose = readme.replace(/^```[\s\S]*?^```$/gm, "");
/** The address GitHub gives a heading. */
const anchorOf = (heading) => heading.toLowerCase().replace(/[^\p{L}\p{N} _-]/gu, "").replaceAll(" ", "-");
const sections = prose.split(/^(?=#{2,3} )/m).slice(1).map((text) => ({ text, anchor: anchorOf(/^#+ (.+)$/m.exec(text)[1]) }));
const modules = readdirSync(new URL("modules/", root)).map((name) => name.replace(PREFIX, ""));
const components = modules.filter((name) => existsSync(new URL(`modules/${PREFIX}${name}/package.json`, root)));
const sectionOf = (name) => sections.find(({ text }) => text.startsWith("### ") && text.includes(`.eize.dev/${name.toLowerCase()}/)`));
const contents = sections.find(({ anchor }) => anchor === "table-of-contents")?.text ?? "";

/** The command of a demo module that makes the app. */
function showcaseOf(name) {
    const manifest = readFileSync(new URL(`modules/${PREFIX}${name}.Demo/${PREFIX}${name}.Demo.psd1`, root), "utf8");
    return /FunctionsToExport\s*=\s*@\([^)]*'(New-UD\w+Showcase)'/.exec(manifest)?.[1];
}

test("every link within the README leads to a heading", () => {
    const targets = [...prose.matchAll(/(?:\]\(|href=")#([^)"]+)/g)].map(([, target]) => target);
    assert.ok(targets.length > components.length, "the table of contents has no links");
    assert.deepEqual(targets.filter((target) => !sections.some(({ anchor }) => anchor === target)), []);
});

test("the table of contents names every module and every chapter", () => {
    const wanted = [
        ...components.map((name) => sectionOf(name)?.anchor ?? `no section for ${name}`),
        ...sections.filter(({ text, anchor }) => text.startsWith("## ") && anchor !== "modules").map(({ anchor }) => anchor),
    ];
    assert.deepEqual(wanted.filter((anchor) => !contents.includes(`(#${anchor})`)), []);
});

test("the section of a module with a demo app says how to start it, above its pictures", () => {
    const demos = components.filter((name) => modules.includes(`${name}.Demo`));
    assert.ok(demos.includes("Gantt"), "known demo module missing");
    for (const name of demos) {
        const text = sectionOf(name).text.split("<picture>")[0];
        for (const part of [`[${PREFIX}${name}.Demo](https://www.powershellgallery.com/packages/${PREFIX}${name}.Demo)`, `\`${showcaseOf(name)}\``, "(#try-a-demo-app)"]) assert.ok(text.includes(part), `${name}: ${part}`);
    }
});

test("the README names no demo app and no command that does not exist", () => {
    const demos = components.filter((name) => modules.includes(`${name}.Demo`));
    const named = readme.match(/PowerShellUniversal\.Component\.\w+\.Demo|New-UD\w+Showcase/g);
    const known = demos.flatMap((name) => [`${PREFIX}${name}.Demo`, showcaseOf(name)]);
    assert.deepEqual(named.filter((name) => !known.includes(name)), []);
});

test("a film ends with the demo app of its module", () => {
    for (const name of components.filter((one) => modules.includes(`${one}.Demo`))) {
        const scene = SCENES[name.toLowerCase()];
        if (scene) assert.deepEqual(scene.demo, { module: name, command: showcaseOf(name) }, `the scene of ${name}`);
    }
});
