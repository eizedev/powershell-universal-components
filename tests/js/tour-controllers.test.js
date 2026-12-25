// How the tour module's controllers use driver.js: what a reader's clicks, a script's commands and other parts of
// the page lead to. driver.js is a stand-in here that records its calls, so no page and no package is needed;
// the real one runs in tests/browser/site.spec.mjs. Run: node --test tests/js/
import { registerHooks } from "node:module";
import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";

registerHooks({
    resolve: (name, context, next) => (/^driver\.js(\/|$)/.test(name) ? { url: "data:text/javascript,export const driver = 0, hints = 0, checklist = 0;", shortCircuit: true } : next(name, context))
});
const components = "../../modules/PowerShellUniversal.Component.Tour/Components";
const { createTour } = await import(`${components}/tourController.js`);
const { keepController } = await import(`${components}/keep.js`);
const { createChecklist } = await import(`${components}/checklistController.js`);
const { createHighlight } = await import(`${components}/highlightController.js`);
const { createHints, markOfGroup } = await import(`${components}/hintsController.js`);
const { isReady } = await import(`${components}/steps.js`);
const { onSignal, signal, startTour } = await import(`${components}/signals.js`);

function area() {
    const map = new Map();
    return { getItem: (k) => map.get(k) ?? null, setItem: (k, v) => void map.set(k, String(v)), removeItem: (k) => void map.delete(k) };
}

/** What driver.js lights up on the page. */
let lit;
/** driver.js' tour: `moves` says what it was told. */
function fakeDriver(options) {
    const moves = [];
    let isActive = false;
    const show = (index) => {
        isActive = true;
        options.onHighlightStarted?.(null, options.steps[index], { index });
    };
    let at = 0;
    const self = {
        options, moves, isActive: () => isActive, getState: () => undefined, getActiveElement: () => lit, refresh: () => moves.push("refresh"),
        drive: (index) => (moves.push("drive"), show(at = index)),
        moveNext: () => (moves.push("next"), at + 1 < options.steps.length ? show(++at) : self.destroy("done")),
        movePrevious: () => (moves.push("previous"), show(--at)),
        nudge: (text) => moves.push(`nudge ${text}`),
        highlight: () => moves.push("highlight"),
        destroy(reason = "api") {
            // as driver.js: before the first window there is nothing to end
            if (!isActive) return;
            isActive = false;
            options.onDestroyed(null, null, { reason });
        }
    };
    return self;
}

/** driver.js' checklist, which knows what is done also while it is hidden. */
function fakeList(options) {
    const done = new Set(options.completed);
    let isVisible = false;
    const progress = () => ({ completed: [...done], done: done.size, total: options.items.length });
    return {
        options, isVisible: () => isVisible, isOpen: () => false, getProgress: progress, open() {}, close() {},
        show: () => void (isVisible = true),
        hide: () => void (isVisible = false),
        complete(name) {
            if (done.has(name)) return;
            done.add(name);
            options.onItemComplete({ id: name });
            options.onProgress();
            if (done.size === options.items.length) options.onComplete();
        },
        uncomplete: (name) => (done.delete(name), options.onProgress()),
        reset: () => (done.clear(), options.onProgress())
    };
}

const settled = () => new Promise((resolve) => setTimeout(resolve, 5));
/** A script on the server whose answer the test gives. */
function script() {
    const waiting = [];
    const run = (payload) => new Promise((resolve) => waiting.push({ payload, resolve }));
    return Object.assign(run, { waiting });
}

let drivers;
let lists;
let id = 0;
let rootClasses;
beforeEach(() => {
    drivers = [];
    lists = [];
    rootClasses = new Set();
    const classList = { toggle: (name, isOn) => void rootClasses[isOn ? "add" : "delete"](name), contains: (name) => rootClasses.has(name) };
    const page = new EventTarget();
    const style = { getPropertyValue: () => "", setProperty() {} };
    const element = { matches: () => false, contains: () => false, getBoundingClientRect: () => ({ width: 9, height: 9 }), querySelector: () => ({ setAttribute() {} }), querySelectorAll: () => [], style, parentElement: null };
    element.parentElement = element;
    globalThis.window = Object.assign(page, { baseUrl: "", location: { pathname: "/machines" }, localStorage: area(), sessionStorage: area(), matchMedia: () => ({ matches: false }) });
    globalThis.document = { activeElement: null, body: null, documentElement: { classList }, getElementById: () => element, querySelector: () => null, querySelectorAll: () => [] };
    globalThis.getComputedStyle = () => style;
    globalThis.window.__psuTour = {
        driver: (options) => drivers[drivers.push(fakeDriver(options)) - 1],
        checklist: (options) => lists[lists.push(fakeList(options)) - 1],
        kept: new Map(), active: null
    };
});

