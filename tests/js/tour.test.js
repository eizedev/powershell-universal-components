// The tour module's own rules: texts, pages, what counts as done, and what is remembered. Run: node --test tests/js/
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { LABEL_KEYS, labelsOf } from "../../modules/PowerShellUniversal.Component.Tour/Components/labels.js";
import { addressOf, currentPage, isOnPage, linkOf } from "../../modules/PowerShellUniversal.Component.Tour/Components/pages.js";
import { eventsOf, isKey, valueRule } from "../../modules/PowerShellUniversal.Component.Tour/Components/rules.js";
import { doneItems, endJourney, firstStep, isDismissed, readJourney, saveJourney, saveRebuild, storeOf } from "../../modules/PowerShellUniversal.Component.Tour/Components/storage.js";
import { asHtml, asPattern, fill } from "../../modules/PowerShellUniversal.Component.Tour/Components/text.js";
import { valueOf, valuesOf } from "../../modules/PowerShellUniversal.Component.Tour/Components/target.js";
import { verdictOf } from "../../modules/PowerShellUniversal.Component.Tour/Components/verdict.js";
import { parseCommand } from "../../modules/PowerShellUniversal.Component.Tour/Components/parseCommand.js";

function area() {
    const map = new Map();
    return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, String(v)), removeItem: (k) => void map.delete(k), keys: () => [...map.keys()] };
}

beforeEach(() => {
    globalThis.window = { baseUrl: "/shop", location: { pathname: "/shop/orders" }, localStorage: area(), sessionStorage: area() };
});

test("a text of the app stays a text in the page, with its line breaks", () => {
    assert.equal(asHtml(`<img src=x onerror="a('b')">&\nnext`), "&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;&amp;<br>next");
    assert.equal(asHtml(null), "");
    assert.equal(asPattern("{current} of <b>{total}</b>"), "{{current}} of &lt;b&gt;{{total}}&lt;/b&gt;");
    assert.equal(fill("{title}: {nothing}{constructor}", { title: "A {title}" }), "A {title}: {nothing}{constructor}");
});

test("labels: the reader's language, and the app's own texts whatever case PSU gives the keys", () => {
    assert.equal(labelsOf("de-AT").next, "Weiter");
    assert.equal(labelsOf("fr-FR").next, "Next");
    assert.equal(labelsOf("en-US", { NEXT: "Go on", other: "x", done: "" }).next, "Go on");
    assert.equal(labelsOf("en-US", { done: "" }).done, "Done");
    assert.deepEqual(Object.keys(labelsOf("de-DE")), [...LABEL_KEYS]);
});

test("pages: below the app's address, with or without a slash at the end", () => {
    assert.equal(currentPage(), "/orders");
    for (const page of ["/orders", "/Orders/", "/orders?id=1", undefined, ""]) assert.ok(isOnPage(page), String(page));
    assert.ok(!isOnPage("/order"));
    globalThis.window.location.pathname = "/shop/%C3%BCber%20uns";
    assert.ok(isOnPage("/über uns"));
    globalThis.window.location.pathname = "/shop/100%";
    assert.equal(currentPage(), "/100%", "an address no browser would write");
    globalThis.window.location.pathname = "/shop/orders";
    assert.equal(addressOf("/customers"), "/shop/customers");
    globalThis.window.location.pathname = "/shop";
    assert.equal(currentPage(), "/");
    globalThis.window.location.pathname = "/shopping/orders";
    assert.equal(currentPage(), "/shopping/orders", "another app whose address begins the same");
    globalThis.window.baseUrl = "/";
    globalThis.window.location.pathname = "/orders";
    assert.equal(currentPage(), "/orders");
});

test("a link leads to a page of the app or a web address, never to a script", () => {
    assert.deepEqual(linkOf("/orders"), { page: "/orders", address: "/shop/orders" });
    assert.deepEqual(linkOf("https://example.com/a"), { address: "https://example.com/a" });
    for (const href of ["javascript:alert(1)", " javascript:alert(1)", "//example.com", "/\\example.com", "/\t/example.com", "mailto:a@example.com", "data:text/html,x", "orders", ""]) assert.equal(linkOf(href), null, href);
});

test("an action step: the events by PSU's names, and the values that are right", () => {
    assert.deepEqual(eventsOf({ advanceOn: ["Click", "KeyPress", "Nothing"] }), ["click", "keydown"]);
    assert.deepEqual(eventsOf({ advanceOn: "Leave" }), ["focusout"]);
    assert.deepEqual(eventsOf({}), []);
    const berlin = valueRule({ expectedValue: "Berlin" });
    assert.ok(berlin(["b", "BERLIN "]), "a list has a value and a text");
    assert.ok(!berlin(["p", "Paris"]));
    assert.ok(valueRule({ expectedValue: ["1", "2"] })(["2"]));
    assert.ok(valueRule({ expectedPattern: "^SRV-\\d+$" })(["srv-12"]));
    assert.ok(!valueRule({ expectedPattern: "^SRV-\\d+$" })(["srv"]));
    assert.ok(valueRule({})([""]));
});

