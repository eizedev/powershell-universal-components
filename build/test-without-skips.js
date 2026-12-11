// Runs unit test files with Node's test runner and fails when one of them skips a test. The tests that
// need a module's own packages skip themselves where those are not installed (the javascript job in
// ci.yml); the build job installs them, so a skip there means a test that never ran. Exit code: the
// runner's, or 1 when it passed with skips.
//
//   node build/test-without-skips.js tests/js/echarts.test.js tests/js/echarts-view.test.js
import { spawnSync } from "node:child_process";

/** The number of skipped tests in the TAP summary of Node's test runner ("# skipped 2"). */
export function skippedOf(tap) {
    const match = /^# skipped (\d+)$/m.exec(tap);
    return match ? Number(match[1]) : undefined;
}

if (import.meta.url === `file://${process.argv[1]}`) {
    const files = process.argv.slice(2);
    if (!files.length) {
        console.error("usage: node build/test-without-skips.js <test file>...");
        process.exit(2);
    }
    const run = spawnSync(process.execPath, ["--test", "--test-reporter=tap", ...files], { encoding: "utf8" });
    process.stdout.write(run.stdout);
    process.stderr.write(run.stderr);
    const skipped = skippedOf(run.stdout);
    if (run.status !== 0) process.exit(run.status ?? 1);
    if (skipped !== 0) {
        console.error(skipped === undefined ? "No test summary in the runner's output." : `${skipped} test(s) skipped: install the module's packages before this step.`);
        process.exit(1);
    }
}
