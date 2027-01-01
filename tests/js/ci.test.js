// The GitHub workflows (.github/workflows), read as YAML (tests/js/workflow.js): which jobs run which
// steps in which order, on which events, with which permissions and secrets. A comment, a reordered
// key or another quoting style changes nothing; a step's `run` is text, read line by line.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GUARD_NAMES } from "../../build/growth.js";
import { commandsOf, stringsOf, workflow, workflowFiles } from "./workflow.js";

const root = new URL("../../", import.meta.url);

/** A job of a workflow; fails when the workflow has none of that name. */
function jobOf(file, name) {
    const job = workflow(file).jobs?.[name];
    assert.ok(job, `${file} has no job ${name}`);
    return job;
}

/** The index of the first step whose `run` has a command that starts with `command`. */
const stepRunning = (steps, command) => steps.findIndex((step) => commandsOf(step).some((line) => line.startsWith(command)));

// The browser tests run in Playwright's container image: its browsers belong to one Playwright
// version, which must be the version of @playwright/test the tests are run with
test("the Playwright container image matches @playwright/test in package-lock.json", () => {
    const lock = JSON.parse(readFileSync(new URL("package-lock.json", root), "utf8"));
    const locked = lock.packages["node_modules/@playwright/test"].version;
    // every mention in any value: a job's container (as an object or a string), a service, a docker run
    const images = workflowFiles().flatMap((file) => stringsOf(workflow(file)).flatMap((text) => text.match(/mcr\.microsoft\.com\/playwright:\S+/g) ?? []));
    assert.ok(images.length > 0, "no job runs in the Playwright image");
    for (const image of images) {
        // the digest pins the image's content; a new tag needs its own digest
        const m = /^mcr\.microsoft\.com\/playwright:v([0-9][^-@\s]*)[^@\s]*@sha256:[0-9a-f]{64}$/.exec(image);
        assert.ok(m, `${image}: pin the image by tag and digest (@sha256:...)`);
        assert.equal(m[1], locked, `a workflow uses the Playwright image v${m[1]}, package-lock.json has @playwright/test ${locked}: raise both together`);
    }
});

