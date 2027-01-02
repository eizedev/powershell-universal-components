import assert from "node:assert/strict";
import { test } from "node:test";
import { carryOut } from "../../modules/PowerShellUniversal.Component.CommandPalette/Components/carryOut.js";
import { flatten, stillFits, toAction } from "../../modules/PowerShellUniversal.Component.CommandPalette/Components/entries.js";
import { isShort, readQuery, wantedOf } from "../../modules/PowerShellUniversal.Component.CommandPalette/Components/query.js";
import { forgetRecent, readRecent, storageName, toKeep, withRecent, writeRecent } from "../../modules/PowerShellUniversal.Component.CommandPalette/Components/recent.js";
import { createSearches, LANES, PATIENCE, pauseAfter, SLOW_LANES } from "../../modules/PowerShellUniversal.Component.CommandPalette/Components/searches.js";
import { HELP, helpFor, helpParts, helpSections, pageTitle } from "../../modules/PowerShellUniversal.Component.CommandPalette/Components/help.js";
import { movedRows } from "../../modules/PowerShellUniversal.Component.CommandPalette/Components/moved.js";
import { keysOf, toKbar } from "../../modules/PowerShellUniversal.Component.CommandPalette/Components/shortcut.js";
import { barOf, firstRow, messageOf, placesOf, sectionsFor } from "../../modules/PowerShellUniversal.Component.CommandPalette/Components/view.js";

const texts = { cancel: "Cancel", confirm: "Yes" };
const labels = { recent: "Used last", notSearched: "Not searched yet", searchHere: "Search {text} here", onChoice: "Only when chosen", emptyIn: "Nothing found in:", searchingIn: "Still searching:", namesMore: "{names} and {count} more", help: "Help", helpSources: "What you can search", helpShortcuts: "Shortcuts of this app", helpKeys: "Keys in the palette", helpMore: "More help", retry: "Try again", all: "Show all", allOf: "Show all {count}", force: "Search for {text}", searching: "Searching", failed: "{source} does not answer", searchFailed: "The search does not answer", count: "{count} results", empty: "Nothing found" };
const rowsOf = (sections) => sections.flatMap((section) => [`# ${section.heading}`, ...section.rows.map((row) => row.text)]);

test("a tree becomes a list in which an entry names its parent, and equal names stay apart", () => {
    const entries = flatten([{ text: "Design", items: [{ text: "Dark" }, { text: "Dark" }] }, { text: "Help" }], "item", texts);
    assert.deepEqual(entries.map((entry) => entry.id), ["item/Design", "item/Design/Dark", "item/Design/Dark#2", "item/Help"]);
    assert.equal(toAction(entries[1], () => {}).parent, "item/Design");
    assert.equal(toAction(entries[0], () => {}).perform, undefined);
});

test("a question has two answers, cancel first", () => {
    assert.deepEqual(flatten([{ text: "Restart", confirmText: "Sure?" }], "item", texts).map((entry) => entry.step), ["", "cancel", "confirm"]);
});

test("only the app's own entries may name a script, and only a hit a number for one", () => {
    const item = { text: "Restart", onClick: "item0OnClick", run: "1:2" };
    assert.deepEqual(["item", "found/Servers", "recent"].map((source) => { const [entry] = flatten([item], source, texts); return [entry.script, entry.run]; }), [["item0OnClick", ""], ["", "1:2"], ["", ""]]);
});

const sources = [{ name: "Servers", prefix: "srv" }, { name: "Customers", prefix: "cust" }, { name: "Archive", prefix: "arc", prefixOnly: true }];
test("a prefix asks one source, any other colon is text", () => {
    assert.deepEqual(readQuery("SRV: web", sources, null), { text: "web", scope: "Servers" });
    assert.deepEqual(readQuery("00:1a:2b", sources, null), { text: "00:1a:2b", scope: null });
    assert.deepEqual(readQuery("srv:web", sources, "Customers"), { text: "srv:web", scope: "Customers" });
});