test("a pattern the browser cannot read lets no value pass; the app hears why", (t) => {
    const warn = t.mock.method(console, "warn", () => {});
    assert.ok(!valueRule({ expectedPattern: "(?i)srv" })(["srv"]));
    assert.equal(warn.mock.callCount(), 1);
});

test("a key: the one the app names, or any that types", () => {
    assert.ok(isKey("Enter", "enter") && !isKey("a", "Enter"));
    assert.ok(isKey("a") && isKey("ArrowDown"));
    for (const key of ["Tab", "Escape", "Shift"]) assert.ok(!isKey(key), key);
    assert.ok(isKey("Tab", "Tab"));
});

test("the value of a radio group is the chosen button's, with its label", () => {
    const label = { textContent: " Paris " };
    const radio = (name, value, checked = false) => ({ type: "radio", name, value, checked, closest: () => label });
    const group = (...radios) => ({ matches: () => false, querySelectorAll: () => radios, querySelector: () => null });
    assert.deepEqual(valuesOf(group(radio("city", "ber"), radio("city", "par", true))), ["par", "Paris"]);
    assert.deepEqual(valuesOf(group(radio("city", "ber"), radio("city", "par"))), [""]);
    assert.deepEqual(valuesOf(group(radio("city", "ber"), radio("city", "par"), radio("size", "l", true), radio("size", "s"))), [""], "two groups: the first");
});

test("the text of a list counts only when the list is the first field", () => {
    const list = { textContent: " Lab " };
    const box = (value, shown) => ({ type: "text", value, matches: () => false, parentElement: { querySelector: (selector) => (selector === ":scope > div.MuiSelect-select" ? shown : null) } });
    const form = (...fields) => ({ matches: () => false, querySelectorAll: () => fields, querySelector: () => list });
    assert.deepEqual(valuesOf(form(box("lab", list), box("", null))), ["lab", "Lab"]);
    assert.deepEqual(valuesOf(form(box("", null), box("lab", list))), [""], "an empty text before it");
});

test("-OnCheck: $false or a text keeps the reader, everything else lets them go on", () => {
    for (const answer of [null, undefined, "", true, [], [null, true], { any: 1 }, [{}], [false, true]]) assert.equal(verdictOf(answer).ok, true, JSON.stringify(answer));
    assert.deepEqual(verdictOf([false]), { ok: false });
    assert.deepEqual(verdictOf(["log", "Please type a name."]), { ok: false, message: "Please type a name." });
    assert.deepEqual(verdictOf({ type: "error", errorRecords: [] }), { ok: false, failed: true });
    assert.deepEqual(verdictOf({}), { ok: false, failed: true }, "PSU did not run the script");
});

test("-AutoStart: once, again with a new version, and with -RepeatUntilFinished until the end", () => {
    const steps = (count) => Array.from({ length: count }, (_, i) => ({ name: `s${i}` }));
    assert.equal(firstStep(null, { steps: steps(5) }), 0);
    const closed = { version: undefined, state: "closed", step: 2 };
    assert.equal(firstStep(closed, { steps: steps(5) }), -1, "closed counts as seen");
    assert.equal(firstStep(closed, { repeatUntilFinished: true, steps: steps(5) }), 2, "goes on where the reader left");
    assert.equal(firstStep(closed, { repeatUntilFinished: true, steps: steps(2) }), 1, "the tour got shorter");
    assert.equal(firstStep({ ...closed, name: "s3" }, { repeatUntilFinished: true, steps: steps(5) }), 3, "another step came before it");
    assert.equal(firstStep({ ...closed, name: "gone" }, { repeatUntilFinished: true, steps: steps(5) }), 2, "the step is gone");
    assert.equal(firstStep({ state: "finished", step: 4 }, { repeatUntilFinished: true, steps: steps(5) }), -1);
    assert.equal(firstStep({ version: "1", state: "finished", step: 4 }, { version: "2", steps: steps(5) }), 0);
    // a record someone changed by hand
    assert.equal(firstStep({ state: "closed", step: "x" }, { repeatUntilFinished: true, steps: steps(5) }), 0);
});

