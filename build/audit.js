// Asks npm for known weaknesses of level high or critical in the packages of a lock file (npm audit), also of
// packages used only to build. A weakness becomes known on any day, so it holds up only what it belongs to:
//
//   node build/audit.js --changed            a pull request (ci.yml): the packages it changes, and the modules it releases
//   node build/audit.js modules/<Module>     a release (release.yml): the module on its way to the gallery
//   node build/audit.js --all --issue <file> once a day (audit.yml): every lock file; writes the issue's text, empty
//                                            without a finding, and ends without an error
//
// When npm gives no answer for a lock file, the others are still read, and every one of them ends with an error.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, realpathSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const LEVELS = ["high", "critical"];
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).split("\n").filter(Boolean);

/**
 * The folders whose packages changed, and those of the modules a release brings: their changelog gets a dated
 * section, as in Get-ReleaseTag.ps1. `diffOf` gives a file's diff.
 */
export function foldersOf(files, diffOf) {
    const releases = (file) => /^modules\/[^/]+\/CHANGELOG\.md$/.test(file) && /^\+## \[[^\]]+\] - \d{4}-\d\d-\d\d$/m.test(diffOf(file));
    return [...new Set(files.filter((file) => /(^|\/)package(-lock)?\.json$/.test(file) || releases(file)).map((file) => dirname(file)))].sort();
}

/** The weaknesses in the answer of `npm audit --json`: one entry per advisory, with the package it is in. */
export function findingsIn(answer) {
    const report = JSON.parse(answer);
    if (!report.vulnerabilities || !report.metadata) throw new Error(`npm audit gave no result: ${report.message || report.error?.summary || "unknown answer"}`);
    // `via` names another package where the weakness comes from that one, which has an entry of its own
    const advisories = Object.values(report.vulnerabilities).flatMap((entry) => entry.via.filter((via) => typeof via === "object"));
    const found = advisories.filter((advisory) => LEVELS.includes(advisory.severity)).map(({ name, severity, title, url }) => ({ name, severity, title, url }));
    return [...new Map(found.map((finding) => [`${finding.name} ${finding.url}`, finding])).values()];
}

function audit(folder) {
    // ends with 1 when it found something, so the answer decides and not the exit code
    // offline, npm would answer that it knows nothing; a production environment would leave out the build packages
    const { stdout, error } = spawnSync("npm", ["audit", "--json", "--offline=false", "--include=dev", "--prefix", folder], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
    if (error) throw error;
    return findingsIn(stdout);
}

/**
 * The text of the issue the daily run keeps, or an empty one without a finding. It names the packages to
 * update and no weakness: SECURITY.md keeps those out of issues until the fixed release is out.
 */
export function issueText(results) {
    const rows = results.flatMap(({ folder, findings }) => [...new Set(findings.map((f) => f.name))].map((name) => `| \`${folder}\` | \`${name}\` |`));
    if (!rows.length) return "";
    return `## Problem

\`npm audit\` asks for an update of these packages. A module ships them, or they only build and test it.

| Lock file in | Package |
| --- | --- |
${rows.join("\n")}

## Proposal

\`node build/audit.js <folder>\` says why. Update the package, with Dependabot's pull request where there is one. When a module ships it, release the module too.
A release of a module in this list waits for the update; other work does not.

The workflow \`audit.yml\` writes this text once a day, and closes the issue when nothing is left.
`;
}

/** The folders the arguments ask for. A typo is an error, never a folder with nothing to audit. */
function wanted([what, ...more]) {
    if (what === "--all") return git("ls-files", "*package-lock.json").map((file) => dirname(file));
    // the checked out commit joins the pull request with main, its first parent
    const diff = (...options) => git("diff", "--no-renames", "HEAD^1", "HEAD", ...options);
    if (what === "--changed") return foldersOf(diff("--name-only"), (file) => diff("--", file).join("\n"));
    const has = (file) => existsSync(join(what, file));
    // a demo module has no packages, so no lock file
    const known = () => has("package-lock.json") || (has(`${basename(what)}.psd1`) && !has("package.json"));
    if (!what || more.length || !known()) throw new Error("Give --all, --changed or one folder with a lock file or a module.");
    return [what];
}

function main(args) {
    const at = args.indexOf("--issue");
    const issue = at === -1 ? null : args.splice(at, 2)[1];
    // without one: a demo module, or a lock file the pull request removes
    const folders = wanted(args).filter((folder) => existsSync(join(folder, "package-lock.json")));
    if (!folders.length) console.log("Nothing to audit: no folder with a lock file is concerned.");
    const results = [];
    for (const folder of folders) {
        try {
            const findings = audit(folder);
            console.log(`${folder}: ${findings.length ? "" : "nothing known"}`);
            for (const f of findings) console.log(`  ${f.severity}: ${f.name}, ${f.title} - ${f.url}`);
            results.push({ folder, findings });
        } catch (error) {
            console.error(`${folder}: not audited, ${error.message}`);
        }
    }
    // the issue stays as it is: a lock file nobody read is not free of findings
    if (results.length < folders.length) process.exitCode = 1;
    else if (issue) writeFileSync(issue, issueText(results));
    else if (results.some(({ findings }) => findings.length)) process.exitCode = 1;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