test("which sources a text asks: length, prefix only, and Enter for a short text", () => {
    const ask = (typed, more = {}) => wantedOf({ sources, query: readQuery(typed, sources, null), minimum: 3, prefixOnly: false, forced: "", ...more });
    assert.deepEqual(ask("web"), { Servers: "web", Customers: "web" });
    assert.deepEqual(ask("we"), {});
    assert.deepEqual(ask("we", { forced: "we" }), { Servers: "we", Customers: "we" });
    assert.deepEqual(ask("arc:old"), { Archive: "old" });
    assert.deepEqual(ask("web", { prefixOnly: true }), {});
    const short = (typed, more) => isShort({ sources, query: readQuery(typed, sources, null), minimum: 3, prefixOnly: false, forced: "", ...more });
    assert.deepEqual([short("we"), short("web"), short(""), short("we", { prefixOnly: true })], [true, false, false, false]);
});

/** Sources that answer when the test says so. */
function searches(timeoutMs = 10000) {
    const calls = [];
    let states = {};
    const run = createSearches({ ask: (name, text) => new Promise((answer) => { calls.push({ name, text, answer }); }), onChange: (next) => { states = next; }, timeoutMs });
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    return { calls, run, settle, state: (name) => states[name]?.state, items: (name) => states[name]?.answer.items };
}

test("a source named like a property of every object rests until it is asked", async () => {
    const { calls, run, settle } = searches();
    run.want({ constructor: "web" });
    calls[0].answer({ state: "done", items: [] });
    await settle();
    run.want({ other: "web" });
    assert.deepEqual(calls.map((one) => [one.name, one.text]), [["constructor", "web"], ["other", "web"]]);
    run.stop();
});

test("a source that answers shows its hits while another still searches", async () => {
    const { calls, run, settle, state, items } = searches();
    run.want({ fast: "web", slow: "web" });
    calls[0].answer({ state: "done", items: [1] });
    await settle();
    assert.deepEqual([state("fast"), items("fast"), state("slow")], ["done", [1], "searching"]);
    run.stop();
});

test("one search per source: the newest text follows when the one before ended", async () => {
    const { calls, run, settle, state } = searches();
    run.want({ a: "web" });
    run.want({ a: "web0" });
    run.want({ a: "web01" });
    assert.equal(calls.length, 1);
    calls[0].answer({ state: "done", items: [] });
    await settle();
    assert.deepEqual([calls.map((call) => call.text), state("a")], [["web", "web01"], "searching"]);
    run.stop();
});

test("slow sources leave lanes for the fast ones", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    let now = 0;
    context.mock.method(performance, "now", () => now);
    const { calls, run, settle } = searches();
    const slow = ["s1", "s2", "s3", "s4"];
    const all = (names, text) => Object.fromEntries(names.map((name) => [name, text]));
    run.want(all([...slow, "f1", "f2"], "web"));
    assert.equal(calls.length, LANES);
    now = 1001;
    context.mock.timers.tick(1001);
    calls.forEach((call) => call.answer({ state: "done", items: [] }));
    await settle();
    calls.forEach((call) => call.answer({ state: "done", items: [] }));
    await settle();
    calls.length = 0;
    run.want(all(slow, "other"));
    assert.equal(calls.length, SLOW_LANES);
    run.want(all([...slow, "f2"], "other"));
    assert.deepEqual(calls.slice(SLOW_LANES).map((call) => call.name), ["f2"]);
    run.stop();
});

test("a busy server is asked again, with the newest text and a pause that grows", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    let now = 0;
    context.mock.method(performance, "now", () => now);
    const { calls, run, settle, state } = searches();
    run.want({ a: "web" });
    calls[0].answer({ state: "busy" });
    await settle();
    run.want({ a: "web01" });
    assert.deepEqual([calls.length, state("a")], [1, "searching"]);
    now = 5000;
    context.mock.timers.tick(5000);
    assert.deepEqual(calls.map((call) => call.text), ["web", "web01"]);
    assert.equal(pauseAfter(3, 0.5) > pauseAfter(1, 0.5), true);
    assert.equal(pauseAfter(8, 1) <= 2000, true);
    assert.equal(pauseAfter(99, 0) > pauseAfter(8, 1), true);
    run.stop();
});