const watchers = new Set();
class Observer {
    constructor(tell) { this.tell = () => tell([{ target: {} }]); }
    observe() { watchers.add(this.tell); }
    disconnect() { watchers.delete(this.tell); }
}
Object.assign(globalThis, { MutationObserver: Observer, ResizeObserver: Observer, requestAnimationFrame: setTimeout, cancelAnimationFrame: clearTimeout });

/** A page without the elements the parts point at; add() brings them and tells who watches it. */
function withoutElements() {
    const { getElementById } = globalThis.document;
    globalThis.document.getElementById = () => null;
    return {
        add() {
            globalThis.document.getElementById = getElementById;
            for (const tell of [...watchers]) tell();
        }
    };
}

const place = (props) => ({ props: () => props, element: () => ({}), showContent() {} });
/** A component on the page as useController puts it there; `shown` is what it draws. */
function mount(kind, props, create) {
    const shown = [];
    return Object.assign(keepController(kind, { props: () => props, element: {}, showContent: (content) => shown.push(content) }, create), { shown });
}
/** A tour on the page, with an id of its own so tests share nothing. */
function tourOf(props) {
    const own = { id: `tour${id++}`, steps: [{ title: "a" }, { title: "b" }, { title: "c" }], ...props };
    return Object.assign(mount("tour", own, createTour).controller, { id: own.id });
}
const checklistOf = (props) => createChecklist(place({ id: `list${id++}`, ...props }));

for (const name of ["onNextClick", "onPrevClick"]) {
    test(`a second click while -OnEnter runs does nothing (${name})`, async () => {
        const onEnter = script();
        const steps = [{ title: "a", onEnter: "enter" }, { title: "b" }, { title: "c", onEnter: "enter" }, { title: "d" }];
        const enter = Object.assign((payload) => (payload.index === 0 && !drivers[0]?.moves.length ? null : onEnter(payload)), {});
        const tour = tourOf({ steps, enter });
        tour.run({ action: "start" });
        await settled();
        drivers[0].options.onNextClick();
        await settled();
        assert.equal(tour.read().index, 1);
        drivers[0].options[name]();
        drivers[0].options[name]();
        await settled();
        assert.equal(onEnter.waiting.length, 1, "the app's script runs once");
        onEnter.waiting[0].resolve();
        await settled();
        assert.equal(tour.read().index, name === "onNextClick" ? 2 : 0, "one step, not two");
    });
}

test("-OnCheck keeps the reader with its text, and lets them go on after it", async () => {
    const check = script();
    const tour = tourOf({ steps: [{ title: "a", onCheck: "check" }, { title: "b" }], check });
    tour.run({ action: "start" });
    await settled();
    drivers[0].options.onNextClick();
    check.waiting[0].resolve("Please <b>type</b> a name.");
    await settled();
    assert.equal(drivers[0].moves.at(-1), "nudge Please &lt;b&gt;type&lt;/b&gt; a name.");
    drivers[0].options.onNextClick();
    check.waiting[1].resolve(true);
    await settled();
    assert.equal(tour.read().index, 1);
});

test("a tour a script stops before its first window ends, tells the app, and never shows", async () => {
    const enter = script();
    const ends = [];
    const tour = tourOf({ steps: [{ title: "a", onEnter: "enter" }], enter, onClose: (event) => ends.push(event.reason) });
    tour.run({ action: "start" });
    tour.run({ action: "stop" });
    enter.waiting[0].resolve();
    await settled();
    assert.deepEqual(ends, ["stopped"]);
    assert.deepEqual(drivers[0].moves, []);
    assert.equal(tour.read().state, "stopped");
});

test("a tour whose first step is on another page tells the app that it started, once and there", async (t) => {
    t.mock.timers.enable({ apis: ["setTimeout"] });
    globalThis.window.history = { pushState: (_state, _title, address) => void (globalThis.window.location.pathname = address) };
    globalThis.window.dispatchEvent = EventTarget.prototype.dispatchEvent.bind(globalThis.window);
    globalThis.PopStateEvent ??= class extends Event {};
    const starts = [];
    const tour = tourOf({ steps: [{ title: "a", page: "/order" }, { title: "b", page: "/order" }], onStart: (event) => starts.push(event.index) });
    tour.run({ action: "start" });
    assert.deepEqual(starts, []);
    for (let i = 0; i < 4; i++) t.mock.timers.tick(300);
    assert.equal(globalThis.window.location.pathname, "/order");
    assert.deepEqual(starts, [0]);
});

