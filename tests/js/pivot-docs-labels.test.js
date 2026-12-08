// Every bold term in docs/pivot/*.md that names a control of the report is a text of the installed
// pivotkit-react (LABELS.en of pivotkit-react/labels), so the pages follow a renamed menu entry in the
// pull request that raises the pin (#316, after #305). It uses the pivot module's packages: it runs
// after `npm ci` in modules/PowerShellUniversal.Component.Pivot and is skipped without it (CI's
// unit-test job installs the root only; the pivot module's build job runs this file after its npm ci).
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const docsDir = new URL("../../docs/pivot/", import.meta.url);
const moduleDir = new URL("../../modules/PowerShellUniversal.Component.Pivot/", import.meta.url);
const installed = existsSync(new URL("node_modules/pivotkit-react/package.json", moduleDir));
const skip = installed ? false : "the pivot module's packages are not installed (npm ci in its folder)";

// Bold terms that are no text of pivotkit-react, by reason. Each must still be in the docs and must
// not be a label (then it needs no exception).
const NOT_PIVOTKIT = {
    "a control of the demo app, not of pivotkit": ["Live data", "Language", "Download Excel workbook", "Download HTML report"],
    "a text of pivotkit-react's help, which it does not export": ["All questions", "Show me", "Read more in the docs", "Documentation"],
    "a name in PSU or its identity provider, not in the report": ["Integrated", "PowerShell 7", "Client Type", "Confidential", "Client ID", "Client Secret"],
    "the pivot module's own panel (Components/AdminPanel.jsx), which has no label": ["admin panel"],
    "the lead-in of a list item, not a control": [
        "These pages", "Drill-down", "Height", "Zones open or folded", "Light and dark", "Several reports on one page",
        "Where", "Names", "Saving a name that exists", "Several reports", "Writes", "Limits", "Errors of the server",
        "Several PSU nodes", "The browser.", "The PowerShell process of the page.", "PSU's server process.", "The address bar.",
    ],
    "a term the page defines": ["template", "view", "sessionStorage"],
};
const EXCEPTIONS = new Set(Object.values(NOT_PIVOTKIT).flat());
// a bold with a link or inline code emphasises prose; no label has either, so such bold text is not checked
const PROSE = /\]\(|`/;

/**
 * The bold terms of a Markdown page, whitespace collapsed, with their 1-based line; code fences skipped.
 * @param {string} text
 * @returns {{ term: string, line: number }[]}
 */
function boldTerms(text) {
    const blanked = text.replace(/^(`{3,}|~{3,})[\s\S]*?^\1/gm, (fence) => fence.replace(/[^\n]/g, " "));
    return [...blanked.matchAll(/\*\*(.+?)\*\*/gs)].map((m) => ({
        term: m[1].replace(/\s+/g, " ").trim(),
        line: blanked.slice(0, m.index).split("\n").length,
    }));
}

/**
 * The texts the docs may name: every string of LABELS.en; also with each {placeholder} written "…"
 * ("Only {value}" as "Only …") and without a trailing file type ("Download view (.pivotkit.json)" as
 * "Download view"). Exact matches only, so a renamed label fails. The pool is every string of LABELS.en,
 * not only menu entries, so a short word such as "Name" can match an unrelated text.
 * @param {object} labels
 */
function labelTexts(labels) {
    const texts = new Set();
    const walk = (node) => {
        for (const value of Object.values(node)) {
            if (value && typeof value === "object") walk(value);
            else if (typeof value === "string") {
                const shown = value.replace(/\{[^}]+\}/g, "…");
                texts.add(value).add(shown).add(shown.replace(/ \(\.[\w.]+\)$/, ""));
            }
        }
    };
    walk(labels);
    return texts;
}

async function installedLabels() {
    const require = createRequire(new URL("package.json", moduleDir));
    const { LABELS } = await import(pathToFileURL(require.resolve("pivotkit-react/labels")).href);
    return labelTexts(LABELS.en);
}

const pages = readdirSync(docsDir).filter((name) => name.endsWith(".md")).sort()
    .map((name) => ({ name, terms: boldTerms(readFileSync(new URL(name, docsDir), "utf8")) }));

test("every bold UI label in docs/pivot is a text of the installed pivotkit-react", { skip }, async () => {
    const texts = await installedLabels();
    // "Views, Copy view as JSON": a path through the menus, each step a label; which menu holds an
    // entry is not checked
    const isLabel = (term) => texts.has(term) || term.split(", ").every((step) => texts.has(step));
    const checked = [];
    const missing = [];
    for (const { name, terms } of pages) {
        for (const { term, line } of terms) {
            if (EXCEPTIONS.has(term) || PROSE.test(term)) continue;
            (isLabel(term) ? checked : missing).push(`docs/pivot/${name}:${line} "${term}"`);
        }
    }
    assert.deepEqual(missing, [], "not a text of the installed pivotkit-react: use its current label, or add a non-UI term to NOT_PIVOTKIT with its reason");
    // a regular expression that finds nothing must not pass
    assert.ok(checked.length >= 40, `only ${checked.length} labels checked`);
});

test("each exception is in docs/pivot and is no label of pivotkit-react", { skip }, async () => {
    const texts = await installedLabels();
    const used = new Set(pages.flatMap(({ terms }) => terms.map(({ term }) => term)));
    for (const term of EXCEPTIONS) {
        assert.ok(used.has(term), `"${term}" is no longer bold in docs/pivot: remove it from NOT_PIVOTKIT`);
        assert.ok(!texts.has(term), `"${term}" is a label of pivotkit-react: remove it from NOT_PIVOTKIT`);
    }
});
