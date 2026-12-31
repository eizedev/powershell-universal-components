// build/audit.js: what is audited, what counts as a finding, and that no answer is not taken for none
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { findingsIn, foldersOf, issueText } from "../../build/audit.js";

const advisory = (name, severity, id) => ({ name, severity, title: `${name}: weak | here`, url: `https://github.com/advisories/${id}`, range: "<2.0.0" });
const answer = (vulnerabilities) => JSON.stringify({ auditReportVersion: 2, vulnerabilities, metadata: {} });

test("a pull request audits the folders whose packages it changes and the modules it releases, each once", () => {
    const released = "@@ -1,2 +1,4 @@\n ## [Unreleased]\n \n+## [1.1.0] - 2026-12-31\n+";
    assert.deepEqual(foldersOf([
        "package.json", "docs/site/package-lock.json", "modules/A.B/package.json", "modules/A.B/package-lock.json", "modules/C.D/CHANGELOG.md",
        "modules/E/Components/index.jsx", "modules/E/README.md", "modules/E/examples/data.psd1", "modules/E/Build.psd1", "tests/js/my-package.json",
    ], () => released), [".", "docs/site", "modules/A.B", "modules/C.D"]);
    assert.deepEqual(foldersOf(["README.md", "CHANGELOG.md", "modules/A/A.psd1"], () => released), []);
    // an entry under Unreleased releases nothing
    assert.deepEqual(foldersOf(["modules/C.D/CHANGELOG.md"], () => "+- A new command.\n ## [1.0.0] - 2026-12-01"), []);
});

test("a finding is an advisory of level high or critical, once, under the package it is in", () => {
    const found = findingsIn(answer({
        ws: { severity: "high", via: [advisory("ws", "high", "GHSA-1"), advisory("ws", "moderate", "GHSA-2")] },
        // weak only through ws: named by ws itself
        client: { severity: "high", via: ["ws"] },
        other: { severity: "critical", via: [advisory("other", "critical", "GHSA-3"), advisory("ws", "high", "GHSA-1")] },
        small: { severity: "low", via: [advisory("small", "low", "GHSA-4")] },
    }));
    assert.deepEqual(found.map(({ name, url }) => [name, url.split("/").at(-1)]), [["ws", "GHSA-1"], ["other", "GHSA-3"]]);
    assert.deepEqual(findingsIn(answer({})), []);
});

test("an answer without a result is an error, not a clean lock file", () => {
    assert.throws(() => findingsIn(JSON.stringify({ message: "request failed", error: { summary: "" } })), /request failed/);
    assert.throws(() => findingsIn(JSON.stringify({ error: { code: "ENOLOCK", summary: "needs a lock file" } })), /needs a lock file/);
    assert.throws(() => findingsIn(""));
});

test("the issue names each package to update once with its folder, no weakness, and is empty without one", () => {
    const text = issueText([{ folder: "modules/A", findings: [advisory("ws", "high", "GHSA-1"), advisory("ws", "high", "GHSA-2")] }, { folder: ".", findings: [] }]);
    assert.equal(text.split("| `modules/A` | `ws` |").length, 2);
    assert.doesNotMatch(text, /GHSA|weak \| here/);
    assert.equal(issueText([{ folder: ".", findings: [] }]), "");
});

// The script itself, in a small repository with a stand-in for npm: it answers with the file answer.json in
// the folder it is asked about, and with an error where there is none
test("a finding or a missing answer ends the script with an error, only for the folders it is asked about", { skip: process.platform === "win32" && "the stand-in for npm is a shell script" }, () => {
    const repo = mkdtempSync(join(tmpdir(), "audit-"));
    const write = (files) => {
        for (const [file, text] of Object.entries(files)) {
            mkdirSync(dirname(join(repo, file)), { recursive: true });
            writeFileSync(join(repo, file), text, { mode: 0o755 });
        }
    };
    const git = (...args) => execFileSync("git", ["-c", "user.name=test", "-c", "user.email=test@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd: repo });
    const commit = (files) => { write(files); git("add", "-A"); git("commit", "-qm", "test"); };
    const run = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL("../../build/audit.js", import.meta.url)), ...args],
        { cwd: repo, encoding: "utf8", env: { ...process.env, PATH: `${join(repo, "bin")}${delimiter}${process.env.PATH}` } });
    const weak = answer({ ws: { severity: "high", via: [advisory("ws", "high", "GHSA-1")] } });
    try {
        git("init", "-q");
        commit({
            "bin/npm": '#!/bin/sh\nfor folder; do :; done\ncat "$folder/answer.json" 2>/dev/null || echo \'{"message":"no answer"}\'\n',
            "modules/Weak/package-lock.json": "{}", "modules/Weak/answer.json": weak, "modules/Weak/CHANGELOG.md": "## [Unreleased]\n",
            "modules/Clean/package-lock.json": "{}", "modules/Clean/answer.json": answer({}),
            "modules/Demo/Demo.psd1": "", "modules/NoLock/NoLock.psd1": "", "modules/NoLock/package.json": "{}",
        });
        assert.equal(run("modules/Weak").status, 1);
        assert.equal(run("modules/Clean").status, 0);
        assert.equal(run("modules/Demo").status, 0, "a demo module has no packages");
        for (const wrong of [["modules/Typo"], ["modules/NoLock"], ["--al"], []]) assert.equal(run(...wrong).status, 1, `passed: ${wrong}`);

        commit({ "README.md": "text" });
        assert.equal(run("--changed").status, 0, "a weakness elsewhere stops a change of the docs");
        commit({ "modules/Weak/CHANGELOG.md": "## [Unreleased]\n\n## [1.1.0] - 2026-12-31\n" });
        assert.equal(run("--changed").status, 1, "a release of the module passes");

        const issue = join(repo, "issue.md");
        assert.equal(run("--all", "--issue", issue).status, 0);
        assert.match(readFileSync(issue, "utf8"), /modules\/Weak/);
        rmSync(issue);
        commit({ "a/package-lock.json": "{}" });
        const silent = run("--all", "--issue", issue);
        assert.equal(silent.status, 1);
        assert.match(silent.stdout, /modules\/Weak: \n {2}high: ws/, "a lock file without an answer hides the others");
        assert.equal(existsSync(issue), false, "the issue is written although a lock file was not read");
    } finally {
        rmSync(repo, { recursive: true, force: true });
    }
});