test("-OnClose tells a reader who went to another page from a script that stopped the tour", async () => {
    const ends = [];
    const tour = tourOf({ steps: [{ title: "a", page: "/machines" }], onClose: (event) => ends.push(event.reason) });
    tour.run({ action: "start" });
    await settled();
    globalThis.window.location.pathname = "/order";
    globalThis.window.dispatchEvent(new Event("popstate"));
    await settled();
    assert.deepEqual(ends, ["page"]);
});

test("a hint or an item learns whether its tour is on the page", async (t) => {
    const warn = t.mock.method(console, "warn", () => {});
    const tour = tourOf({});
    assert.equal(startTour(tour.id, "New-UDHint"), true);
    await settled();
    assert.equal(tour.read().state, "running");
    assert.equal(startTour("gone", "New-UDHint"), false);
    assert.match(warn.mock.calls[0].arguments[0], /New-UDHint.*gone/);
});

test("Escape ends a tour also while the focus is in a field, but first closes an open list", async () => {
    const tour = tourOf({});
    tour.run({ action: "start" });
    await settled();
    const escape = () => globalThis.window.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape" }));
    const opened = (css) => ({ getBoundingClientRect: () => ({ width: 9, height: 9 }), matches: () => css === "tooltip" });
    globalThis.document.querySelectorAll = () => [opened("list")];
    escape();
    assert.equal(tour.read().active, true);
    globalThis.document.querySelectorAll = () => [opened("tooltip")];
    escape();
    assert.equal(tour.read().active, false);
});

test("while a highlight waits for its element, a script, a tour or another highlight ends it for good", async () => {
    const enders = {
        script: (look) => look.run({ action: "hide" }),
        tour: () => tourOf({}).run({ action: "start" }),
        highlight: () => createHighlight(place({ id: "other", waitForElement: 0 })).run({ action: "show", changes: {} })
    };
    for (const [name, ender] of Object.entries(enders)) {
        const events = [];
        const page = withoutElements();
        const look = createHighlight(place({ id: "look", element: "later", onShow: () => events.push("show"), onHide: (event) => events.push(event.reason) }));
        look.run({ action: "show", changes: {} });
        assert.equal(look.read().active, true, name);
        assert.equal(drivers.length, 0, "the page stays as it is meanwhile");
        ender(look);
        page.add();
        await settled();
        assert.deepEqual(events, [], `${name}: the app hears of nothing that never showed`);
        assert.equal(look.read().active, false, name);
        drivers.length = 0;
    }
});

test("a highlight shows when its element comes, or after its patience, and -HideAfter counts from then", async () => {
    const events = [];
    const props = { id: "look", title: "Here", element: "later", hideAfter: 20, onShow: () => events.push("show"), onHide: () => events.push("hide") };
    const page = withoutElements();
    createHighlight(place(props)).run({ action: "show", changes: {} });
    await new Promise((resolve) => setTimeout(resolve, 30));
    assert.deepEqual(events, []);
    page.add();
    await settled();
    assert.deepEqual(events, ["show"]);
    await new Promise((resolve) => setTimeout(resolve, 40));
    assert.deepEqual(events, ["show", "hide"]);
    withoutElements();
    createHighlight(place({ ...props, waitForElement: 10 })).run({ action: "show", changes: {} });
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.deepEqual(events, ["show", "hide", "show"]);
});

test("a highlight without a word shows nothing when its element never comes, and the console says so", async (t) => {
    const warn = t.mock.method(console, "warn", () => {});
    withoutElements();
    const look = createHighlight(place({ id: "look", element: "later", waitForElement: 10 }));
    look.run({ action: "show", changes: {} });
    await new Promise((resolve) => setTimeout(resolve, 20));
    assert.equal(drivers.length, 0);
    assert.equal(look.read().active, false);
    assert.match(warn.mock.calls[0].arguments[0], /"later".*"look"/);
});

test("a highlight without a word takes the focus off the button behind the dimmed page", () => {
    let blurs = 0;
    const lightUp = (props) => {
        globalThis.document.activeElement = { blur: () => (blurs += 1) };
        createHighlight(place({ id: "look", element: "chip", ...props })).run({ action: "show", changes: {} });
        drivers.at(-1).options.onHighlighted();
        return blurs;
    };
    assert.equal(lightUp({ title: "Here" }), 0, "the window has the focus");
    assert.equal(lightUp({ focus: "None" }), 0);
    assert.equal(lightUp({}), 1);
    globalThis.document.activeElement = null;
});