test("a source that finds no place for a long time says so, and another text starts anew", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    let now = 0;
    context.mock.method(performance, "now", () => now);
    context.mock.method(Math, "random", () => 0.5);
    const { calls, run, settle, state } = searches(3000);
    const busyFor = async (ms) => {
        for (const end = now + ms; now < end;) {
            calls.at(-1).answer({ state: "busy" });
            await settle();
            now += 1000;
            context.mock.timers.tick(1000);
        }
    };
    run.want({ a: "web" });
    await busyFor(3000 * PATIENCE - 2000);
    assert.equal(state("a"), "searching");
    run.want({ a: "web01" });
    await busyFor(3000 * PATIENCE - 2000);
    assert.equal(state("a"), "searching");
    await busyFor(10000);
    assert.equal(state("a"), "failed");
    run.stop();
});

test("the wait for a place starts anew with a text that is typed while the one before is on its way", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    context.mock.method(performance, "now", () => 9_000_000); // the page has been open for hours
    const { calls, run, settle, state, items } = searches(3000);
    run.want({ a: "web" });
    calls.at(-1).answer({ state: "done", items: [{ text: "web01" }] });
    await settle();
    run.want({ a: "web0" });
    run.want({ a: "web01" });
    calls.at(-1).answer({ state: "busy" });
    await settle();
    assert.deepEqual([state("a"), items("a").length, calls.length], ["searching", 1, 2]);
    run.stop();
});

test("a source that does not answer says so, and can be asked again", async (context) => {
    context.mock.timers.enable({ apis: ["setTimeout"] });
    const { calls, run, settle, state, items } = searches(3000);
    run.want({ a: "web" });
    context.mock.timers.tick(3000);
    assert.equal(state("a"), "failed");
    run.retry("a");
    assert.deepEqual([calls.length, state("a")], [2, "searching"]);
    calls[0].answer({ state: "done", items: ["late"] });
    await settle();
    assert.equal(state("a"), "searching");
    calls[1].answer({ state: "done", items: ["new"] });
    await settle();
    assert.deepEqual(items("a"), ["new"]);
    run.stop();
});

const view = (more) => ({ results: [], inside: null, query: { text: "", scope: null }, recent: [], groups: [], found: () => [], offered: [], help: [], places: placesOf({}), short: false, order: [], labels, ...more });
const entriesOf = (items, source = "item") => flatten(items, source, texts);
const matches = (entries) => entries.map((entry) => toAction(entry, () => {}));

test("an empty field shows what was used last, a text the matches and then each source", () => {
    const own = entriesOf([{ text: "Servers", section: "Pages" }]);
    const hit = entriesOf([{ text: "srv-web02" }], "found/Servers");
    assert.deepEqual(rowsOf(sectionsFor(view({ results: ["Pages", ...matches(own)], recent: own }))), ["# Used last", "Servers"]);
    const typed = view({ results: ["Pages", ...matches(own)], query: { text: "ser", scope: null }, groups: [{ name: "Servers", state: "done", href: "/all", totalCount: 30 }, { name: "Tickets", state: "failed" }], found: (name) => (name === "Servers" ? hit : []) });
    assert.deepEqual(rowsOf(sectionsFor(typed)), ["# Pages", "Servers", "# Servers", "srv-web02", "Show all 30", "# Tickets", "Try again"]);
    // every hit is there already
    assert.equal(rowsOf(sectionsFor({ ...typed, groups: [{ name: "Servers", state: "done", href: "/all", totalCount: 1 }] })).includes("Show all 1"), false);
    assert.deepEqual(rowsOf(sectionsFor({ ...typed, order: ["tickets"] })).slice(0, 2), ["# Tickets", "Try again"]);
});

test("the answers to a question show only inside it", () => {
    const own = entriesOf([{ text: "Restart", confirmText: "Sure?" }]);
    assert.deepEqual(rowsOf(sectionsFor(view({ results: matches(own.slice(1)), query: { text: "yes", scope: null } }))), []);
    assert.deepEqual(rowsOf(sectionsFor(view({ results: matches(own.slice(1)), inside: own[0] }))), ["# ", "Cancel", "Yes"]);
});

