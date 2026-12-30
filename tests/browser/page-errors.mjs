// The errors a page throws, shared by every browser spec: a test fails on any of them, with two
// exceptions: a request cancelled in the test browser's own code (ofTheTestBrowser), and
// RESIZE_OBSERVER_LOOP once per test (decision in issue #258 of this repository). A second one,
// or any other error, still fails, so a test that drags twice fails on the second drag. The
// message came once per drag from @dnd-kit/core in pivotkit-react under PSU's legacy React root, and
// Playwright's WebKit passed it on as a page error; no element changed size. pivotkit-react 0.16
// (@dnd-kit/dom) fixes the cause. The allowance stays until the pivot specs pass without it in WebKit
// on PSU (issue #348).
// Only pages a test collects errors from count; a page without a collector fails on nothing.
// Upstream: https://github.com/clauderic/dnd-kit/issues/1334, https://github.com/eizedev/pivotkit/issues/1130
// No Playwright import, so tests/js can test it with a stand-in page.

export const RESIZE_OBSERVER_LOOP = "ResizeObserver loop completed with undelivered notifications.";

/**
 * Whether Playwright's Firefox reports a request that a change of page cancelled. The error comes from the code
 * that controls the browser, not from the page, and no reader's Firefox has it.
 * @param {string} message
 */
export const ofTheTestBrowser = (message) => /NS_BINDING_ABORTED.*\{file: "chrome:\/\/juggler\//s.test(message);

// the tests that have already seen RESIZE_OBSERVER_LOOP once
const allowanceUsed = new WeakSet();

/**
 * Collects the messages of the page's errors ("pageerror") into an array, except the test
 * browser's own (ofTheTestBrowser) and the first RESIZE_OBSERVER_LOOP of the test. Pages opened in
 * one test share its one allowance.
 * @param {{ on(event: string, listener: (error: Error) => void): unknown }} page
 * @param {object} testInfo the test the page belongs to: `test.info()`
 * @returns {string[]}
 */
export function collectPageErrors(page, testInfo) {
    const errors = [];
    page.on("pageerror", (error) => {
        if (ofTheTestBrowser(error.message)) return;
        if (error.message === RESIZE_OBSERVER_LOOP && !allowanceUsed.has(testInfo)) allowanceUsed.add(testInfo);
        else errors.push(error.message);
    });
    return errors;
}