test("a highlight without a word leaves the focus in the element it lights up", (t) => {
    const field = { blur: () => assert.fail("the reader types here") };
    globalThis.document.activeElement = field;
    t.after(() => (globalThis.document.activeElement = null));
    createHighlight(place({ id: "look", element: "chip" })).run({ action: "show", changes: {} });
    t.mock.method(globalThis.document.getElementById("chip"), "contains", (other) => other === field);
    drivers.at(-1).options.onHighlighted();
});

test("a highlight without a word ends with a click on the page, whatever -OverlayClick says", () => {
    const behaviourOf = (props) => {
        createHighlight(place({ id: "look", overlayClick: "None", ...props })).run({ action: "show", changes: {} });
        return drivers.at(-1).options.overlayClickBehavior;
    };
    assert.equal(behaviourOf({}), "close");
    assert.equal(behaviourOf({ title: "Here" }), "none");
    assert.equal(behaviourOf({ noClose: true }), "none");
});

test("the light of a tour follows its element, and goes out while the element is away", async () => {
    let box = { x: 0, y: 10, width: 20, height: 20 };
    lit = { getBoundingClientRect: () => box };
    const tour = tourOf({});
    tour.run({ action: "start" });
    await settled();
    const after = async (next, patience = 5) => {
        box = next;
        drivers[0].moves.length = 0;
        for (const tell of [...watchers]) tell();
        await new Promise((resolve) => setTimeout(resolve, patience));
        return { moves: [...drivers[0].moves], isLost: rootClasses.has("udtour-lost") };
    };
    const away = { x: 0, y: 0, width: 0, height: 0 };
    assert.deepEqual(await after({ ...box, y: 60 }), { moves: ["refresh"], isLost: false });
    assert.deepEqual(await after(away), { moves: [], isLost: false }, "PSU may only draw it again");
    assert.deepEqual(await after({ x: 0, y: 60, width: 20, height: 20 }, 350), { moves: ["refresh"], isLost: false }, "a scroll meanwhile took the light");
    assert.deepEqual(await after(away, 350), { moves: ["refresh"], isLost: true });
    assert.deepEqual(await after({ x: 0, y: 60, width: 20, height: 20 }), { moves: ["refresh"], isLost: false }, "back at the same place");
    assert.deepEqual(await after(away, 350), { moves: ["refresh"], isLost: true });
    tour.run({ action: "stop" });
    await settled();
    assert.equal(rootClasses.has("udtour-lost"), false, "nothing stays behind");
    lit = undefined;
});

test("a checklist ticks a tour finished earlier or on another page, tells the app once, and a reset stays", async () => {
    const done = [];
    const props = { id: `list${id++}`, items: [{ name: "a", title: "A", tour: "early" }, { name: "b", title: "B" }], onItemComplete: (event) => done.push(event.item) };
    globalThis.window.localStorage.setItem("psu-tour|tour|early", JSON.stringify({ state: "finished", step: 0, at: Date.now() - 1000 }));
    let list = createChecklist(place(props));
    await settled();
    assert.deepEqual(list.read().completed, ["a"]);
    list.destroy();
    list = createChecklist(place(props));
    await settled();
    assert.deepEqual(done, ["a"], "the next visit does not tell it again");
    list.run({ action: "reset" });
    list.destroy();
    list = createChecklist(place(props));
    await settled();
    assert.deepEqual(list.read().completed, [], "the tour was finished before the reset");
});

test("a tour that ends before the checklist is there still counts", async () => {
    const list = checklistOf({ items: [{ name: "a", title: "A", tour: "quick" }, { name: "b", title: "B" }] });
    signal("ended", { id: "quick", state: "finished" });
    await settled();
    assert.deepEqual(list.read().completed, ["a"]);
});

test("-HideWhenComplete: gone once all is done, back after a reset", async () => {
    const list = checklistOf({ hideWhenComplete: true, items: [{ name: "a", title: "A" }] });
    await settled();
    assert.equal(lists[0].isVisible(), true);
    list.run({ action: "complete", items: ["a"] });
    assert.equal(lists[0].isVisible(), false);
    list.run({ action: "reset" });
    assert.equal(lists[0].isVisible(), true);
});

test("a checklist follows items PSU loaded again and keeps the ticks", async () => {
    const props = { id: `list${id++}`, items: [{ name: "a", title: "A" }, { name: "b", title: "B" }] };
    const list = createChecklist(place(props));
    await settled();
    list.run({ action: "complete", items: ["a"] });
    props.items = [{ name: "a", title: "A" }, { name: "b", title: "B", completed: true }, { name: "c", title: "C" }];
    list.update();
    assert.deepEqual({ completed: list.read().completed.sort(), total: list.read().total }, { completed: ["a", "b"], total: 3 });
});