test("hints and checklists: what is dismissed or done, for this version", () => {
    const record = { version: "1", dismissed: { a: "", b: "1" } };
    assert.ok(isDismissed(record, { version: "1" }, { name: "a" }));
    assert.ok(!isDismissed(record, { version: "1" }, { name: "b", version: "2" }), "the hint has a new version");
    assert.ok(!isDismissed(record, { version: "2" }, { name: "a" }), "the group has a new version");
    assert.ok(!isDismissed(record, { version: "1" }, { name: "constructor" }));
    const items = [{ name: "a" }, { name: "b", completed: true }, { name: "c" }];
    assert.deepEqual(doneItems({ version: "1", completed: ["c", "gone"] }, { version: "1", items }), ["c", "b"]);
    assert.deepEqual(doneItems({ version: "1", completed: ["c"] }, { version: "2", items }), ["b"]);
    assert.deepEqual(doneItems(null, { items: [] }), []);
    assert.deepEqual(doneItems({ version: "1", completed: "a" }, { version: "1", items }), ["b"], "a record someone changed by hand");
});

test("the store: per app, kind, id and person; None forgets with the page; a browser that refuses is no error", async () => {
    await storeOf("tour", { id: "welcome", storageKey: "anna" }).write({ state: "finished" });
    assert.deepEqual(globalThis.window.localStorage.keys(), ["psu-tour|/shop|tour|welcome|anna"]);
    assert.deepEqual(await storeOf("tour", { id: "welcome", storageKey: "anna" }).read(), { state: "finished" });
    assert.equal(await storeOf("tour", { id: "welcome", storageKey: "bob" }).read(), null);
    await storeOf("tour", { id: "welcome", storageKey: "anna" }).write(null);
    assert.deepEqual(globalThis.window.localStorage.keys(), []);
    const none = storeOf("tour", { id: "welcome", storage: "None" });
    await none.write({ state: "closed" });
    assert.deepEqual(await none.read(), { state: "closed" });
    assert.deepEqual(await storeOf("tour", { id: "welcome", storage: "None" }).read(), { state: "closed" }, "PSU mounted the component again");
    assert.deepEqual(globalThis.window.localStorage.keys(), []);
    Object.defineProperty(globalThis.window, "localStorage", { get: () => { throw new Error("SecurityError"); } });
    await storeOf("tour", { id: "welcome" }).write({ state: "closed" });
    assert.equal(await storeOf("tour", { id: "welcome" }).read(), null);
});

test("a tour on its way to another page is found there, but not one from long ago", (t) => {
    t.mock.timers.enable({ apis: ["Date"], now: 1000 });
    saveJourney({ id: "welcome" }, 3);
    assert.deepEqual(readJourney({ id: "welcome" }), { index: 3, isNew: false });
    assert.equal(readJourney({ id: "other" }), null);
    t.mock.timers.setTime(1000 + 61000);
    assert.equal(readJourney({ id: "welcome" }), null);
    saveJourney({ id: "welcome" }, 1);
    endJourney({ id: "welcome" });
    assert.equal(readJourney({ id: "welcome" }), null);
    // a page that PSU builds again: the tour goes on there, and on no other page
    saveRebuild({ id: "welcome" }, 2, "/orders");
    assert.deepEqual(readJourney({ id: "welcome" }, "/orders"), { index: 2, isNew: false });
    assert.equal(readJourney({ id: "welcome" }, "/machines"), null);
});

test("the store: parts and names that look alike stay apart", async () => {
    await storeOf("tour", { id: "a|b" }).write(1);
    assert.equal(await storeOf("tour", { id: "a", storageKey: "b" }).read(), null);
    saveJourney({ id: "t", storageKey: "anna" }, 2);
    assert.equal(readJourney({ id: "t", storageKey: "ben" }), null);
    const dismissed = JSON.parse('{"__proto__":""}');
    assert.equal(isDismissed({ dismissed }, {}, { name: "__proto__" }), true);
    assert.equal(isDismissed({ dismissed: {} }, {}, { name: "constructor" }), false);
});

test("the value of a form is its first field, never a password beside others", () => {
    const form = (...types) => ({ matches: () => false, textContent: "Sign in", querySelector: () => types[0], querySelectorAll: () => types.map((type) => ({ type, value: `a ${type}` })) });
    assert.equal(valueOf(form("password", "hidden", "text")), "a text");
    assert.equal(valueOf(form("text", "radio", "radio")), "a text");
    assert.equal(valueOf(form("password", "password")), "", "not the labels");
    assert.equal(valueOf(form()), "Sign in", "without a field, the text");
    assert.equal(valueOf(form("password")), "a password", "the step is about this field");
});

test("a command is a JSON object", () => {
    assert.deepEqual(parseCommand('{"action":"start"}'), { action: "start" });
    for (const text of ["", "null", "1", "{"]) assert.equal(parseCommand(text), null);
});
