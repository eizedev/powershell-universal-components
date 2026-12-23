// The issue forms and discussion templates of .github, read as YAML: each asks for the module and
// offers every module of modules/, so a new module is not forgotten in one of them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { parse } from "yaml";

const root = new URL("../../", import.meta.url);
const PREFIX = "PowerShellUniversal.Component.";

/** The component modules by their short name; a showcase app (`.Demo`) belongs to its module. */
const modules = readdirSync(new URL("modules/", root), { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name.startsWith(PREFIX) && !entry.name.endsWith(".Demo"))
    .map((entry) => entry.name.replace(PREFIX, ""));

const forms = [".github/ISSUE_TEMPLATE/", ".github/DISCUSSION_TEMPLATE/"]
    .flatMap((dir) => readdirSync(new URL(dir, root)).map((name) => dir + name))
    .filter((path) => path.endsWith(".yml") && !path.endsWith("/config.yml"));

for (const path of forms) {
    test(`${path} offers every module as a choice`, () => {
        const form = parse(readFileSync(new URL(path, root), "utf8"));
        const options = form.body.find((field) => field.id === "module")?.attributes.options ?? [];
        assert.deepEqual([...modules, "Several or the site"].filter((name) => !options.includes(name)), []);
    });
}
