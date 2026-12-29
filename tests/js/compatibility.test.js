// docs/compatibility.md names the versions the modules support. Each component module has a row with its lines of
// PowerShell Universal. Each module's manifest enforces the lowest PowerShell as PowerShellVersion, and the start
// page's Requirements name it too: all must say the same. A module raises its version with its next minor release, so
// the page may name one module with a version of its own: "7.6 or later for Pivot and 7.4 or later for the other modules".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../../", import.meta.url);

// the PowerShell row: its words, the version each named module needs, and the one all others need
function powershellRow() {
    const page = readFileSync(new URL("docs/compatibility.md", root), "utf8");
    const row = /^\| PowerShell \| ((?:\d+\.\d+ or later for \w+(?:, | and ))*)(\d+\.\d+) or later\b( for the other modules)?/m.exec(page);
    assert.ok(row, 'docs/compatibility.md has no row "| PowerShell | <version> or later"');
    const named = Object.fromEntries([...row[1].matchAll(/(\d+\.\d+) or later for (\w+)/g)].map(([, version, name]) => [`PowerShellUniversal.Component.${name}`, version]));
    return { words: row[0].slice("| PowerShell | ".length), named, others: row[2] };
}

test("the PowerShell versions on the compatibility page are the manifests' PowerShellVersion", () => {
    const { named, others } = powershellRow();
    const modules = readdirSync(new URL("modules/", root), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
    assert.ok(modules.length > 0, "no modules found");
    const versions = Object.fromEntries(modules.map((name) => {
        const manifest = readFileSync(new URL(`modules/${name}/${name}.psd1`, root), "utf8");
        return [name, /^\s*PowerShellVersion\s*=\s*'([^']+)'/m.exec(manifest)?.[1]];
    }));
    for (const name of Object.keys(named)) assert.ok(modules.includes(name), `docs/compatibility.md names ${name}, which is no module`);
    assert.deepEqual(versions, Object.fromEntries(modules.map((name) => [name, named[name] ?? others])), "raise the version in docs/compatibility.md and the manifest together");
});

test("the compatibility page has a row with PSU lines and tested versions for every component module", () => {
    const page = readFileSync(new URL("docs/compatibility.md", root), "utf8");
    const rows = [...page.matchAll(/^\| (\w+) \| (\d{4}\.\d.*?) \| (\d{4}\.\d+\.\d+.*?) \|$/gm)];
    const modules = readdirSync(new URL("modules/", root)).map((name) => /^PowerShellUniversal\.Component\.(\w+)$/.exec(name)?.[1]).filter(Boolean);
    assert.ok(modules.length > 0, "no modules found");
    assert.deepEqual(rows.map(([, name]) => name).sort(), modules.sort(), "docs/compatibility.md, PowerShell Universal: one row per component module");
    for (const [, name, lines, tested] of rows) {
        assert.deepEqual(tested.match(/\d{4}\.\d+(?=\.\d)/g), lines.match(/\d{4}\.\d+/g), `docs/compatibility.md, ${name}: a tested version for each supported line`);
    }
});

test("the start page's Requirements name the PowerShell versions of the compatibility page", () => {
    const { words } = powershellRow();
    const start = readFileSync(new URL("docs/index.md", root), "utf8");
    const requirements = start.slice(start.indexOf("\n## Requirements\n"), start.indexOf("\n## ", start.indexOf("\n## Requirements\n") + 1));
    assert.ok(requirements.replace(/\s+/g, " ").includes(`PowerShell ${words}`), `docs/index.md, Requirements: name PowerShell ${words}`);
});

// the pivotkit-server the Pester tests of New-UDPivotUserToken run against in CI (tests/pivotkit-server)
test("the compatibility page names the pivotkit-server tests/pivotkit-server pins", () => {
    const page = readFileSync(new URL("docs/compatibility.md", root), "utf8");
    const pinned = JSON.parse(readFileSync(new URL("tests/pivotkit-server/package.json", root), "utf8")).dependencies["pivotkit-server"];
    const documented = /^\| pivotkit-server\b[^|]*\|[^|]*\| pivotkit-server (\S+) \|/m.exec(page)?.[1];
    assert.ok(documented, 'docs/compatibility.md has no row "| pivotkit-server ... | ... | pivotkit-server <version> | ..."');
    assert.equal(documented, pinned, "raise the version in docs/compatibility.md and tests/pivotkit-server together");
});
