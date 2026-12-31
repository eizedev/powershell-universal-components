// Mutation testing with StrykerJS: how much do the unit tests of shared/js notice? It changes the .js files there in
// small ways, such as `<` for `<=`, and runs the tests that reach each change. A change no test notices "survived":
// the code would be wrong and the tests green. .github/workflows/mutation.yml runs it once a month, as a report only.
//
// On one file, from the repository's root:
//   npm ci && npm ci --prefix build/mutation
//   build/mutation/node_modules/.bin/stryker run build/mutation/stryker.config.js --mutate shared/js/columns.js
// Then open reports/mutation/mutation.html.
//
// Not every survivor is a gap:
// - Only the test files that import shared/js themselves run. What a module's tests or a browser test check survives.
// - One slow test of the CSV export is left out (below), so csvLine.js looks a little worse than it is.
// - A changed message text matters to nobody.

import { readFileSync, readdirSync } from "node:fs";

const testsOf = (folder) => readdirSync("tests/js").filter((file) => file.endsWith(".test.js")).map((file) => `tests/js/${file}`)
    .filter((file) => readFileSync(file, "utf8").includes(`"../../${folder}/`));

/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
export default {
    // StrykerJS has no runner for node:test; this one starts each test file as `npm test` does
    testRunner: "tap",
    tap: {
        // all test files together take hours
        testFiles: testsOf("shared/js"),
        // this test tries every short text in a cell, for many seconds: too long for each of a few hundred changes
        nodeArgs: ["--test-reporter=tap", "--test-skip-pattern=no combination of separators, quotes and formulas gets through"]
    },
    coverageAnalysis: "perTest",
    mutate: ["shared/js/**/*.js"],
    // adds no comment to the files it copies: some tests compare files byte by byte
    disableTypeChecks: false,
    reporters: ["clear-text", "html"],
    clearTextReporter: { allowColor: false, logTests: false, reportTests: false },
    dryRunTimeoutMinutes: 15
};
