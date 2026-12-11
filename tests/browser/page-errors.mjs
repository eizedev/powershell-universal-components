// The errors a page throws, shared by every browser spec: a test fails on any of them, with one
// exception. Up to pivotkit-react 0.15, its drag and drop (@dnd-kit/core) observed the document again
// inside its own ResizeObserver callback while PSU's React root committed a drag synchronously; the
// browser then reported RESIZE_OBSERVER_LOOP once per drag, and Playwright's WebKit passed it on as a
// page error. No element changed size. A test may see it once; a second one, or any other error, still
// fails, so a test that drags twice fails on the second drag (decision in issue #258 of this repository).
// pivotkit-react 0.16 (@dnd-kit/dom) fixes the cause; the allowance goes once the pivot specs pass
// without it in WebKit on PSU.
// Only pages a test collects errors from count; a page without a collector fails on nothing.
// Upstream: https://github.com/clauderic/dnd-kit/issues/1334, https://github.com/eizedev/pivotkit/issues/1130
// No Playwright import, so tests/js can test it with a stand-in page.

export const RESIZE_OBSERVER_LOOP = "ResizeObserver loop completed with undelivered notifications.";

// the tests that have already seen RESIZE_OBSERVER_LOOP once
const allowanceUsed = new WeakSet();

/**
 * Collects the messages of the page's errors ("pageerror") into an array, except the first
 * RESIZE_OBSERVER_LOOP of the test. Pages opened in one test share its one allowance.
 * @param {{ on(event: string, listener: (error: Error) => void): unknown }} page
 * @param {object} testInfo the test the page belongs to: `test.info()`
 * @returns {string[]}
 */
export function collectPageErrors(page, testInfo) {
    const errors = [];
    page.on("pageerror", (error) => {
        if (error.message === RESIZE_OBSERVER_LOOP && !allowanceUsed.has(testInfo)) allowanceUsed.add(testInfo);
        else errors.push(error.message);
    });
    return errors;
}