test("a tick the reader took away stays away on the next page, until the tour is finished again", async () => {
    const done = [];
    const props = { id: `list${id++}`, items: [{ name: "a", title: "A", tour: "early", allowManual: true }], onItemComplete: (event) => done.push(event.item) };
    const finish = (at) => globalThis.window.localStorage.setItem("psu-tour|tour|early", JSON.stringify({ state: "finished", step: 0, at }));
    const nextPage = async () => {
        const list = createChecklist(place(props));
        await settled();
        return list;
    };
    finish(Date.now() - 1000);
    await nextPage();
    lists[0].uncomplete("a");
    assert.deepEqual((await nextPage()).read().completed, []);
    assert.deepEqual(done, ["a"]);
    finish(Date.now() + 1000);
    assert.deepEqual((await nextPage()).read().completed, ["a"]);
});

test("PSU mounts a tour again: it runs on, and its PSU components show in the new one", async () => {
    const props = { id: `tour${id++}`, steps: [{ title: "a", content: ["x"] }, { title: "b", content: ["y"] }] };
    const before = mount("tour", props, createTour);
    before.controller.run({ action: "start" });
    await settled();
    const content = { host: {}, content: ["x"] };
    globalThis.window.__psuTour.kept.get(`tour|${props.id}`).content = content;
    before.release();
    const after = mount("tour", props, createTour);
    await settled();
    assert.equal(after.controller.read().active, true);
    assert.deepEqual(after.shown, [content]);
    after.controller.run({ action: "stop" });
    assert.equal(after.shown.at(-1), null);
    after.release();
    await settled();
    assert.equal(globalThis.window.__psuTour.kept.size, 0, "a component that left is forgotten");
});

test("a component follows new items, and only those", () => {
    let updates = 0;
    const kept = mount("list", { id: "a" }, () => ({ update: () => updates++ }));
    for (const parts of ["1", "1", "2"]) kept.update(parts);
    assert.equal(updates, 1);
});

test("the tour asked for last wins, also while the one before still waits for its first window", async () => {
    const enter = script();
    const ends = [];
    const slow = tourOf({ steps: [{ title: "a", onEnter: "enter" }], enter, onClose: (event) => ends.push(event.reason) });
    const quick = tourOf({});
    slow.run({ action: "start" });
    quick.run({ action: "start" });
    enter.waiting[0].resolve();
    await settled();
    assert.deepEqual([slow.read().active, quick.read().active, ends], [false, true, ["stopped"]]);
    assert.equal(globalThis.window.__psuTour.active, quick.id);
});

test("-AutoStart leaves a reader on the page they came for, and starts on the page of the first step", async () => {
    let look;
    globalThis.MutationObserver = class { constructor(run) { look = () => run([{ target: {} }]); } observe() {} disconnect() {} };
    globalThis.ResizeObserver = class { observe() {} disconnect() {} };
    globalThis.requestAnimationFrame = (run) => setTimeout(run, 0);
    globalThis.cancelAnimationFrame = clearTimeout;
    globalThis.window.location.pathname = "/order";
    const tour = tourOf({ autoStart: true, steps: [{ title: "a", page: "/machines" }] });
    await settled();
    look();
    await settled();
    assert.equal(tour.read().active, false);
    assert.equal(globalThis.window.location.pathname, "/order");
    globalThis.window.location.pathname = "/machines";
    look();
    await settled();
    await settled();
    assert.equal(tour.read().active, true);
});

test("a highlight ends a tour that still waits for its first window", async () => {
    const enter = script();
    const ends = [];
    const tour = tourOf({ steps: [{ title: "a", onEnter: "enter" }], enter, onClose: (event) => ends.push(event.reason) });
    tour.run({ action: "start" });
    createHighlight(place({ id: "look", element: "x" })).run({ action: "show", changes: {} });
    enter.waiting[0].resolve();
    await settled();
    assert.deepEqual([ends, tour.read().active], [["stopped"], false]);
});

test("a step asks for nothing once its value is right or it was done, but an action stays an action", () => {
    const field = (value) => ({ value, type: "text", matches: (css) => css.startsWith("input"), querySelector: () => null, querySelectorAll: () => [] });
    const ready = (value, step, before = {}) => isReady(field(value), step, before);
    const always = { advanceOn: "Change", expectedValue: "Lab", requireAction: true };
    const site = { advanceOn: "Change", expectedValue: "Lab" };
    assert.equal(ready("lab", site), true);
    assert.equal(ready("Paris", site, { wasDone: true }), false);
    assert.equal(ready("lab", site, { buttons: [] }), false, "no button leads on");
    assert.equal(isReady(undefined, { ...site, element: "site" }, {}), true, "nobody can do a step whose element is missing");
    assert.equal(ready("lab", always), false);
    assert.equal(ready("lab", always, { wasDone: true }), true, "done in this tour is done");
    for (const advanceOn of ["Submit", "KeyPress", "Click"]) assert.equal(ready("lab", { ...site, advanceOn }), false, advanceOn);
    assert.equal(ready("x", { advanceOn: "Change" }), false);
    assert.equal(ready("x", { advanceOn: "Change" }, { wasDone: true }), true);
});