test("the build job's matrix names every module in modules/", () => {
    const listed = [...jobOf("ci.yml", "build").strategy.matrix.module].sort();
    const folders = readdirSync(new URL("modules/", root), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
    assert.deepEqual(listed, folders, "add the module to the build matrix in ci.yml");
});

// one step per growth guard, so a failing guard names itself in the run's step list
test("CI runs every growth guard in a step of its own", () => {
    const commands = jobOf("ci.yml", "javascript").steps.map((step) => commandsOf(step));
    for (const name of GUARD_NAMES) {
        assert.ok(commands.some((lines) => lines.length === 1 && lines[0] === `node build/growth.js ${name}`), `ci.yml runs no step "node build/growth.js ${name}"`);
    }
});

// lint and unit tests each have a step of their own after the install, and a failing one does
// not hide the result of the next
test("CI installs without scripts, then lints and tests in steps of their own", () => {
    const steps = jobOf("ci.yml", "javascript").steps;
    const install = stepRunning(steps, "npm ci ");
    assert.ok(install !== -1, "the javascript job does not run npm ci");
    assert.match(commandsOf(steps[install])[0], /\s--ignore-scripts(\s|$)/, "npm ci runs install scripts");
    for (const command of ["npm run lint", "npm test"]) {
        const at = stepRunning(steps, command);
        assert.ok(at > install, `the javascript job does not run ${command} after the install`);
        assert.deepEqual(commandsOf(steps[at]), [command], `${command} has a step of its own`);
    }
    assert.equal(steps[stepRunning(steps, "npm test")].if, "${{ !cancelled() }}", "the step of npm test is skipped when an earlier step failed");
});

// A known weakness holds up what it belongs to and nothing else (build/audit.js)
test("a pull request audits the packages it changes, a release its module, and a daily run every lock file", () => {
    const { steps } = jobOf("ci.yml", "javascript");
    const audit = steps[stepRunning(steps, "node build/audit.js")];
    assert.deepEqual(commandsOf(audit), ["node build/audit.js --changed"]);
    assert.equal(audit.if, "${{ !cancelled() && github.event_name == 'pull_request' }}");
    assert.equal(steps.find((step) => step.uses?.startsWith("actions/checkout@")).with["fetch-depth"], 2, "without its first parent, the audit cannot tell what the pull request changes");

    const release = jobOf("release.yml", "prepare").steps;
    const module = release[stepRunning(release, "node build/audit.js")];
    assert.deepEqual(commandsOf(module), ['node build/audit.js "modules/$MODULE"']);
    assert.equal(module.env.MODULE, "${{ steps.tag.outputs.module }}");
    assert.equal(module.if, undefined, "the release can skip the audit");
    assert.equal(module["continue-on-error"], undefined, "the release goes on with a known weakness");

    assert.equal(workflow("audit.yml").on.schedule.length, 1);
    const daily = jobOf("audit.yml", "audit");
    assert.deepEqual(daily.permissions, { contents: "read", issues: "write" });
    assert.ok(stepRunning(daily.steps, "node build/audit.js --all --issue ") !== -1, "the daily run does not audit every lock file");
});

// One issue: opened, kept current, closed. Run with a stand-in for gh that writes down what it is asked
test("the daily audit keeps one issue: it opens it, brings it up to date and closes it", () => {
    const { steps } = jobOf("audit.yml", "audit");
    const step = steps[stepRunning(steps, 'text="$RUNNER_TEMP/issue.md"')];
    const calls = (text, open) => {
        const folder = mkdtempSync(join(tmpdir(), "audit-"));
        try {
            writeFileSync(join(folder, "issue.md"), text);
            writeFileSync(join(folder, "gh"), `#!/bin/sh\ncase "$*" in *"list --state open --author github-actions[bot] "*) echo "${open}";; *) echo "$*" >> "${folder}/calls";; esac\n`, { mode: 0o755 });
            writeFileSync(join(folder, "calls"), "");
            const run = spawnSync("bash", ["-e", "-c", step.run], { encoding: "utf8", env: { PATH: `${folder}:${process.env.PATH}`, RUNNER_TEMP: folder, TITLE: step.env.TITLE } });
            assert.equal(run.status, 0, run.stderr);
            return readFileSync(join(folder, "calls"), "utf8").replaceAll(folder, "").trim();
        } finally {
            rmSync(folder, { recursive: true, force: true });
        }
    };
    assert.equal(calls("found", ""), "issue create --title Packages to update --label dependencies --body-file /issue.md");
    assert.equal(calls("found", "12"), "issue edit 12 --body-file /issue.md");
    assert.equal(calls("", "12"), "issue close 12");
    assert.equal(calls("", ""), "");
});

// a newer push replaces the run of a pull request; a run of main always finishes, because a release
// needs the green run of its tagged commit
test("CI cancels outdated runs of a pull request, never a run of main", () => {
    const ci = workflow("ci.yml");
    // GitHub keeps one waiting run per group and cancels an older waiting one, also without
    // cancel-in-progress: a push to main gets a group of its own, its commit
    assert.equal(ci.concurrency?.group, "ci-${{ github.event_name == 'pull_request' && github.ref || github.sha }}");
    assert.equal(ci.concurrency?.["cancel-in-progress"], true);
    assert.deepEqual(ci.on.push?.branches, ["main"], "ci.yml does not run on a push to main, so a release finds no CI run");
});

// A Dependabot pull request takes no runner before a maintainer read the update and added the label
// run-ci. Only that label event starts the jobs, so a commit pushed later waits for the label again.
// Any other label event of a pull request runs everything too: its skipped jobs would replace the
// results of the run before
test("a Dependabot pull request runs CI only when the label run-ci is added", () => {
    const rule = "github.event_name != 'pull_request' || github.event.pull_request.user.login != 'dependabot[bot]' || (github.event.action == 'labeled' && github.event.label.name == 'run-ci')";
    const files = workflowFiles().filter((file) => "pull_request" in (workflow(file).on ?? {}));
    assert.deepEqual([...files].sort(), ["ci.yml", "docs.yml"], "a workflow that runs on pull requests needs the condition, and a check here");
    for (const file of files)
        assert.deepEqual(workflow(file).on.pull_request.types, ["opened", "synchronize", "reopened", "labeled"], `${file}: GitHub's default events and the label`);
    assert.equal(jobOf("ci.yml", "gate").if, rule);
    assert.equal(jobOf("docs.yml", "build").if, rule);
    const { jobs } = workflow("ci.yml");
    const waits = (name) => name === "gate" || [jobs[name].needs ?? []].flat().some(waits);
    assert.deepEqual(Object.keys(jobs).filter((name) => !waits(name)), [], "a job of ci.yml does not wait for gate");
    const always = Object.keys(jobs).filter((name) => /always\(\)|cancelled\(\)|failure\(\)/.test(jobs[name].if ?? ""));
    assert.deepEqual(always, ["done"], "a job of ci.yml runs although gate was skipped");
});

const FILES_CALL = ["api", "repos/o/r/pulls/1/files", "--paginate", "--jq", ".[] | .filename, (.previous_filename // empty)"];

/**
 * What the step of the job changes answers. A stand-in for gh prints `files`, or fails without them. It
 * also fails unless it is asked for every page of the pull request's files, with a renamed file's old name.
 */
function browserNeeded(files, { pr = "1", changed = "5" } = {}) {
    const dir = mkdtempSync(join(tmpdir(), "ci-changes-"));
    try {
        writeFileSync(join(dir, "args"), FILES_CALL.join("\n") + "\n");
        writeFileSync(join(dir, "files"), (files ?? []).join("\n"));
        writeFileSync(join(dir, "gh"), `#!/bin/sh\nprintf '%s\\n' "$@" | cmp -s - "${dir}/args" || exit 1\n${files ? `cat "${dir}/files"` : "exit 1"}\n`, { mode: 0o755 });
        const [step] = jobOf("ci.yml", "changes").steps;
        const output = join(dir, "output");
        const env = { PATH: `${dir}:${process.env.PATH}`, PR: pr, CHANGED: changed, NOT_ON_SITE: step.env.NOT_ON_SITE, GITHUB_REPOSITORY: "o/r", GITHUB_OUTPUT: output };
        assert.equal(spawnSync("bash", ["-e", "-c", step.run], { encoding: "utf8", env }).status, 0);
        return readFileSync(output, "utf8").trim();
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
}

test("a pull request skips the browser tests only when it changes nothing but Markdown outside the site", () => {
    const text = ["AGENTS.md", "SECURITY.md", ".github/PULL_REQUEST_TEMPLATE.md", "modules/PowerShellUniversal.Component.Gantt/README.md", "modules/PowerShellUniversal.Component.Gantt/CHANGELOG.md"];
    assert.equal(browserNeeded(text), "browser=false");
    for (const file of ["docs/index.md", "docs/gantt/index.md", "docs/site/src/charts.jsx", "shared/js/address.js", "modules/PowerShellUniversal.Component.Gantt/Components/gantt.jsx", "modules/PowerShellUniversal.Component.Gantt/examples/notes.md", ".github/workflows/ci.yml", "package-lock.json", "zensical.toml", "LICENSE"])
        assert.equal(browserNeeded([...text, file]), "browser=true", file);
    assert.equal(browserNeeded([]), "browser=true", "no file named");
    assert.equal(browserNeeded(undefined), "browser=true", "the list of files cannot be read");
    assert.equal(browserNeeded(text, { changed: "3001" }), "browser=true", "more files than GitHub lists");
    const changes = jobOf("ci.yml", "changes");
    assert.equal(changes.steps[0].env.PR, "${{ github.event.pull_request.number }}");
    assert.equal(changes.steps[0].env.CHANGED, "${{ github.event.pull_request.changed_files }}");
    assert.equal(changes.steps[0].env.BEFORE, "${{ github.event.before }}");
    assert.deepEqual(changes.outputs, { browser: `\${{ steps.${changes.steps[0].id}.outputs.browser }}` });
    assert.deepEqual(changes.permissions, { actions: "read", contents: "read", "pull-requests": "read" });
    const { jobs } = workflow("ci.yml");
    const conditional = Object.keys(jobs).filter((name) => /needs\.changes/.test(jobs[name].if ?? ""));
    assert.deepEqual(conditional, ["site"], "another job than site, and browser that needs it, can be skipped");
    assert.equal(jobs.site.if, "needs.changes.outputs.browser == 'true'");
    assert.deepEqual([jobs.browser.needs].flat(), ["site"]);
});

// gh has jq built in; the stand-in below needs the program. CI's Linux runners have it, so it never skips there
const noJq = !process.env.CI && spawnSync("jq", ["--version"]).status !== 0 && "jq is not installed";

/**
 * What the step of the job changes answers on a push to main, with GitHub's answers for the newest green run
 * and for the comparison with it (null: the call fails), and `merged`: the answers about its pull request.
 */
function browserNeededOnMain(runs, comparison, merged = {}) {
    const dir = mkdtempSync(join(tmpdir(), "ci-changes-"));
    try {
        writeFileSync(join(dir, "gh"), `#!/bin/sh
case "$2" in
  "repos/o/r/actions/workflows/ci.yml/runs?branch=main&event=push&status=success&per_page=1") answer=$RUNS ;;
  repos/o/r/compare/green...head) answer=$COMPARISON ;;
  repos/o/r/commits/head/pulls) answer=$PULLS ;;
  repos/o/r/git/commits/head) answer=$MAIN_TREE ;;
  repos/o/r/git/commits/proposed) answer=$PULL_TREE ;;
  "repos/o/r/actions/workflows/ci.yml/runs?event=pull_request&head_sha=proposed&status=completed&per_page=1") answer=$PULL_RUNS ;;
  repos/o/r/compare/before...proposed) answer=$BASE ;;
  "repos/o/r/actions/runs/7/jobs?per_page=100") answer=$PULL_JOBS ;;
  *) exit 1 ;;
esac
[ -n "$answer" ] || exit 1
printf '%s' "$answer" | jq -r "$4"
`, { mode: 0o755 });
        const [step] = jobOf("ci.yml", "changes").steps;
        const output = join(dir, "output");
        const env = { PATH: `${dir}:${process.env.PATH}`, PR: merged.PR ?? "", CHANGED: "", NOT_ON_SITE: step.env.NOT_ON_SITE, GITHUB_REPOSITORY: "o/r", GITHUB_SHA: "head", BEFORE: "before", GITHUB_OUTPUT: output,
            RUNS: runs ? JSON.stringify(runs) : "", COMPARISON: comparison ? JSON.stringify(comparison) : "",
            ...Object.fromEntries(Object.entries(merged).filter(([name]) => name !== "PR").map(([name, answer]) => [name, answer ? JSON.stringify(answer) : ""])) };
        const done = spawnSync("bash", ["-e", "-c", step.run], { encoding: "utf8", env });
        assert.equal(done.status, 0, done.stderr);
        return readFileSync(output, "utf8").trim();
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
}

test("a push to main skips the browser tests when its pull request passed them with the same files", { skip: noJq }, () => {
    const green = { workflow_runs: [{ head_sha: "green" }] };
    const code = { status: "ahead", files: [{ filename: "shared/js/address.js" }] };
    const same = {
        PULLS: [{ merge_commit_sha: "other", head: { sha: "wrong" } }, { merge_commit_sha: "head", head: { sha: "proposed" } }],
        MAIN_TREE: { tree: { sha: "t1" } },
        PULL_TREE: { tree: { sha: "t1" } },
        BASE: { status: "ahead" },
        PULL_RUNS: { workflow_runs: [{ id: 7, conclusion: "success" }] },
        PULL_JOBS: { jobs: [{ name: "gate", conclusion: "success" }, { name: "Browser tests (1 of 2)", conclusion: "success" }, { name: "Browser tests (2 of 2)", conclusion: "success" }] },
    };
    assert.equal(browserNeededOnMain(green, code, same), "browser=false");
    for (const [why, change] of [
        ["main moved on before the merge", { MAIN_TREE: { tree: { sha: "t2" } } }],
        ["the push came from no pull request", { PULLS: [] }],
        ["only another pull request holds the commit", { PULLS: [{ merge_commit_sha: "other", head: { sha: "proposed" } }] }],
        ["its run tested the branch together with a change main no longer has", { BASE: { status: "diverged" } }],
        ["its branch lacked a commit of main", { BASE: { status: "behind" } }],
        ["the pull request has no run", { PULL_RUNS: { workflow_runs: [] } }],
        ["its newest run failed", { PULL_RUNS: { workflow_runs: [{ id: 7, conclusion: "failure" }] } }],
        ["its green run skipped the browser tests", { PULL_JOBS: { jobs: [{ name: "Browser tests", conclusion: "skipped" }] } }],
        ["its green run had no browser tests", { PULL_JOBS: { jobs: [{ name: "gate", conclusion: "success" }] } }],
        ["one part did not pass", { PULL_JOBS: { jobs: [{ name: "Browser tests (1 of 2)", conclusion: "success" }, { name: "Browser tests (2 of 2)", conclusion: "failure" }] } }],
        ["it is a pull request's run", { PR: "1" }],
        ...Object.keys(same).map((name) => [`${name} cannot be read`, { [name]: null }]),
    ])
        assert.equal(browserNeededOnMain(green, code, { ...same, ...change }), "browser=true", why);
});

// The commit before may be untested (its run failed, was cancelled or still runs), so the step compares
// with the newest green run: a release takes a green run of its commit as proof
test("a push to main skips the browser tests only when nothing else changed since the last green run", { skip: noJq }, () => {
    const green = { workflow_runs: [{ head_sha: "green" }] };
    const since = (...files) => ({ status: "ahead", files });
    assert.equal(browserNeededOnMain(green, since({ filename: "AGENTS.md" }, { filename: "SECURITY.md" })), "browser=false");
    for (const [why, runs, comparison] of [
        ["code came in since, with an earlier push", green, since({ filename: "AGENTS.md" }, { filename: "shared/js/address.js" })],
        ["a page of the site", green, since({ filename: "docs/index.md" })],
        ["a file moved off the site", green, since({ filename: "NOTES.md", previous_filename: "docs/notes.md" })],
        ["the list may be cut", green, since(...Array.from({ length: 300 }, (_, i) => ({ filename: `N${i}.md` })))],
        ["main was rewritten", green, { status: "diverged", files: [{ filename: "AGENTS.md" }] }],
        ["the green commit runs again", green, { status: "identical", files: [] }],
        ["no green run yet", { workflow_runs: [] }, since({ filename: "AGENTS.md" })],
        ["the runs cannot be read", null, since({ filename: "AGENTS.md" })],
        ["the comparison cannot be read", green, null],
    ])
        assert.equal(browserNeededOnMain(runs, comparison), "browser=true", why);
});

// GitHub counts a skipped job as passed, so one job looks at all the others and fails unless each
// passed; site and browser may be skipped when the job changes said so
test("done passes only when every other job passed, or the browser tests were not needed", () => {
    const done = jobOf("ci.yml", "done");
    const names = Object.keys(workflow("ci.yml").jobs).filter((name) => name !== "done");
    assert.equal(done.if, "always()");
    assert.deepEqual([...done.needs].sort(), [...names].sort(), "done does not need every job of ci.yml");
    const [step] = done.steps;
    assert.deepEqual(step.env, {
        RESULTS: "${{ join(needs.*.result, ' ') }}",
        NOT_NEEDED: "${{ needs.changes.outputs.browser == 'false' && needs.site.result == 'skipped' && needs.browser.result == 'skipped' }}",
    });
    const passes = (browser, results = {}) => {
        const result = (name) => results[name] ?? "success";
        const notNeeded = browser === "false" && result("site") === "skipped" && result("browser") === "skipped";
        const env = { PATH: process.env.PATH, RESULTS: names.map(result).join(" "), NOT_NEEDED: String(notNeeded) };
        return spawnSync("bash", ["-e", "-c", step.run], { encoding: "utf8", env }).status === 0;
    };
    assert.ok(passes("true"));
    for (const name of names)
        for (const result of ["failure", "cancelled", "skipped"]) assert.ok(!passes("true", { [name]: result }), `${name} ended with ${result}`);
    const skipped = { site: "skipped", browser: "skipped" };
    assert.ok(passes("false", skipped), "only text changed");
    assert.ok(!passes("true", skipped), "the browser tests were needed");
    assert.ok(!passes(undefined, { ...skipped, changes: "failure" }), "the job changes failed");
    assert.ok(!passes("false", { ...skipped, javascript: "skipped" }), "another job was skipped");
    assert.ok(!passes("false", { site: "failure", browser: "skipped" }), "the site failed");
});

// The browser tests are split over jobs that run side by side. A missing part would leave its tests out
// of every run without a failure
test("the browser tests run in parts that together hold every test, in every browser", () => {
    const job = jobOf("ci.yml", "browser");
    const shards = job.strategy.matrix.shard;
    assert.deepEqual(Object.keys(job.strategy.matrix), ["shard"], "job-total counts more than the parts");
    assert.deepEqual(shards, shards.map((_, i) => i + 1), "a part is missing");
    assert.equal(job.strategy["fail-fast"], false, "one part's failure cancels the others");
    // a condition here would let a run pass, and main skip its tests, without any browser test
    for (const part of [job, ...job.steps]) assert.ok(!("if" in part) && !("continue-on-error" in part), `${part.name ?? part.uses} may be skipped or fail unnoticed`);
    assert.match(job.name, /^Browser tests /, "the job changes finds these jobs by their name");
    const runs = job.steps.flatMap(commandsOf).filter((line) => line.includes("test:browser"));
    assert.deepEqual(runs, ["npm run test:browser -- --fully-parallel --shard=${{ matrix.shard }}/${{ strategy.job-total }}"]);
    const { PWTEST_SHARD_WEIGHTS: weights } = job.steps.find((step) => commandsOf(step).some((line) => line.includes("test:browser"))).env;
    assert.equal(weights.split(":").length, shards.length, "each part needs its share");
    assert.ok(weights.split(":").every((share) => /^[1-9]\d*$/.test(share)), "a part has no tests");
    const playwright = new URL("node_modules/playwright/lib/cli/testActions.js", root);
    assert.ok(readFileSync(playwright, "utf8").includes("PWTEST_SHARD_WEIGHTS"), "this version of Playwright no longer reads the shares");
});

// Only a pushed tag publishes. "Run workflow" (workflow_dispatch) runs the checks without publishing
test("the release runs on a pushed module tag or by hand, and publishes only for the tag", () => {
    const release = workflow("release.yml");
    assert.deepEqual(Object.keys(release.on).sort(), ["push", "workflow_dispatch"], "release.yml runs on other events");
    assert.deepEqual(release.on.push, { tags: ["*-v*"] }, "release.yml runs on a push of something other than a module tag");
    assert.deepEqual(Object.keys(release.jobs).sort(), ["prepare", "publish"], "release.yml has other jobs than prepare and publish");
    const publish = jobOf("release.yml", "publish");
    assert.equal(publish.if, "github.event_name == 'push'", "the publish job also runs by hand");
    assert.deepEqual([publish.needs].flat(), ["prepare"], "the publish job does not wait for prepare");
});

// The gallery key lives in the environment psgallery, which asks the maintainers for approval: only
// the publish job runs in it, reads the key and publishes. prepare runs the dependencies and gets no secret
test("only the publish job, behind the psgallery environment, gets the gallery key and publishes", () => {
    const release = workflow("release.yml");
    const publish = jobOf("release.yml", "publish");
    assert.equal(publish.environment, "psgallery", "the publish job does not wait for the psgallery environment");
    assert.equal(jobOf("release.yml", "prepare").environment, undefined, "prepare runs in an environment");
    assert.deepEqual(release.permissions, { contents: "read" }, "release.yml grants more than contents: read to every job");
    const others = Object.fromEntries(Object.entries(release.jobs).filter(([name]) => name !== "publish"));
    // any form: secrets.X, secrets['X'], toJSON(secrets)
    const outside = stringsOf({ ...release, jobs: others }).filter((text) => /\bsecrets\b/.test(text));
    assert.deepEqual(outside, [], "a secret is read outside the publish job");
    assert.deepEqual(stringsOf(publish).filter((text) => /\bsecrets\b/.test(text)), ["${{ secrets.PSGALLERY_API_KEY }}"], "the publish job reads another secret than PSGALLERY_API_KEY, or reads it another way");
    const publishing = (job) => job.steps.flatMap(commandsOf).filter((line) => /Publish-Module\.ps1\b.*\s-Publish\b/.test(line));
    assert.equal(publishing(publish).length, 1, "the publish job does not run Publish-Module.ps1 -Publish once");
    // prepare runs Publish-Module.ps1 only as its check, never another publishing command
    const prepareLines = jobOf("release.yml", "prepare").steps.flatMap(commandsOf);
    assert.deepEqual(publishing(jobOf("release.yml", "prepare")), [], "prepare publishes");
    assert.deepEqual(prepareLines.filter((line) => /\bPublish-(PSResource|Module)\b(?!\.ps1)|\bgh release\b/.test(line)), [], "prepare runs a publishing command");
});

// prepare checks that the tagged commit is on main and that CI passed for it before it installs or runs
// anything of the repository
test("the release needs the tagged commit on main and a green CI run of it, before it installs", () => {
    const prepare = jobOf("release.yml", "prepare");
    const steps = prepare.steps;
    const onMain = stepRunning(steps, 'git merge-base --is-ancestor "$GITHUB_SHA" origin/main');
    const gate = steps.findIndex((step) => commandsOf(step).some((line) => line.includes("actions/workflows/ci.yml/runs?")));
    const install = stepRunning(steps, "npm ci ");
    assert.ok(onMain !== -1, "prepare does not check that the tagged commit is on main");
    assert.ok(gate !== -1, "prepare does not look for the CI run of the tagged commit");
    assert.ok(install !== -1 && onMain < install && gate < install, "prepare installs before both checks");
    const query = commandsOf(steps[gate]).find((line) => line.includes("actions/workflows/ci.yml/runs?"));
    assert.match(query, /[?&]head_sha=\$GITHUB_SHA(&|")/, "the gate accepts a CI run of another commit");
    assert.match(query, /[?&]branch=main(&|")/, "the gate accepts a CI run of another branch");
    assert.match(query, /[?&]event=push(&|")/, "the gate accepts a pull request's CI run");
    assert.match(query, /[?&]status=success(&|")/, "the gate accepts a CI run that did not succeed");
    // these commands and no other: a change that weakens the gate needs a review here
    assert.deepEqual(commandsOf(steps[gate]), [
        query,
        'test "$runs" -gt 0 || { echo "::error::no successful CI run for $GITHUB_SHA on main; wait for it, then re-run this workflow."; exit 1; }',
    ]);
    assert.deepEqual(commandsOf(steps[onMain]), ['git merge-base --is-ancestor "$GITHUB_SHA" origin/main || { echo "::error::$GITHUB_SHA is not on main; tag the release commit on main."; exit 1; }']);
    // nothing makes either check optional: no if, continue-on-error or working-directory
    assert.deepEqual(Object.keys(steps[gate]).sort(), ["env", "name", "run"]);
    assert.deepEqual(Object.keys(steps[onMain]).sort(), ["name", "run"]);
    assert.equal(prepare["continue-on-error"], undefined, "a failed prepare job would not stop the release");
    assert.equal(prepare.if, undefined, "prepare runs only under a condition");
    assert.deepEqual(prepare.permissions, { contents: "read", actions: "read" }, "prepare needs actions: read for the gate, and nothing more");
});

// The READMEs travel with each module: their links into the site are checked against the site the
// docs workflow just built, before it is published
test("the docs workflow checks the README links against the built site, after building it", () => {
    const steps = jobOf("docs.yml", "build").steps;
    const build = steps.findIndex((step) => String(step.uses ?? "").startsWith("eizedev/brand/docs-site@"));
    const check = stepRunning(steps, "node build/check-readme-links.js site");
    assert.ok(build !== -1, "docs.yml builds no site with eizedev/brand/docs-site");
    assert.ok(check > build, "docs.yml checks no README links against the built site after building it");
    const upload = steps.findIndex((step) => String(step.uses ?? "").startsWith("actions/upload-pages-artifact@"));
    assert.ok(check < upload, "docs.yml uploads the site before checking the README links");
});

// New-UDPivotUserToken's tokens are checked by the real pivotkit-server on every pull request
// (tests/powershell/PivotUserToken.Tests.ps1). Its tests skip without PIVOTKIT_TEST_SERVER, so the job
// sets it to the server tests/pivotkit-server pins, and fails when they did not run
test("the PowerShell job runs the user-token tests against the pinned pivotkit-server, and fails when they did not run", () => {
    const steps = jobOf("ci.yml", "powershell").steps;
    const lock = JSON.parse(readFileSync(new URL("tests/pivotkit-server/package-lock.json", root), "utf8"));
    const server = lock.packages["node_modules/pivotkit-server"];
    assert.ok(server, "tests/pivotkit-server/package-lock.json locks no pivotkit-server");
    const install = stepRunning(steps, "npm ci ");
    assert.ok(install !== -1, "the powershell job does not install tests/pivotkit-server");
    assert.deepEqual(commandsOf(steps[install]), ["npm ci --no-audit --no-fund --ignore-scripts --prefix tests/pivotkit-server"], "the server is not installed from its lock file, without install scripts");
    // the server's engines: ">=24" asks for Node 24 or later
    const node = steps.find((step) => String(step.uses ?? "").startsWith("actions/setup-node@"));
    const needed = Number(/^>=\s*(\d+)/.exec(server.engines?.node ?? "")?.[1]);
    assert.ok(needed, `pivotkit-server ${server.version} names no lowest Node version (engines.node)`);
    assert.ok(Number(node?.with?.["node-version"]) >= needed, `the powershell job runs Node ${node?.with?.["node-version"]}, pivotkit-server ${server.version} needs ${server.engines.node}`);
    const pester = stepRunning(steps, "Install-PSResource -Name Pester ");
    assert.ok(pester > install, "the powershell job runs Pester before the server is installed");
    assert.equal(steps[pester].env?.PIVOTKIT_TEST_SERVER, `\${{ github.workspace }}/tests/pivotkit-server/node_modules/pivotkit-server/${server.bin["pivotkit-server"]}`, "PIVOTKIT_TEST_SERVER is not the installed server's command");
    const lines = commandsOf(steps[pester]);
    assert.ok(!lines.includes("$config.Run.Exit = $true"), "Run.Exit ends the step before the real-server tests are counted");
    assert.ok(lines.includes("$result = Invoke-Pester -Configuration $config"), "the step does not read Pester's result");
    assert.ok(lines.includes("if ($result.Result -ne 'Passed') { throw 'Pester failed.' }"), "the step does not fail with a failed test or container");
    // only passed real-server tests count: a failed or skipped one is no check of the tokens
    assert.ok(lines.includes("$real = @($result.Tests | Where-Object { $_.ExpandedPath -like 'New-UDPivotUserToken against the real pivotkit-server*' -and $_.Result -eq 'Passed' })"), "the step does not count the passed real-server tests");
    assert.ok(lines.includes("if ($real.Count -lt 1) { throw 'The tokens of New-UDPivotUserToken were not checked against the real pivotkit-server.' }"), "the step does not fail when the real-server tests did not run");
});

// decision 0004: updates of a pinned package come as Dependabot pull requests, the server of the
// user-token tests too; its bump fails compatibility.test.js until the tested version moves with it
test("Dependabot updates the pivotkit-server of the user-token tests", async () => {
    const { parse } = await import("yaml");
    const config = parse(readFileSync(new URL(".github/dependabot.yml", root), "utf8"));
    const npm = config.updates.find((update) => update["package-ecosystem"] === "npm");
    assert.ok(npm?.directories?.includes("/tests/pivotkit-server"), "dependabot.yml does not update tests/pivotkit-server");
});

// the tests that skip themselves without a module's packages run where the build job installed them,
// through a runner that fails on a skip (#239)
test("the build job runs the tests that need a module's packages, and a skip fails it", async () => {
    const steps = jobOf("ci.yml", "build").steps;
    for (const [module, files] of [["ECharts", ["tests/js/echarts.test.js", "tests/js/echarts-view.test.js"]], ["Pivot", ["tests/js/pivot.test.js"]]]) {
        const step = steps.find((s) => s.if === `matrix.module == 'PowerShellUniversal.Component.${module}'` && commandsOf(s).some((line) => line.startsWith("node build/test-without-skips.js ")));
        assert.ok(step, `no step runs the ${module} module's package tests through build/test-without-skips.js`);
        for (const file of files) assert.ok(commandsOf(step)[0].split(" ").includes(file), `${file} is not in the ${module} step`);
    }
    // a test that skips without a module's packages and stands in no step never runs; the site's also needs webpack (#841)
    const run = new Set(steps.flatMap((s) => commandsOf(s)).filter((line) => line.startsWith("node build/test-without-skips.js ")).flatMap((line) => line.split(" ").slice(2)));
    const folder = new URL("tests/js/", root);
    const needed = readdirSync(folder).filter((name) => name.endsWith(".test.js") && /the \w+ module's packages are not installed/.test(readFileSync(new URL(name, folder), "utf8")));
    assert.ok(needed.length > 5);
    assert.deepEqual(needed.filter((name) => !["ci.test.js", "site-css.test.js"].includes(name) && !run.has(`tests/js/${name}`)), [], "these tests run in no step");
    const { skippedOf } = await import("../../build/test-without-skips.js");
    assert.equal(skippedOf("# pass 3\n# skipped 2\n# todo 0"), 2);
    assert.equal(skippedOf("# pass 3\n# skipped 0\n"), 0);
    assert.equal(skippedOf("no summary"), undefined);
});
