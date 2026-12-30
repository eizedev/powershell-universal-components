// The tag workflow (.github/workflows/tag.yml) names tags only for the newest commit of a merged release
// pull request. The scripts of its jobs run here with stand-ins for gh, git and pwsh; what the
// PowerShell script behind it answers is tested in tests/powershell/Get-ReleaseTag.Tests.ps1.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { stringsOf, workflow } from "./workflow.js";

const { on, permissions, jobs } = workflow("tag.yml");
const { check, tag } = jobs;
const SHA = "a".repeat(40);
const TAGS = "Module.Chart-v1.2.3\nModule.Chart.Demo-v1.0.1\n";

/** A pull request as GitHub's API names it, by default the merged one of Chart 1.2.3. */
const pull = (changed = {}) => ({ number: 7, merged_at: "2026-12-30T07:00:00Z", merge_commit_sha: SHA, base: { ref: "main" }, head: { ref: "release/chart-1.2.3", repo: { full_name: "o/r" } }, ...changed });
const from = (ref, repository = "o/r") => pull({ head: { ref, repo: { full_name: repository } } });

/** Runs the script. `named` is what Get-ReleaseTag.ps1 prints, null when it stops; without `pulls` GitHub does not answer. */
function run({ pulls, closed = pulls, named = TAGS }) {
    const dir = mkdtempSync(join(tmpdir(), "tag-workflow-"));
    try {
        const program = (name, text) => writeFileSync(join(dir, name), `#!/bin/bash\n${text}\n`, { mode: 0o755 });
        program("gh", `[ -n "$PULLS" ] && [ "$1 $2 $3" = "api -H X-GitHub-Api-Version: 2022-11-28" ] || exit 1
case "$4" in
  repos/o/r/commits/${SHA}/pulls) printf '%s' "$PULLS" ;;
  "repos/o/r/pulls?state=closed&base=main&sort=updated&direction=desc&per_page=100") printf '%s' "$CLOSED" ;;
  *) exit 1 ;;
esac`);
        program("git", `echo "git $*" >> "$CALLS"`);
        program("pwsh", `echo "pwsh $*" >> "$CALLS"; [ "$NAMED" != stop ] || exit 1; printf '%s' "$NAMED"`);
        const file = (name) => { writeFileSync(join(dir, name), ""); return join(dir, name); };
        const [output, calls] = [file("output"), file("calls")];
        const env = { PATH: `${dir}:${process.env.PATH}`, SHA, PULLS: pulls ? JSON.stringify(pulls) : "", CLOSED: JSON.stringify(closed ?? []), NAMED: named ?? "stop", CALLS: calls,
            GITHUB_REPOSITORY: "o/r", GITHUB_SERVER_URL: "https://github.example", GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: join(dir, "summary") };
        // as GitHub runs it: the shell of a step without `shell` has no pipefail
        const { status } = spawnSync("bash", ["-e", "-c", check.steps.at(-1).run], { encoding: "utf8", env });
        return { status, output: readFileSync(output, "utf8"), calls: readFileSync(calls, "utf8") };
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
}

const missing = ["bash", "jq"].find((name) => spawnSync(name, ["--version"]).status !== 0);
// CI's Linux runners have both, so it never skips there
const skip = !process.env.CI && missing && `${missing} is not installed`;

test("the tag workflow starts only where it is switched on, for a push to main that passed", () => {
    assert.deepEqual(on, { workflow_run: { workflows: [workflow("ci.yml").name], types: ["completed"], branches: ["main"] } });
    assert.deepEqual(check.if.split("&&").map((part) => part.trim()), [
        "vars.TAG_RELEASE_ENABLED == 'true'",
        "github.event.workflow_run.conclusion == 'success'",
        "github.event.workflow_run.event == 'push'",
        "github.event.workflow_run.head_repository.full_name == github.repository",
    ]);
});

test("only the second job of the tag workflow may write, and only with the token of the app", () => {
    assert.deepEqual(permissions, {});
    assert.deepEqual(check.permissions, { contents: "read", "pull-requests": "read" });
    assert.deepEqual(check.steps[0].with, { ref: "${{ github.event.workflow_run.head_sha }}", "persist-credentials": false, "fetch-depth": 0 });
    assert.ok(!stringsOf(check).some((text) => text.includes("secrets.")));
    assert.equal(tag.permissions, undefined);
    assert.equal(tag.environment, "release-tag");
    assert.equal(tag.if, "needs.check.outputs.tags != ''");
    const [again, app, set] = tag.steps;
    assert.deepEqual(check.outputs, { attempt: "${{ github.run_attempt }}", tags: "${{ steps.release.outputs.tags }}" });
    assert.equal(again.env.CHECKED, "${{ needs.check.outputs.attempt }}");
    assert.deepEqual(Object.keys(app.with), ["client-id", "private-key", "permission-contents"]);
    assert.equal(app.with["permission-contents"], "write");
    assert.equal(set.env.GH_TOKEN, "${{ steps.app.outputs.token }}");
    assert.equal(set.env.SHA, "${{ github.event.workflow_run.head_sha }}");
});

test("the tag workflow names the tags of the newest commit of a merged release", { skip }, () => {
    for (const branch of ["release/chart-1.2.3", "release/chart-1.2.3-again", "release/chart-1.2.3-again2"]) {
        const { status, output, calls } = run({ pulls: [from(branch)] });
        assert.deepEqual({ status, output }, { status: 0, output: "tags=Module.Chart-v1.2.3 Module.Chart.Demo-v1.0.1\n" }, branch);
        assert.match(calls, /^git fetch .+ https:\/\/github\.example\/o\/r\.git refs\/pull\/7\/head$/m);
        assert.ok(calls.includes(`-Commit ${SHA} -PullHead FETCH_HEAD -Branch ${branch}\n`), calls);
    }
    assert.deepEqual(run({ pulls: [pull()], named: "" }).output, "tags=\n", "tags that are there already");
});

test("the tag workflow leaves every other commit alone", { skip }, () => {
    const others = {
        "no pull request": [],
        "another branch": [from("fix/later")],
        "a fork's branch": [from("release/chart-1.2.3", "someone/r")],
        "an earlier commit of the release": [pull({ merge_commit_sha: "b".repeat(40) })],
        "a pull request that is not merged": [pull({ merged_at: null })],
        "a merge into another branch": [pull({ base: { ref: "next" } })],
    };
    for (const [name, pulls] of Object.entries(others)) assert.deepEqual(run({ pulls }), { status: 0, output: "", calls: "" }, name);
});

test("the tag workflow fails instead of guessing", { skip }, () => {
    const later = pull({ ...from("release/chart-1.2.3-again"), merged_at: "2026-12-30T09:00:00Z", merge_commit_sha: "c".repeat(40) });
    for (const [name, answers] of Object.entries({
        "GitHub does not answer": {},
        "a later pull request brought the release again": { pulls: [pull()], closed: [later, pull()] },
        "the script stops": { pulls: [pull()], named: null },
    })) {
        const { status, output } = run(answers);
        assert.deepEqual({ status, output }, { status: 1, output: "" }, name);
    }
    for (const ref of ["release/Module.Chart-1.2.3-again", "release/Chart-1.2.3-again", "release/chart-1.2.3"])
        assert.equal(run({ pulls: [pull()], closed: [{ ...later, head: from(ref).head }, pull()] }).status, 1, ref);
    const full = from("release/Module.Chart-1.2.3");
    assert.equal(run({ pulls: [full], closed: [later, full] }).status, 1, "the module in full first");
    const again = from("release/chart-1.2.3-again");
    assert.equal(run({ pulls: [again], closed: [{ ...later, head: from("release/chart-1.2.3-again2").head }, again] }).status, 1, "a third attempt after the second");
    assert.equal(run({ pulls: [pull()], closed: [{ ...later, merged_at: null }, pull()] }).status, 0, "a second attempt that is not merged");
    assert.equal(run({ pulls: [pull()], closed: [{ ...later, head: from("release/chart-1.2.3-again", "someone/r").head }, pull()] }).status, 0, "a fork's branch of that name");
    for (const ref of ["release/chart-1.2.30", "release/pivot-1.2.3", "release/flowchart-1.2.3"])
        assert.equal(run({ pulls: [pull()], closed: [{ ...later, head: from(ref).head }, pull()] }).status, 0, `another release: ${ref}`);
});

test("the tag workflow sets each tag on the release commit, and only in the attempt that checked it", { skip }, () => {
    const dir = mkdtempSync(join(tmpdir(), "tag-workflow-"));
    try {
        const calls = join(dir, "calls");
        writeFileSync(join(dir, "gh"), `#!/bin/bash\necho "$*" >> "$CALLS"\n[[ "$*" != *"$REFUSED"* ]]\n`, { mode: 0o755 });
        const env = { PATH: `${dir}:${process.env.PATH}`, SHA, CALLS: calls, TAGS: "A-v1.0.0 B-v2.0.0", GITHUB_REPOSITORY: "o/r", GITHUB_STEP_SUMMARY: join(dir, "summary"), GITHUB_RUN_ATTEMPT: "2" };
        const status = (step, more) => spawnSync("bash", ["-e", "-c", step.run], { env: { ...env, ...more } }).status;
        const [again, , set] = tag.steps;
        assert.equal(status(again, { CHECKED: "2" }), 0);
        assert.equal(status(again, { CHECKED: "1" }), 1);
        assert.equal(status(set, { REFUSED: "none" }), 0);
        const call = (name) => `api repos/o/r/git/refs -f ref=refs/tags/${name} -f sha=${SHA} --silent\n`;
        assert.equal(readFileSync(calls, "utf8"), call("A-v1.0.0") + call("B-v2.0.0"));
        assert.equal(status(set, { REFUSED: "A-v1.0.0" }), 1);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});