/** A field of the page that holds a value, with real events. */
function fieldOf(value, type = "text") {
    const isList = type === "list";
    const field = Object.assign(new EventTarget(), {
        value, type, checked: true, isOpen: isList, querySelectorAll: () => [],
        matches: (css) => (isList && css.includes(".MuiSelect-select")) || (type === "radio" && css.includes(type)) || css === "input, textarea, select",
        querySelector: (css) => ((css.includes("aria-expanded") && field.isOpen) || (type === "picker" && css.includes("CalendarIcon")) ? {} : null),
        fire: (name, more) => field.dispatchEvent(Object.assign(new Event(name), more))
    });
    return field;
}

/** An entry of an opened list. */
const entry = (isChosen) => ({ closest: (css) => (css.includes("option") ? { textContent: isChosen ? "lab" : "Paris" } : null) });
/** A click or a key anywhere on the page. */
const onPage = async (type, target, key) => {
    globalThis.document.dispatchEvent(Object.defineProperty(Object.assign(new Event(type), { key }), "target", { value: target }));
    await settled();
};

/** Shows a step at a field, and says what the window asks for and what the tour did. */
function stepAt(field, step, tour = {}) {
    globalThis.document = Object.assign(new EventTarget(), globalThis.document);
    tourOf({ ...tour, steps: [{ title: "a", advanceOn: "Change", expectedValue: "Lab", feedback: "Lab, please.", ...step }, { title: "b" }] }).run({ action: "start" });
    const driver = Object.assign(drivers.at(-1), { advance: () => driver.moves.push("advance") });
    const popover = {};
    const show = (index) => (popover.instruction = undefined, driver.options.onHighlightStarted(field, { popover }, { index }));
    show(0);
    const count = (name) => driver.moves.filter((move) => move.startsWith(name)).length;
    return { popover, show, options: driver.options.steps[0], advanced: () => count("advance"), nudged: () => count("nudge"), leaveWith: (values) => {
        Object.assign(field, values);
        driver.options.steps[0].advanceOn.when(field, null, { event: { type: "change" } });
    } };
}

test("-RequireAction asks although the value is right, also without -Instruction; a step's own wins", () => {
    const asks = (tour, step) => stepAt(fieldOf("lab"), step, tour).popover.instruction;
    const [on, off] = [{ requireAction: true }, { requireAction: false }];
    assert.equal(asks({}, { instruction: "Choose Lab." }), undefined);
    assert.equal(asks({}, { instruction: "Choose Lab.", ...on }), "Choose Lab.");
    assert.match(asks(on, {}), /Do this step/);
    assert.equal(asks(on, { instruction: "Choose Lab.", ...off }), undefined);
    assert.equal(asks(on, { advanceOn: undefined }), undefined, "a step without an action asks for none");
    const { popover, options, show } = stepAt(fieldOf("lab"), {}, on);
    assert.match(options.popover.instruction, /Do this step/, "driver.js knows it as an action step");
    assert.equal(typeof options.onInteraction, "function");
    show(1);
    show(0);
    assert.equal(popover.instruction, undefined, "a step that was done asks for nothing on the way back");
});

test("-RequireAction: unticking a box is no mistake once, a wrong value elsewhere always is", () => {
    const on = { requireAction: true };
    const box = stepAt(fieldOf("on", "checkbox"), { ...on, expectedValue: "true" });
    box.leaveWith({ checked: false });
    assert.equal(box.nudged(), 0);
    box.leaveWith({ checked: false });
    assert.equal(box.nudged(), 1);
    const text = stepAt(fieldOf("lab"), on);
    text.leaveWith({ value: "Paris" });
    assert.equal(text.nudged(), 1);
});

