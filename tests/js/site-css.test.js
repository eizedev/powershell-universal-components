// The documentation site reads the stylesheets of the pivot report, Perspective, the event calendar and
// the survey form as plain text (type "asset/source" in docs/site/webpack.config.cjs), for charts.jsx to put into the page.
// That text is the file as it is: webpack resolves no @import and no url() in it and reports no error, so
// the page would miss what they load. A data: URL loads nothing. This test reads the files that rule
// covers and fails on the others.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const require = createRequire(import.meta.url);
const pivotModule = path.join(root, "modules", "PowerShellUniversal.Component.Pivot");
const installed = existsSync(path.join(pivotModule, "node_modules", "pivotkit-react"));

/** The .css files below a folder, without nested node_modules; a .css file is itself. */
function cssFiles(dir) {
    if (dir.endsWith(".css")) return [dir];
    return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) return entry.name === "node_modules" ? [] : cssFiles(full);
        return entry.name.endsWith(".css") ? [full] : [];
    });
}

test("the site's stylesheets read as text have no @import or url() other than data:, which asset/source leaves unresolved", { skip: installed ? false : "the pivot module's packages are not installed" }, () => {
    const config = require(path.join(root, "docs", "site", "webpack.config.cjs"));
    const cssRule = config.module.rules.find((rule) => String(rule.test) === String(/\.css$/));
    const textRule = cssRule.oneOf.find((rule) => rule.type === "asset/source");
    assert.ok(textRule, "docs/site/webpack.config.cjs has a .css rule of type asset/source");
    // a module whose packages are not installed has no files to check
    const files = textRule.include.filter((dir) => existsSync(dir)).flatMap(cssFiles);
    // the stylesheet src/pivot.js imports, resolved as webpack does from the pivot module's packages
    const pivotkitStyles = createRequire(path.join(pivotModule, "package.json")).resolve("pivotkit-react/styles.css");
    assert.ok(files.includes(pivotkitStyles), `the rule covers ${path.relative(root, pivotkitStyles)}`);
    for (const file of files) {
        const css = readFileSync(file, "utf8");
        assert.doesNotMatch(css, /@import\b|\burl\(\s*(?!["']?data:)/i, `${path.relative(root, file)} has an @import or a url() other than data:`);
    }
});
