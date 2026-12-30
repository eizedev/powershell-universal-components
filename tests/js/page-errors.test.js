// tests/browser/page-errors.mjs: a browser test fails on every page error, except the test browser's own and
// one ResizeObserver loop message per test.
import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { collectPageErrors, RESIZE_OBSERVER_LOOP } from "../browser/page-errors.mjs";

const throwOn = (page, ...messages) => messages.forEach((m) => page.emit("pageerror", new Error(m)));

test("one ResizeObserver loop message in a test is not an error", () => {
    const page = new EventEmitter();
    const errors = collectPageErrors(page, {});
    throwOn(page, RESIZE_OBSERVER_LOOP);
    assert.deepEqual(errors, []);
});

test("a second ResizeObserver loop message in the same test is an error", () => {
    const page = new EventEmitter();
    const errors = collectPageErrors(page, {});
    throwOn(page, RESIZE_OBSERVER_LOOP, RESIZE_OBSERVER_LOOP);
    assert.deepEqual(errors, [RESIZE_OBSERVER_LOOP]);
});

test("pages of one test share the one allowance; another test has its own", () => {
    const testInfo = {};
    const [admin, reader, next] = [new EventEmitter(), new EventEmitter(), new EventEmitter()];
    const adminErrors = collectPageErrors(admin, testInfo);
    const readerErrors = collectPageErrors(reader, testInfo);
    const nextErrors = collectPageErrors(next, {});
    throwOn(admin, RESIZE_OBSERVER_LOOP);
    throwOn(reader, RESIZE_OBSERVER_LOOP);
    throwOn(next, RESIZE_OBSERVER_LOOP);
    assert.deepEqual([adminErrors, readerErrors, nextErrors], [[], [RESIZE_OBSERVER_LOOP], []]);
});

test("every other error stays, also next to the allowed message", () => {
    const page = new EventEmitter();
    const errors = collectPageErrors(page, {});
    throwOn(page, "TypeError: x is undefined", RESIZE_OBSERVER_LOOP, "ResizeObserver loop limit exceeded", `${RESIZE_OBSERVER_LOOP} (again)`);
    assert.deepEqual(errors, ["TypeError: x is undefined", "ResizeObserver loop limit exceeded", `${RESIZE_OBSERVER_LOOP} (again)`]);
});

test("a request cancelled in the test browser's own code is no error of the page; the same message of a page is one", () => {
    const own = '[JavaScript Error: "NS_BINDING_ABORTED: " {file: "chrome://juggler/content/content/WorkerMain.js" line: 6}]';
    const ofPage = '[JavaScript Error: "NS_BINDING_ABORTED: " {file: "https://example.com/charts.js" line: 6}]';
    const page = new EventEmitter();
    const errors = collectPageErrors(page, {});
    throwOn(page, own, ofPage, "chrome://juggler/ failed");
    assert.deepEqual(errors, [ofPage, "chrome://juggler/ failed"]);
});