test("doing a step again counts once, though the page has no change event", async () => {
    // -RequireAction, with and without a value to expect, and a step without the button Next
    for (const step of [{ requireAction: true }, { requireAction: true, expectedValue: undefined }, { buttons: [] }]) {
        const text = fieldOf("lab");
        const typed = stepAt(text, step);
        text.fire("focusout");
        assert.equal(typed.advanced(), 0, "only passing through is not doing it");
        text.fire("input");
        text.fire("focusout");
        assert.equal(typed.advanced(), 1);
        text.fire("input");
        text.fire("change");
        text.fire("focusout");
        assert.equal(typed.advanced(), 1, "a change event is for driver.js");

        for (const [type, key] of [["click"], ["keydown", "Enter"]]) {
            const chosen = stepAt(fieldOf("lab", "list"), step);
            await onPage(type, entry(true), key);
            assert.equal(chosen.advanced(), 1, `${type} ${key}`);
        }
    }
    // without a value to expect and without -RequireAction, typing and taking it back is no change
    const plain = fieldOf("lab");
    const taken = stepAt(plain, { expectedValue: undefined });
    plain.fire("input");
    plain.fire("focusout");
    assert.equal(taken.advanced(), 0);
    // the radio button that is on is a choice of its own
    const group = fieldOf("lab", "radio");
    const kept = stepAt(group, { expectedValue: undefined });
    group.fire("click");
    await settled();
    assert.equal(kept.advanced(), 1);
    const day = stepAt(fieldOf("lab", "picker"), { requireAction: true });
    await onPage("click", { closest: () => null });
    assert.equal(day.advanced(), 0);
    await onPage("click", { closest: (css) => (css.includes("MuiPickersDay") ? {} : null) });
    assert.equal(day.advanced(), 1);
    // with a button OK, only that ends the choice
    const ok = { contains: (target) => target.isOk };
    const inPicker = (more) => ({ ...more, closest: (css) => (css.includes("MuiPickersLayout") ? { querySelector: () => ok } : {}) });
    const date = stepAt(fieldOf("lab", "picker"), { requireAction: true });
    await onPage("click", inPicker({ isOk: false }));
    assert.equal(date.advanced(), 0);
    await onPage("click", inPicker({ isOk: true }));
    assert.equal(date.advanced(), 1);
    const empty = stepAt(fieldOf("", "picker"), { expectedValue: undefined });
    await onPage("click", inPicker({ isOk: true }));
    assert.equal(empty.advanced(), 0, "OK without a date is no choice");
    const radio = fieldOf("lab", "radio");
    const clicked = stepAt(radio, { requireAction: true, expectedValue: "true" });
    radio.fire("click");
    await settled();
    assert.equal(clicked.advanced(), 1);
});

test("what is no choice of the list's own entry does not count as doing it again", async () => {
    const list = fieldOf("lab", "list");
    const step = stepAt(list, { requireAction: true });
    await onPage("click", { closest: () => null });
    await onPage("click", entry(false));
    await onPage("keydown", entry(true), " ");
    await onPage("keyup", entry(true), " "); // MUI opens with Space, and the key comes up on the chosen entry
    await onPage("keydown", entry(true), "ArrowDown");
    list.isOpen = false;
    await onPage("click", entry(true));
    assert.equal(step.advanced(), 0);
    list.isOpen = true;
    list.value = "Paris";
    await onPage("click", entry(true));
    assert.deepEqual([step.advanced(), step.nudged()], [0, 1]);

    const strict = stepAt(fieldOf("lab", "list"), { requireAction: true, strict: true });
    await onPage("click", entry(true));
    assert.equal(strict.advanced(), 0, "-Strict takes no click of a script");
});

test("a step whose element is missing holds nobody, and does not count as done", async () => {
    const asked = { title: "a", element: "site", advanceOn: "Change", instruction: "Choose Lab." };
    const steps = [{ buttons: ["Previous"], disabledButtons: ["Next"] }, { expectedValue: "Lab" }, { expectedPattern: "^Lab$" }, { requireAction: true }, { onCheck: "check" }];
    for (const more of steps) {
        const tour = tourOf({ steps: [{ ...asked, ...more }, { title: "b" }], check: () => assert.fail("nothing to check") });
        tour.run({ action: "start" });
        const driver = drivers.at(-1);
        // the stand-in driver.js has for it
        driver.getActiveElement = () => fieldOf("");
        const { showButtons = ["next"], disableButtons = [] } = driver.options.steps[0].popover;
        assert.ok(showButtons.includes("next") && !disableButtons.includes("next"), "Next is there");
        driver.options.onNextClick();
        await settled();
        assert.equal(tour.read().index, 1, JSON.stringify(more));
        tour.run({ action: "stop" });
    }
    const { popover } = stepAt(fieldOf("lab"), { element: "site", requireAction: true });
    const show = (target, index) => (popover.instruction = undefined, drivers.at(-1).options.onHighlightStarted(target, { popover }, { index }));
    show(undefined, 0);
    show(fieldOf("lab"), 1);
    show(fieldOf("lab"), 0);
    assert.match(popover.instruction, /Do this step/, "its element is there now");
});