test("a source that failed is never 'Nothing found'", () => {
    const message = (groups) => {
        const shown = view({ query: { text: "web", scope: null }, groups });
        const sections = sectionsFor(shown);
        return messageOf(sections, { ...shown, searching: groups.some((group) => group.state === "searching") });
    };
    assert.equal(message([{ name: "A", state: "done" }]), "Nothing found");
    assert.equal(message([{ name: "A", state: "done" }, { name: "B", state: "failed" }]), "B does not answer");
    assert.equal(message([{ name: "A", state: "searching" }]), "Searching");
});

test("sources without a hit stand in the bar, in the list, or nowhere, and one that fails always shows", () => {
    const groups = [{ name: "Servers", state: "done" }, { name: "People", state: "done" }, { name: "Archive", state: "searching" }, { name: "Old", state: "failed" }];
    const hit = entriesOf([{ text: "Jonas Meyer" }], "found/People");
    const shown = (empty, searching) => {
        const places = placesOf({ emptySources: empty, searchingSources: searching });
        const sections = sectionsFor(view({ query: { text: "meyer", scope: null }, groups, places, found: (name) => (name === "People" ? hit : []) }));
        return [sections.map((section) => section.heading), barOf(groups, sections, places, labels).map((line) => `${line.label} ${line.names}`)];
    };
    assert.deepEqual(shown("Summary"), [["People", "Old"], ["Still searching: Archive", "Nothing found in: Servers"]]);
    assert.deepEqual(shown("Headings", "Headings"), [["Servers", "People", "Archive", "Old"], []]);
    assert.deepEqual(shown("Headings"), [["Servers", "People", "Old"], ["Still searching: Archive"]]);
    assert.deepEqual(shown("Summary", "Headings"), [["People", "Archive", "Old"], ["Nothing found in: Servers"]]);
    assert.deepEqual(shown("Hidden", "Hidden"), [["People", "Old"], []]);
    assert.deepEqual(shown("Hidden"), [["People", "Old"], ["Still searching: Archive"]]);
    const many = Array.from({ length: 20 }, (_, index) => ({ name: `S${index + 1}`, state: "done" }));
    const [line] = barOf(many, [], placesOf({}), labels);
    assert.deepEqual([line.names, line.all.split(", ").length], ["S1, S2, S3, S4, S5 and 15 more", 20]);
});

test("a source that is searched only on choice stands apart and says what Enter does", () => {
    const sections = sectionsFor(view({ query: { text: "meyer", scope: null }, offered: [{ name: "Old phone book", prefix: "old" }] }));
    assert.deepEqual([sections[0].heading, sections[0].apart, sections[0].rows[0].hint, sections[0].rows[0].description], ["Not searched yet", true, "Search meyer here", "Only when chosen"]);
});

const helpOf = (more = {}) => helpParts({
    palette: {}, hasDetails: false, labels,
    sources: [{ name: "Servers", prefix: "srv", description: "By name" }, { name: "People" }],
    own: entriesOf([{ text: "Overview", shortcut: "g o", href: "/overview" }, { text: "Manual", href: "https://example.com", inHelp: true }, { text: "Other" }]),
    ...more
});

test("the help shows the keys of the app, the sources, the keys of the palette and the app's own entries", () => {
    const parts = helpOf();
    assert.deepEqual(parts.map((part) => part.name), ["shortcuts", "sources", "keys", "more"]);
    assert.deepEqual([parts[1].rows[0].shortcut, parts[1].rows[0].target, parts[3].rows[0].of.id], [["srv:"], "Servers", "item/Manual"]);
    assert.equal(firstRow(helpSections({ parts, page: HELP, text: "", size: 8, labels }).flatMap((section) => section.rows), false).text, "Overview");
    // nothing to show, no part. One search without a name is no place to choose
    assert.deepEqual(helpOf({ own: [], palette: { oneSource: true } }).map((part) => part.name), ["keys"]);
    assert.equal(helpOf({ palette: { noShortcut: true } })[2].rows.length, parts[2].rows.length - 1);
});

