// A CHANGELOG entry says in one sentence what changed and links its issue or pull request; the issue
// holds the details (CONTRIBUTING.md). This test keeps new entries short: it checks the [Unreleased]
// section of every module, which the release pull request then moves under the version.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../../", import.meta.url);
/** Characters an entry may have, without its Markdown links' URLs. */
const MAX_ENTRY = 160;

/**
 * The entries of a CHANGELOG's [Unreleased] section, each joined to one line, link URLs removed.
 * @param {string} text
 * @returns {string[]}
 */
function unreleasedEntries(text) {
    const section = /^## \[Unreleased\][^\n]*\n([\s\S]*?)(?=^## \[|$(?![\s\S]))/m.exec(text)?.[1] ?? "";
    return section.split(/^(?=- )/m).filter((part) => part.startsWith("- ")).map((entry) =>
        // an entry ends at a blank line, the next heading or its first sub-item (a break's "Who is
        // affected" and "What to do", AGENTS.md)
        entry.split(/\n(?:\s*\n|#|\s+- )/)[0].replace(/\]\([^)]*\)/g, "]").replace(/\s+/g, " ").trim());
}

test("unreleasedEntries joins wrapped lines and drops link URLs", () => {
    const log = "# Changelog\n\n## [Unreleased]\n\n### Fixed\n\n- A fix\n  wrapped ([#1](https://example.com/1)).\n  - Who is affected: everyone.\n### Added\n\n## [1.0.0]\n\n- Old\n";
    assert.deepEqual(unreleasedEntries(log), ["- A fix wrapped ([#1])."]);
});

test(`every [Unreleased] CHANGELOG entry has at most ${MAX_ENTRY} characters without its links`, () => {
    const long = [];
    for (const folder of readdirSync(new URL("modules/", root))) {
        let text;
        try { text = readFileSync(new URL(`modules/${folder}/CHANGELOG.md`, root), "utf8"); } catch { continue; }
        for (const entry of unreleasedEntries(text)) {
            if (entry.length > MAX_ENTRY) long.push(`${folder} (${entry.length}): ${entry}`);
        }
    }
    assert.deepEqual(long, [], `at most ${MAX_ENTRY} characters without link URLs: one sentence and the issue link; the details go into the issue`);
});