test("only a click beside a step that still asks is a wrong turn, and none in an opened list", () => {
    const outside = (step, isInList) => step.options.onInteraction(null, null, { region: "outside", event: { target: { closest: () => (isInList ? {} : null) } } });
    const asking = stepAt(fieldOf("lab"), { requireAction: true });
    outside(asking, true);
    assert.equal(asking.nudged(), 0);
    outside(asking, false);
    assert.equal(asking.nudged(), 1);
    const ready = stepAt(fieldOf("lab"), { instruction: "Choose Lab." });
    outside(ready, false);
    assert.equal(ready.nudged(), 0);
});

/** Every text in the options driver.js gets, also in what it is told later. */
function textsIn(value, found = []) {
    if (typeof value === "string") found.push(value);
    else if (value && typeof value === "object") for (const [key, part] of Object.entries(value)) if (key !== "data" && !/label/i.test(key)) textsIn(part, found);
    return found;
}

test("no text of an app reaches driver.js as HTML", async () => {
    const evil = "<img src=x onerror=alert(1)>";
    const texts = (names) => Object.fromEntries(names.map((name) => [name, `${name}${evil}`]));
    const count = (options, names) => {
        const all = textsIn(options);
        assert.ok(!all.some((text) => text.includes("<img")), all.find((text) => text.includes("<img")));
        for (const name of names) assert.ok(all.some((text) => text.includes(`${name}&lt;img`)), `${name} is there`);
    };
    const labels = texts(["next", "previous", "done", "progress", "checklist", "checklistProgress", "launcherProgress", "gotIt"]);
    const step = ["title", "text", "instruction", "nextText", "previousText", "doneText"];
    const tour = tourOf({ labels, steps: [texts(step), texts(step)] });
    tour.run({ action: "start" });
    await settled();
    count(drivers[0].options, [...step, "next", "previous", "done", "progress"]);
    // the step the reader is on gets its instruction anew
    for (const { popover } of drivers[0].options.steps) assert.ok(popover.instruction.startsWith("instruction&lt;img"));

    const list = ["title", "text", "launcherText", "completeTitle", "completeText", "completeLauncherText"];
    checklistOf({ labels, ...texts(list), items: [{ name: "a", title: `item${evil}`, text: `about${evil}` }] });
    await settled();
    count(lists[0].options, [...list, "item", "about", "checklistProgress", "launcherProgress"]);

    const groups = [];
    globalThis.window.__psuTour.hints = (options) => (groups.push(options), { show() {}, hide() {}, refresh() {}, getActive: () => undefined });
    globalThis.MutationObserver ??= class { observe() {} disconnect() {} };
    globalThis.CSS ??= { escape: String };
    const hints = createHints(place({ id: "hints", labels, hints: [{ name: "a", element: "x", ...texts(["title", "text", "buttonText"]) }, { name: "b", element: "x", title: "b" }] }));
    await settled();
    hints.destroy();
    count(groups[0], ["title", "text", "buttonText", "gotIt"]);
});

test("two hint groups never share a class, and it holds no space", () => {
    const marks = ["a b", "a-b", "a_b", "a_32_b", "ab"].map(markOfGroup);
    assert.equal(new Set(marks).size, marks.length);
    assert.ok(marks.every((mark) => !/\s/.test(mark)));
});

test("-NoClose: no button and no key closes the tour", async () => {
    const tour = tourOf({ noClose: true, buttons: ["Next", "Close"] });
    tour.run({ action: "start" });
    await settled();
    assert.equal(drivers[0].options.allowClose, false);
    assert.deepEqual(drivers[0].options.showButtons, ["next"]);
    globalThis.window.dispatchEvent(Object.assign(new Event("keydown", { cancelable: true }), { key: "Escape" }));
    assert.equal(tour.read().active, true);
});

test("a web address of an item opens without a way back to the app", async () => {
    const opened = [];
    globalThis.window.open = (...what) => opened.push(what);
    checklistOf({ items: [{ name: "a", title: "a", href: "https://example.com/" }] });
    await settled();
    lists[0].options.items[0].action();
    await settled();
    assert.deepEqual(opened, [["https://example.com/", "_blank", "noopener"]]);
});

test("a signal says whether someone took it", () => {
    assert.equal(signal("start", { id: "x" }), false);
    const stop = onSignal("start", () => true);
    assert.equal(signal("start", { id: "x" }), true);
    stop();
    assert.equal(signal("start", { id: "x" }), false);
});