test("a part of the help with many entries is one line that opens them, and typing finds them all the same", () => {
    const sources = Array.from({ length: 20 }, (_, index) => ({ name: `Source ${index + 1}`, description: index === 15 ? "Invoices" : "" }));
    const parts = helpOf({ sources });
    const show = (page, text = "") => helpSections({ parts, page, text, size: 8, labels });
    const line = show(HELP)[1];
    assert.deepEqual([line.heading, line.rows.length, line.rows[0].page, line.rows[0].hasItems, line.rows[0].description], ["", 1, "sources", true, "Source 1, Source 2, Source 3 and 17 more"]);
    assert.equal(show("sources")[0].rows.length, 20);
    assert.equal(pageTitle(parts, "sources", labels), "What you can search");
    assert.deepEqual(show(HELP, "invoi").flatMap((section) => section.rows).map((row) => row.text), ["Source 16"]);
});

test("the search finds the help and its parts by their words, and not by two letters", () => {
    const pages = (text) => helpFor(text, helpOf(), labels).map((entry) => entry.page);
    assert.deepEqual([pages("shortcuts"), pages("keys"), pages("help"), pages("ke"), pages("server")], [["shortcuts"], ["keys"], ["help"], [], []]);
    assert.deepEqual(["the", "this", "app", "you"].flatMap(pages), [], "a word inside a heading is an ordinary search");
    assert.deepEqual(pages("Keys in the"), ["keys"]);
    const first = (text, hits, searching) => firstRow([...hits, ...helpFor(text, helpOf(), labels)], searching)?.id;
    const hit = { id: "hit", text: "Keyser" };
    for (const text of ["key", "keys"]) assert.deepEqual([first(text, [], true), first(text, [hit], true), first(text, [hit], false)], [undefined, "hit", "hit"], "the help gives way to hits");
    assert.deepEqual([first("shortcuts", [], false), first("keyboard", [], false)], ["find/shortcuts", "find/shortcuts"]);
});

test("a copied text from the data is no HTML in PSU's message, whether the browser copies or not", async (t) => {
    const shown = [];
    let works = true;
    globalThis.window = { UniversalDashboard: { toaster: { show: ({ message }) => shown.push(message) } } };
    const before = Object.getOwnPropertyDescriptor(globalThis, "navigator");
    const copied = [];
    Object.defineProperty(globalThis, "navigator", { configurable: true, value: { clipboard: { writeText: async (text) => { if (!works) throw new Error("no"); copied.push(text); } } } });
    globalThis.document = { createElement: () => ({ style: {}, select() {}, remove() {} }), body: { append() {} }, execCommand: () => false };
    t.after(() => { delete globalThis.window; delete globalThis.document; Object.defineProperty(globalThis, "navigator", before); });
    const text = `<img src=x onerror="alert('1')"> & more`;
    const [entry] = flatten([{ text: "Copy", copyText: text }], "item", texts);
    const palette = { palette: {}, labels: { copied: "\"{text}\" is copied", copyFailed: "Not copied: {text}" } };
    await carryOut(entry, palette);
    works = false;
    await carryOut(entry, palette);
    const safe = "&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt; &amp; more";
    assert.deepEqual(shown, [`&quot;${safe}&quot; is copied`, `Not copied: ${safe}`]);
    assert.deepEqual(copied, [text], "the clipboard gets the text itself");
});

test("what was found before stays while it fits, also without accents", () => {
    assert.equal(stillFits({ text: "Zürich", description: "Office" }, "zur off"), true);
    assert.equal(stillFits({ text: "Zürich" }, "berlin"), false);
});

