// What each component module says about itself: standard.json, how far it follows the module standard, and
// library.json, what its library can do (docs/development/module-standard.md). Both are for the next
// person who works on the module, so they must be complete and name the issue of what is left.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";

const root = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const RULES = [...read("docs/development/module-standard.md").matchAll(/^### \d+\. (.+)$/gm)].map((match) => match[1]);
const MODULES = readdirSync(new URL("modules/", root)).filter((name) => existsSync(new URL(`modules/${name}/package.json`, root)));
const ISSUE = /^https:\/\/github\.com\/eizedev\/powershell-universal-components\/issues\/\d+$/;

/**
 * What is wrong with a module's standard.json.
 * @param {Record<string, { state: string, issue?: string, why?: string }>} state
 * @param {string[]} rules the headings of the standard
 * @param {boolean} released whether a version of the module is out
 */
function problems(state, rules, released) {
    const found = [];
    for (const rule of rules) if (!Object.hasOwn(state, rule)) found.push(`"${rule}" is missing`);
    for (const [rule, { state: now, issue, why }] of Object.entries(state)) {
        if (!rules.includes(rule)) found.push(`"${rule}" is no rule of the standard`);
        else if (!["done", "open", "unchecked", "not needed"].includes(now)) found.push(`"${rule}": the state is done, open, unchecked or not needed`);
        else if (now === "not needed" && !why) found.push(`"${rule}": say why it is not needed`);
        else if (["open", "unchecked"].includes(now) && released && !ISSUE.test(issue ?? "")) found.push(`"${rule}": a released module names the issue of what is left`);
    }
    return found;
}

test("a missing, unknown or unexplained rule is found", () => {
    const rules = ["A", "B"];
    assert.deepEqual(problems({ A: { state: "done" }, B: { state: "open" } }, rules, false), []);
    assert.equal(problems({ A: { state: "done" } }, rules, false).length, 1);
    assert.equal(problems({ A: { state: "done" }, B: { state: "done" }, C: { state: "done" } }, rules, false).length, 1);
    assert.equal(problems({ A: { state: "fine" }, B: { state: "not needed" } }, rules, false).length, 2);
    assert.equal(problems({ A: { state: "done" }, B: { state: "open" } }, rules, true).length, 1);
});

for (const module of MODULES) {
    test(`${module}: standard.json covers every rule`, () => {
        const released = /^## \[\d/m.test(read(`modules/${module}/CHANGELOG.md`));
        assert.deepEqual(problems(JSON.parse(read(`modules/${module}/standard.json`)), RULES, released), []);
    });
}

for (const module of MODULES.filter((name) => existsSync(new URL(`modules/${name}/library.json`, root)))) {
    test(`${module}: library.json says what becomes of each part`, () => {
        for (const { name, parts } of JSON.parse(read(`modules/${module}/library.json`)).groups) {
            for (const part of parts) {
                assert.ok(["parameter", "options", "later", "out"].includes(part.state), `${name}, ${part.name}: the state is parameter, options, later or out`);
                if (part.state === "parameter") assert.ok(part.parameter, `${name}, ${part.name}: name the parameter`);
                if (part.state === "out") assert.ok(part.why, `${name}, ${part.name}: say why it stays out`);
            }
        }
    });
}

const ECHARTS = "modules/PowerShellUniversal.Component.ECharts";
const overview = JSON.parse(read(`${ECHARTS}/library.json`)).groups.flatMap((group) => group.parts);
const installed = existsSync(new URL(`${ECHARTS}/node_modules/echarts/package.json`, root));

test("ECharts: library.json names every -Type, and only parameters New-UDEChart has", () => {
    const source = read(`${ECHARTS}/Public/New-UDEChart.ps1`);
    const block = source.slice(source.indexOf("    param("));
    const types = /ValidateSet\(([^)]*)\)\]\s*\[string\]\$Type\b/.exec(source)[1].match(/\w+/g);
    const named = overview.map((part) => part.parameter ?? "").join(", ");
    const inType = overview.flatMap((part) => /^-Type (.+)$/.exec(part.parameter ?? "")?.[1].split(", ") ?? []);
    assert.deepEqual(types.filter((type) => !inType.includes(type)), []);
    assert.deepEqual(inType.filter((type) => !types.includes(type)), []);
    for (const [, name] of named.matchAll(/-([A-Z]\w+)/g)) assert.match(block, new RegExp(`\\$${name}\\b`), `-${name}`);
});

test("ECharts: library.json names every part of the installed library", { skip: !installed && "run npm ci in the module's folder" }, async () => {
    const parts = await Promise.all(["charts", "components", "features", "renderers"].map((file) => import(new URL(`${ECHARTS}/node_modules/echarts/${file}.js`, root))));
    const names = overview.map((part) => part.name);
    assert.deepEqual(parts.flatMap((part) => Object.keys(part)).filter((name) => !names.includes(name)), [], "a new version of the library brings these: say in library.json what becomes of them");
});