test("used last: newest first, each once, and something else in the storage is no error", () => {
    const store = new Map();
    const storage = { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
    const name = storageName("/portal/", "palette", "anna");
    assert.notEqual(name, storageName("/portal/", "palette", "ben"));
    assert.notEqual(name, storageName("/shop/", "palette", "anna"));
    writeRecent(storage, name, withRecent([{ id: "item/A" }, { id: "item/B" }], { id: "item/B" }, 5));
    assert.deepEqual(readRecent(storage, name), [{ id: "item/B" }, { id: "item/A" }]);
    for (const wrong of ["{", "7", "[null, 1, {\"found\": 2}]"]) {
        store.set(name, wrong);
        assert.deepEqual(readRecent(storage, name), []);
    }
    assert.deepEqual(readRecent(null, name), []);
    forgetRecent(null, name);
    forgetRecent({ removeItem: (key) => store.delete(key) }, name);
    assert.equal(store.has(name), false);
});

test("used last keeps a hit with an address for a signed-in reader, and never one with a script", () => {
    const [server, open] = entriesOf([{ text: "srv-web02", items: [{ text: "Open", href: "/servers/srv-web02" }] }], "found/Servers");
    assert.equal(toKeep(server, true), null);
    assert.equal(toKeep(open, false), null);
    assert.deepEqual([toKeep(open, true).source, toKeep(open, true).found.text], ["Servers", "srv-web02: Open"]);
    assert.equal(toKeep(entriesOf([{ text: "Restart", run: "1:2" }], "found/Servers")[0], true), null);
    assert.deepEqual(toKeep(entriesOf([{ text: "Dark" }])[0], false), { id: "item/Dark" });
});

test("used last keeps no hit that needs a role or asks first, and no description", () => {
    const keep = (item) => toKeep(entriesOf([{ text: "srv-web02", href: "/servers/srv-web02", ...item }], "found/Servers")[0], true);
    assert.deepEqual(Object.keys(keep({ description: "Anna, +49 30 12" }).found).sort(), ["href", "icon", "source", "text"]);
    assert.equal(keep({ restricted: true }), null);
    assert.equal(toKeep(entriesOf([{ text: "srv-web02", href: "/servers/srv-web02" }], "found/Servers")[0], true, ["Servers"]), null);
    assert.equal(keep({ confirmText: "Open it?" }), null);
});

test("what a reader typed and a source is called stays as it is in the texts", () => {
    const groups = [{ name: "$& and $1", state: "failed" }];
    const sections = sectionsFor({ results: [], inside: null, query: { text: "$&", scope: null }, recent: [], groups, found: () => [], offered: [], help: [], places: placesOf({}), short: true, few: true, order: [], labels });
    assert.deepEqual([sections.at(-1).rows[0].text, sections[0].failed], ["Search for $&", "$& and $1 does not answer"]);
});

test("Mod is Cmd on a Mac and Ctrl elsewhere", () => {
    assert.equal(toKbar("Mod+K"), "$mod+k");
    assert.deepEqual(keysOf("Mod+K", true), ["⌘", "K"]);
    assert.deepEqual(keysOf("Mod+Shift+P", false), ["Ctrl", "Shift", "P"]);
    assert.deepEqual(keysOf("$mod+d", false), ["Ctrl", "D"]);
});


test("a row counts as moved when another one stood in its place, not when rows follow below", () => {
    const moved = (before, after) => [...movedRows(before, after, new Map(), 5).keys()];
    assert.deepEqual(moved(["a", "b"], ["a", "b", "c"]), []);
    assert.deepEqual(moved(["a", "b", "d"], ["a", "b", "c", "d"]), ["c", "d"]);
    assert.deepEqual([...movedRows(["a", "b"], ["a", "b", "c"], new Map([["b", 1]]), 5)], [["b", 1]]);
});

test("Enter takes a hit, and a step of the palette only once no source can bring one", () => {
    const step = { id: "source/Old", step: "source" }, hit = { id: "hit" };
    assert.equal(firstRow([step], true), null);
    assert.equal(firstRow([step], false), step);
    assert.equal(firstRow([step, hit], true), hit);
    assert.equal(firstRow([], false), null);
    // a short text that could be searched
    const force = { id: "force", step: "force", target: "db", few: true }, item = (id, text, ...keywords) => ({ id, text, keywords, source: "item" });
    const dashboard = item("d", "Dashboard"), db = item("b", "DB servers"), tables = item("t", "Tables", "dbo");
    assert.deepEqual([firstRow([dashboard, force], false), firstRow([dashboard, db, force], false), firstRow([dashboard, tables, force], false)], [force, db, tables]);
    // a search that found something, and a text that is long enough, take the first hit as always
    const found = { id: "f", text: "srv-db", source: "found/Servers" };
    assert.deepEqual([firstRow([found, force], false), firstRow([dashboard, { ...force, few: false }], false)], [found, dashboard]);
});
