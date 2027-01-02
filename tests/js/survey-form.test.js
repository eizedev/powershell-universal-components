// The form of the Survey module on the real survey-core, without a browser: lists with slow and failing
// scripts, the way through the steps, what the scripts get, Set-UDSurvey. Needs the module's packages:
// skipped where they are not installed, run without skips by the build job in ci.yml.
import { test } from "node:test";
import assert from "node:assert/strict";
import { formOf, list, settle, skip, source } from "./survey-form-setup.js";

const VCENTER = { pages: [
    { name: "vCenter", elements: [list("vcenter", { isRequired: true, choices: ["with", "without", "broken"] })] },
    { name: "Datacenter", elements: [list("datacenter", { isRequired: true, hideIfChoicesEmpty: true })] },
    { name: "Cluster", elements: [list("cluster", { isRequired: true })] }
] };
const VCENTER_LISTS = [source("datacenter", "datacenters", ["vcenter"]), source("cluster", "clusters", ["vcenter", "datacenter"])];
const vcenterScripts = (delay = 0) => ({
    async datacenters({ Context }) {
        await settle(delay);
        if (Context.vcenter === "broken") return { type: "error", errorRecords: [{}] };
        return JSON.stringify(Context.vcenter === "with" ? ["dc1", "dc2"] : []);
    },
    clusters: ({ Context }) => JSON.stringify([`${Context.vcenter}-${Context.datacenter ?? "none"}`])
});

test("a vCenter without datacenters hides the datacenter step, and the cluster list still loads", { skip }, async () => {
    const form = await formOf(VCENTER, { sources: VCENTER_LISTS, scripts: vcenterScripts() });
    assert.deepEqual(form.steps(), ["vCenter", "Datacenter", "Cluster"], "a list that waits hides nothing");
    form.field("vcenter").value = "without";
    await settle(30);
    assert.deepEqual(form.steps(), ["vCenter", "Cluster"]);
    assert.deepEqual(form.choices("cluster"), ["without-none"]);
    assert.ok(!("datacenter" in form.called("clusters")[0].Context), "an empty field is not in the context");
    await form.next();
    assert.equal(form.step(), "Cluster");
    // and back to one that has some: the cluster list waits for the datacenter again
    form.field("vcenter").value = "with";
    await settle(30);
    assert.deepEqual(form.steps(), ["vCenter", "Datacenter", "Cluster"]);
    assert.equal(form.state("cluster"), "waiting");
    assert.equal(form.called("clusters").length, 1);
});

test("Next waits for a slow list that decides about the next step", { skip }, async () => {
    const form = await formOf(VCENTER, { sources: VCENTER_LISTS, scripts: vcenterScripts(40) });
    form.field("vcenter").value = "without";
    form.survey.nextPage();
    await settle(10);
    assert.equal(form.step(), "vCenter", "the list is still loading");
    assert.ok(form.steps().includes("Datacenter"), "a step does not disappear while its list loads");
    await settle(80);
    assert.equal(form.step(), "Cluster");
});

test("a failed list keeps its step, blocks Next and loads again on request", { skip }, async () => {
    const scripts = vcenterScripts();
    const form = await formOf(VCENTER, { sources: VCENTER_LISTS, scripts });
    form.field("vcenter").value = "broken";
    await form.next();
    assert.equal(form.step(), "Datacenter");
    assert.equal(form.state("datacenter"), "failed");
    assert.equal(form.state("cluster"), "waiting");
    await form.next();
    assert.equal(form.step(), "Datacenter");
    scripts.datacenters = () => "[]";
    form.lists.retry(form.field("datacenter"));
    await settle(30);
    assert.deepEqual(form.steps(), ["vCenter", "Cluster"]);
    assert.equal(form.state("cluster"), "loaded");
});

test("the answer of an older request never replaces a newer one", { skip }, async () => {
    const form = await formOf({ elements: [{ type: "text", name: "a" }, list("b")] }, {
        sources: [source("b", "load", ["a"])],
        scripts: { load: async ({ Context }) => { await settle(Context.a === "slow" ? 30 : 1); return JSON.stringify([Context.a ?? "empty"]); } }
    });
    form.field("a").value = "slow";
    await settle(2);
    form.field("a").value = "fast";
    await settle(50);
    assert.deepEqual(form.choices("b"), ["fast"]);
});

test("a dependent answer stays while its new list offers it", { skip }, async () => {
    const lists = { x: ["both", "x"], y: ["both", "y"] };
    const make = (clearDependent) => formOf({ elements: [{ type: "text", name: "a" }, list("b"), { type: "checkbox", name: "c" }] }, {
        sources: [source("b", "load", ["a"]), source("c", "load", ["a"])], clearDependent, context: { a: "x", b: "both", c: ["both", "x"] },
        scripts: { load: ({ Context }) => JSON.stringify(lists[Context.a] ?? []) }
    });
    const form = await make(false);
    await settle(30);
    assert.deepEqual(form.answers(), { a: "x", b: "both", c: ["both", "x"] }, "a restored answer waits for its list");
    form.field("a").value = "y";
    await settle(30);
    assert.deepEqual(form.answers(), { a: "y", b: "both", c: ["both"] });
    form.field("b").value = "y";
    form.field("a").value = "x";
    await settle(30);
    assert.deepEqual(form.answers(), { a: "x", c: ["both"] });

    const clearing = await make(true);
    await settle(30);
    assert.equal(clearing.answers().b, "both", "restoring clears nothing");
    clearing.field("a").value = "y";
    await settle(30);
    assert.deepEqual(clearing.answers(), { a: "y" }, "-ClearDependent clears what is still offered too");
});

test("lists in a repeating group are kept per entry and get the entry as Item", { skip }, async () => {
    const form = await formOf({ elements: [{ type: "paneldynamic", name: "disks", panelCount: 2, templateElements: [{ type: "text", name: "tier" }, list("store", { hideIfChoicesEmpty: true })] }] }, {
        sources: [source("store", "stores", [], { group: "disks", itemDependsOn: ["tier"] })],
        scripts: { stores: ({ Item }) => JSON.stringify(Item.tier ? [`ds-${Item.tier}`] : []) }
    });
    await settle(30);
    const [first, second] = form.field("disks").panels.map((p) => ({ tier: p.getQuestionByName("tier"), store: p.getQuestionByName("store") }));
    assert.equal(first.store.isVisible, false);
    first.tier.value = "fast";
    await settle(30);
    assert.deepEqual(first.store.choices.map((c) => c.value), ["ds-fast"]);
    assert.deepEqual([first.store.isVisible, second.store.isVisible], [true, false]);
    assert.deepEqual(form.called("stores").at(-1).Item, { tier: "fast" });
    const kept = form.lists.keep();
    assert.deepEqual(Object.keys(kept).sort(), ["disks[0].store", "disks[1].store"]);
});

test("a remount takes over loaded lists without asking the scripts again", { skip }, async () => {
    const first = await formOf(VCENTER, { sources: VCENTER_LISTS, scripts: vcenterScripts(), context: { vcenter: "with", datacenter: "dc1", cluster: "with-dc1" } });
    await settle(30);
    const again = await formOf(VCENTER, { sources: VCENTER_LISTS, scripts: vcenterScripts(), kept: { ...first.keep(), step: "Cluster" } });
    await settle(30);
    assert.equal(again.calls.length, 0);
    assert.equal(again.step(), "Cluster");
    assert.deepEqual(again.answers(), { vcenter: "with", datacenter: "dc1", cluster: "with-dc1" });
});

test("scripts get the visible answers: no hidden field, signatures only at the end", { skip }, async () => {
    const form = await formOf({
        elements: [
            { type: "boolean", name: "backup", defaultValue: false }, { type: "text", name: "when", visibleIf: "{backup}" },
            { type: "signaturepad", name: "sign" }, { type: "text", name: "Host" }, { type: "text", name: "day", inputType: "date" }
        ],
        calculatedValues: [{ name: "label", expression: "{Host} + '-1'", includeIntoResult: true }]
    }, { context: { HOST: "srv", when: "x", day: "2026-12-24T00:00:00", sign: "data:image/png;base64,A", unknown: 1 } });
    assert.deepEqual(form.answers(), { backup: false, Host: "srv", day: "2026-12-24", label: "srv-1" });
    assert.equal(form.answers({ signatures: true }).sign, "data:image/png;base64,A");
    form.field("backup").value = true;
    assert.equal(form.answers().when, "x", "the hidden answer comes back with its field");
});

test("conditions, list scripts and event scripts see the same value of a switch", { skip }, async () => {
    // as New-UDSurveyField -Type Switch writes it, in a definition also without a value to start with
    const pick = (more) => ({ type: "boolean", name: "on", ...more });
    const fields = (more, on) => [pick(more), { type: "text", name: "whenOff", visibleIf: `${on} = false` }, { type: "text", name: "whenEmpty", visibleIf: `${on} empty` },
        { type: "text", name: "need", requiredIf: `${on} = false` }, { type: "text", name: "free", enableIf: `${on} = false` }];
    const definition = (more) => ({ elements: [{ type: "text", name: "other" }, ...fields(more, "{on}"), { type: "dropdown", name: "list" }, { type: "paneldynamic", name: "group", panelCount: 1, templateElements: [{ type: "text", name: "size" }, ...fields(more, "{panel.on}")] }] });
    const options = { sources: [{ field: "list", group: "", prop: "load", dependsOn: ["on"], itemDependsOn: [] }], scripts: { load: () => "[1]" } };
    const start = async (more, given) => {
        const form = await formOf(definition(more), { ...options, ...given });
        await settle(5);
        return form;
    };
    const agree = (form, expected, name) => {
        const of = (field) => [field("whenOff").isVisible, field("need").isRequired, !field("free").isReadOnly, field("whenEmpty").isVisible];
        const wanted = [expected === false, expected === false, expected === false, expected === undefined];
        assert.deepEqual([form.answers().on, of(form.field)], [expected, wanted], name);
        // a remount asks for no loaded list again
        if (form.calls.length) assert.equal(form.called("load").at(-1).Context.on, expected, `${name}: the list script`);
        for (const [index, panel] of form.field("group").panels.entries()) assert.deepEqual([form.answers().group?.[index]?.on, of((n) => panel.getQuestionByName(n))], [expected, wanted], `${name}, entry ${index}`);
    };
    const off = { defaultValue: false, requireTrue: true };
    const form = await start(off);
    agree(form, false, "at the start");
    form.field("group").addPanel();
    agree(form, false, "a new entry");
    assert.equal(form.field("on").errors.length + form.field("group").panels[1].getQuestionByName("on").errors.length, 0, "no error before the reader did anything");
    agree(await start(off, { kept: form.keep() }), false, "after a remount");
    assert.equal(form.survey.validate(), false, "a required switch has to be on");
    assert.equal(form.field("on").errors.length, 1);
    form.set({ context: { on: true, group: [{ on: true }] } });
    await settle(5);
    agree(form, true, "switched on");
    agree(await start(off, { kept: form.keep() }), true, "switched on, after a remount");
    form.set({ context: { on: null, group: [{ on: null }] } });
    await settle(5);
    agree(form, false, "cleared");
    agree(await start(off, { context: { on: null, group: [{ size: 1 }, { on: null }] } }), false, "a row without a value");
    agree(await start(off, { context: { on: true, group: [{ on: true }] } }), true, "-Context wins");
    agree(await start({ defaultValue: true }), true, "the author's value");
    agree(await start({ defaultValue: true }, { context: { group: [{ size: 1 }] } }), true, "an entry without the field starts as a new one");
    agree(await start({}), undefined, "a definition that leaves it open");
    agree(await start({}, { context: { on: null, group: [{ on: null }] } }), undefined, "left open, also with an empty row");
});

test("a list leaves out an entry with a reserved value and keeps the rest, from a script and from an address", { skip }, async () => {
    const rows = JSON.stringify([{ value: "prototype", text: "P" }, "constructor", { value: "b", text: "B" }]);
    const form = await formOf({ elements: [{ type: "dropdown", name: "script" }, { type: "dropdown", name: "web", choicesByUrl: { url: "/list" } }] }, {
        sources: [{ field: "script", group: "", prop: "load", dependsOn: [], itemDependsOn: [] }], scripts: { load: () => rows }, answer: () => rows
    });
    await settle(20);
    assert.deepEqual([form.choices("script"), form.field("web").visibleChoices.map((c) => c.value)], [["b"], ["b"]]);
});

const TWO_STEPS = { pages: [{ name: "one", elements: [{ type: "text", name: "name", isRequired: true }] }, { name: "two", elements: [{ type: "text", name: "size" }] }] };

test("-OnValidateStep keeps the reader on the step and shows its errors", { skip }, async () => {
    const answers = [
        [{ type: "ud-survey-error", field: "NAME", message: "Taken" }],
        { validationError: "Not today", disablePrevious: false, activeStep: -1, valid: false, context: null },
        { type: "error", errorRecords: [{}] },
        null
    ];
    const form = await formOf(TWO_STEPS, { scripts: { onValidateStep: () => answers.shift(), onStepChange: () => null } });
    await form.next();
    assert.equal(form.called("onValidateStep").length, 0, "SurveyJS's own checks come first");
    form.field("name").value = "x";
    await form.next();
    assert.deepEqual(form.field("name").errors.map((e) => e.text), ["Taken"]);
    await form.next();
    assert.deepEqual(form.said, ["Not today"]);
    await form.next();
    assert.match(form.said.at(-1), /could not be checked/);
    assert.equal(form.focused.at(-1), "message");
    assert.equal(form.step(), "one");
    await form.next();
    assert.equal(form.step(), "two");
    assert.deepEqual(form.called("onStepChange"), [{ name: "onStepChange", Context: { name: "x" }, CurrentStep: "two", PreviousStep: "one" }]);
});

test("a click in the progress bar checks every step on the way", { skip }, async () => {
    const form = await formOf(VCENTER, { sources: VCENTER_LISTS, scripts: vcenterScripts() });
    form.field("vcenter").value = "with";
    await settle(30);
    form.survey.tryNavigateToPage(form.survey.getPageByName("Cluster"));
    await settle(10);
    assert.equal(form.step(), "Datacenter");
});

test("Finish goes to the first step with an error, stays filled when -OnFinish fails, and ends once", { skip }, async () => {
    const answers = [{ type: "error", errorRecords: [{}] }, [{ type: "ud-survey-error", field: "name", message: "No" }], "ignored"];
    const form = await formOf(TWO_STEPS, { scripts: { onFinish: () => answers.shift() }, activeStep: "two" });
    const { finish } = form;
    await finish();
    assert.equal(form.step(), "one");
    assert.equal(form.calls.length, 0);
    form.field("name").value = "x";
    form.survey.currentPage = form.survey.pages[1];
    await finish();
    assert.match(form.said.at(-1), /Your answers are still here/);
    assert.equal(form.survey.state, "running");
    await finish();
    assert.equal(form.step(), "one");
    assert.deepEqual(form.field("name").errors.map((e) => e.text), ["No"]);
    await finish();
    assert.equal(form.survey.state, "completed");
    assert.deepEqual(form.said.at(-1), { components: null }, "text from the script is no component");
});

test("Set-UDSurvey merges answers, clears with null, and works twice", { skip }, async () => {
    const form = await formOf({ elements: [{ type: "text", name: "a" }, { type: "text", name: "b", resetValueIf: "{a} notempty or {a} empty" }, list("c")] }, {
        sources: [source("c", "load", ["a"])], clearDependent: true, scripts: { load: ({ Context }) => JSON.stringify([`${Context.a}1`]) }
    });
    form.set({ context: { A: "x", b: "kept", c: "x1" } });
    await settle(30);
    assert.deepEqual(form.answers(), { a: "x", b: "kept", c: "x1" }, "values set together do not clear each other");
    form.set({ context: { b: null } });
    assert.deepEqual(form.answers(), { a: "x", c: "x1" });
    const before = form.calls.length;
    form.set({ reloadOptions: true });
    form.set({ reloadOptions: true });
    assert.equal(form.calls.length, before + 2);
});

test("choices from a web address: waiting, failed with another try, blocked", { skip }, async () => {
    let answer = null;
    const form = await formOf({ elements: [
        { type: "text", name: "a" },
        list("b", { hideIfChoicesEmpty: true, choicesByUrl: { url: "/{a}" } }),
        list("c", { choicesByUrl: { url: "https://evil.example/list" } })
    ] }, { answer: (url) => (answer ? answer(url) : Promise.reject(new Error("500"))), context: { b: "two" } });
    await settle(30);
    assert.equal(form.state("b"), "waiting");
    assert.deepEqual([form.state("c"), form.lists.stateOf(form.field("c")).address], ["failed", "https://evil.example/list"]);
    form.field("a").value = "x/y";
    await settle(30);
    assert.equal(form.state("b"), "failed");
    assert.equal(form.field("b").value, "two", "a failed list takes no answer away");
    answer = (url) => JSON.stringify(url.endsWith("x%2Fy") ? ["one", "two"] : []);
    form.set({ reloadOptions: true });
    await settle(30);
    assert.deepEqual([form.state("b"), form.field("b").value], ["loaded", "two"]);
    form.field("a").value = "none";
    await settle(30);
    assert.equal(form.field("b").isVisible, false);
});

test("a definition decides itself what the module only sets by default", { skip }, async () => {
    const plain = await formOf(TWO_STEPS, { finishText: "Order" });
    assert.deepEqual([plain.survey.showProgressBar, plain.survey.completeText, plain.survey.pageNextText], [true, "Order", "Next"]);
    const own = await formOf({ ...TWO_STEPS, showProgressBar: false, pageNextText: "Onwards", completeText: "Go" });
    assert.deepEqual([own.survey.showProgressBar, own.survey.completeText, own.survey.pageNextText], [false, "Go", "Onwards"]);
});

test("a list behind another list: loading while that one loads, nothing of its own when it failed", { skip }, async () => {
    const form = await formOf(VCENTER, { sources: VCENTER_LISTS, scripts: vcenterScripts(60) });
    const shown = () => form.statusOf(form.field("cluster"))?.state;
    assert.equal(shown(), "waiting");
    form.field("vcenter").value = "with";
    await settle(20);
    assert.equal(shown(), "loading");
    await settle(120);
    assert.equal(shown(), "waiting", "now the datacenter is the reader's to choose");
    form.field("vcenter").value = "broken";
    await settle(120);
    assert.equal(form.state("datacenter"), "failed");
    assert.equal(shown(), undefined);
});

test("an answer check that breaks says so, and Next works again", { skip }, async () => {
    const form = await formOf({ pages: [{ name: "one", elements: [{ type: "text", name: "a", validators: [{ type: "regex", regex: "(?i)abc" }] }] }, TWO_STEPS.pages[1]] });
    form.field("a").value = "x";
    await form.next();
    assert.match(form.said.at(-1), /could not be checked/);
    assert.deepEqual([form.busy.at(-1), form.survey.isNavigationBlocked, form.focused.at(-1)], [null, false, "message"]);
});

test("Finish asks -OnValidateStep for every step it has not accepted with the answers up to there", { skip }, async () => {
    const three = { pages: [...TWO_STEPS.pages, { name: "three", elements: [{ type: "text", name: "note" }] }] };
    const scripts = { onValidateStep: ({ CurrentStep, Context }) => (CurrentStep === "one" && Context.name === "bad" ? { type: "ud-survey-error", field: "name", message: "No" } : null), onFinish: () => null };
    const checked = (form) => form.called("onValidateStep").map((c) => c.CurrentStep);
    const restored = await formOf(three, { scripts, context: { name: "bad" }, activeStep: "three" });
    await restored.finish();
    assert.deepEqual([checked(restored), restored.step(), restored.called("onFinish").length], [["one"], "one", 0]);

    const walked = await formOf(three, { scripts });
    walked.field("name").value = "x";
    await walked.next();
    walked.field("size").value = "2";
    await walked.next();
    walked.field("note").value = "n";
    await walked.finish();
    assert.deepEqual(checked(walked), ["one", "two", "three"], "filled from the first step to the last, each is checked once");
    assert.equal(walked.called("onFinish").length, 1);

    // step two may be right or wrong by an answer of step one
    const changed = await formOf(three, { scripts, context: { name: "x" } });
    await changed.next();
    await changed.next();
    changed.calls.length = 0;
    changed.set({ context: { name: "y" } });
    await changed.finish();
    assert.deepEqual(checked(changed), ["one", "two", "three"]);
    const later = await formOf(three, { scripts, context: { name: "x" } });
    await later.next();
    await later.next();
    later.calls.length = 0;
    later.set({ context: { size: "3" } });
    await later.finish();
    assert.deepEqual(checked(later), ["two", "three"], "step one comes before what changed");
});

test("a trigger or a time limit ends the form only through the checks of Finish", { skip }, async () => {
    const pages = [{ name: "one", elements: [{ type: "text", name: "name" }] }, { name: "two", elements: [{ type: "text", name: "size", isRequired: true }] }, { name: "three", elements: [{ type: "text", name: "note" }] }];
    const triggered = { pages, triggers: [{ type: "complete", expression: "{name} = 'stop'" }] };
    const scripts = { onValidateStep: ({ CurrentStep, Context }) => (CurrentStep === "two" && Context.size === "bad" ? { type: "ud-survey-error", field: "size", message: "No" } : null), onFinish: () => null };
    const ended = (form) => [form.step(), form.called("onFinish").length];
    const open = await formOf(triggered, { scripts, context: { name: "stop" } });
    await open.next();
    assert.deepEqual([ended(open), open.focused.at(-1), open.survey.state], [["two", 0], "size", "running"], "a later step has an empty required field");
    const wrong = await formOf(triggered, { scripts, context: { name: "stop", size: "bad" } });
    await wrong.next();
    assert.deepEqual([ended(wrong), wrong.field("size").errors.map((e) => e.text)], [["two", 0], ["No"]]);
    const right = await formOf(triggered, { scripts, context: { name: "stop", size: "1" } });
    await right.next();
    assert.deepEqual([ended(right), right.survey.state], [["one", 1], "completed"], "the end comes in place of the next step");
    assert.deepEqual(right.called("onValidateStep").map((c) => c.CurrentStep), ["one", "two", "three"]);
    const past = await formOf(triggered, { scripts, context: { name: "go", size: "1" } });
    await past.next();
    assert.deepEqual(ended(past), ["two", 0]);

    for (const [size, state, count] of [["", "running", 0], ["1", "completed", 1]]) {
        const timed = await formOf({ pages, timeLimit: 2 }, { scripts, context: { size } });
        const { survey } = timed;
        for (let second = 1; second < 5; second += 1) {
            survey.timeSpent = second;
            survey.doTimer(survey.currentPage);
            await settle(5);
        }
        assert.deepEqual([survey.state, timed.called("onFinish").length], [state, count]);
        assert.equal(timed.busy.filter((kind) => kind === "finish").length, 1, "the time ends once, then the reader may still correct");
    }
});

test("the button that was pressed is the busy one, until the form goes on", { skip }, async () => {
    const form = await formOf(TWO_STEPS, { scripts: { onFinish: () => settle(10) }, context: { name: "x" } });
    await form.next();
    await form.finish(40);
    assert.deepEqual(form.busy, ["next", null, "finish", null, "finishing", null]);
});

test("a remount while -OnFinish runs: sent once, and the new form gets the result", { skip }, async () => {
    for (const [result, check] of [
        [[{ type: "mu-alert", id: "1", isPlugin: true }], (form) => assert.equal(form.said.at(-1).components.length, 1)],
        [{ type: "ud-survey-error", field: "name", message: "Taken" }, (form) => assert.deepEqual([form.step(), form.field("name").errors.map((e) => e.text)], ["one", ["Taken"]])],
        [{ type: "error", errorRecords: [{}] }, (form) => assert.match(form.said.at(-1), /Your answers are still here/)]
    ]) {
        const scripts = { onFinish: async () => { await settle(30); return result; } };
        const first = await formOf(TWO_STEPS, { scripts, context: { name: "x" }, activeStep: "two" });
        await first.finish(10);
        const again = await formOf(TWO_STEPS, { scripts, kept: first.keep() });
        first.dispose();
        again.resume();
        assert.deepEqual([again.busy.at(-1), again.survey.isNavigationBlocked], ["finishing", true]);
        await again.finish(5);
        await settle(50);
        assert.equal(first.calls.length + again.calls.length, 1);
        assert.equal(first.said.length, 0, "the old form says nothing any more");
        assert.deepEqual([again.busy.at(-1), again.survey.isNavigationBlocked], [null, false]);
        check(again);
    }
});

test("a remount while -OnValidateStep runs: asked once, with the answers, and the new form goes on", { skip }, async () => {
    const remount = async (go, answer, options) => {
        const scripts = { onValidateStep: async () => { await settle(30); return answer; }, onFinish: () => null };
        const first = await formOf(TWO_STEPS, { scripts, context: { name: "x" }, ...options });
        go(first.survey);
        await settle(5);
        const again = await formOf(TWO_STEPS, { scripts, kept: first.keep() });
        first.dispose();
        again.resume();
        assert.equal(again.survey.isNavigationBlocked, true);
        await settle(120);
        assert.deepEqual([first.said, again.survey.isNavigationBlocked, again.busy.at(-1)], [[], false, null]);
        return { again, asked: [...first.called("onValidateStep"), ...again.called("onValidateStep")].map((c) => [c.CurrentStep, c.Context]) };
    };
    const next = await remount((survey) => survey.nextPage(), null);
    assert.deepEqual([next.asked, next.again.step()], [[["one", { name: "x" }]], "two"]);
    const jump = await remount((survey) => survey.tryNavigateToPage(survey.getPageByName("two")), null);
    assert.deepEqual([jump.asked.length, jump.again.step()], [1, "two"]);
    const refused = await remount((survey) => survey.nextPage(), { type: "ud-survey-error", field: "name", message: "Taken" });
    assert.deepEqual([refused.asked.length, refused.again.step(), refused.again.field("name").errors.map((e) => e.text)], [1, "one", ["Taken"]]);
    const finish = await remount((survey) => survey.tryComplete(), null, { activeStep: "two" });
    assert.deepEqual([finish.asked.map(([step]) => step), finish.again.called("onFinish").length], [["one", "two"], 1]);
});

test("a remount after -OnValidateStep accepted, while Next waits for a list of the next step: not asked again", { skip }, async () => {
    const pages = [TWO_STEPS.pages[0], { name: "two", elements: [list("hosts", { hideIfChoicesEmpty: true })] }, { name: "three", elements: [{ type: "text", name: "note" }] }];
    const scripts = { onValidateStep: () => null, hosts: async () => { await settle(60); return '["a"]'; } };
    const options = { scripts, sources: [source("hosts", "hosts", ["name"])] };
    const first = await formOf({ pages }, options);
    first.field("name").value = "x";
    first.survey.nextPage();
    await settle(20);
    assert.deepEqual([first.called("onValidateStep").length, first.step()], [1, "one"], "accepted, and still waiting");
    const again = await formOf({ pages }, { ...options, kept: first.keep() });
    first.dispose();
    again.resume();
    await settle(150);
    assert.deepEqual([again.called("onValidateStep").length, again.step()], [0, "two"]);
    again.survey.prevPage();
    await again.next();
    assert.equal(again.called("onValidateStep").length, 1, "a new way asks anew");
});

test("-OnFinish: New-UDValidationResult keeps the form, an object with a valid of its own does not", { skip }, async () => {
    const form = await formOf(TWO_STEPS, { scripts: { onFinish: () => [{ id: 1, valid: false }, { valid: false, validationError: "x" }] }, context: { name: "x" }, activeStep: "two" });
    await form.finish();
    assert.deepEqual([form.said, form.called("onFinish").length], [[{ components: null }], 1]);
    const full = { validationError: "Server full", disablePrevious: false, activeStep: -1, valid: false, context: null };
    const refused = await formOf(TWO_STEPS, { scripts: { onFinish: () => [full] }, context: { name: "x" }, activeStep: "two" });
    await refused.finish();
    assert.deepEqual([refused.said, refused.survey.state], [["Server full"], "running"]);
});

test("without -OnFinish the end does not claim that something was sent", { skip }, async () => {
    const sent = await formOf(TWO_STEPS, { scripts: { onFinish: () => null } });
    const quiet = await formOf(TWO_STEPS);
    assert.match(sent.labels.finished, /sent/);
    assert.doesNotMatch(quiet.labels.finished, /sent/);
    assert.equal((await formOf(TWO_STEPS, { labels: { finished: "Bye" } })).labels.finished, "Bye");
});

test("a condition with a text compares texts, also when they look like numbers", { skip }, async () => {
    // what ConvertTo-UDSurveyComparison writes for -eq '3.1', -in '3.1', '1' and -gt '9'
    const form = await formOf({ elements: [{ type: "text", name: "p" }, ...Object.entries({ eq: "{#p} = '3.1'", in: "{#p} anyof ['3.1', '1']", gt: "{#p} > '9'" }).map(([name, visibleIf]) => ({ type: "text", name, visibleIf }))] });
    const shown = (answer) => {
        form.field("p").value = answer;
        return ["eq", "in", "gt"].filter((name) => form.field(name).isVisible);
    };
    assert.deepEqual(shown("3.1"), ["eq", "in"]);
    for (const other of ["3.10", "1.0", "01", "10", "1e0"]) assert.deepEqual(shown(other), [], other);
    assert.deepEqual(shown(3.1), ["eq", "in"], "the answer of a number field");
    assert.deepEqual(shown(10), ["gt"], "the answer of a number field");
});

test("a repeating group has its smallest number of entries, whatever -Context and Set-UDSurvey give", { skip }, async () => {
    const group = (more) => ({ elements: [{ type: "paneldynamic", name: "disks", ...more, templateElements: [{ type: "boolean", name: "raid", defaultValue: false }, { type: "text", name: "gb", defaultValue: "5" }, { type: "text", name: "use", visibleIf: "{panel.raid} = false" }] }] });
    const fresh = { raid: false, gb: "5" };
    const two = group({ minPanelCount: 2 });
    const disks = (form) => form.answers().disks;
    assert.deepEqual(disks(await formOf(two)), [fresh, fresh], "without -Context");
    for (const [given, wanted] of [[[], [fresh, fresh]], [null, [fresh, fresh]], [[{ raid: true }], [{ raid: true }, fresh]], [{ gb: "1" }, [{ raid: false, gb: "1" }, fresh]], [[{}, {}, {}], [{ raid: false }, { raid: false }, { raid: false }]]]) {
        const form = await formOf(two, { context: { disks: given } });
        assert.deepEqual(disks(form), wanted, `-Context ${JSON.stringify(given)}`);
        const later = await formOf(two);
        later.set({ context: { disks: given } });
        assert.deepEqual(disks(later), wanted, `Set-UDSurvey ${JSON.stringify(given)}`);
    }
    const form = await formOf(two, { context: { disks: [] } });
    assert.ok(form.field("disks").panels.every((panel) => panel.getQuestionByName("use").isVisible), "a condition reads the switch as off");
    assert.deepEqual(disks(await formOf(group({ minPanelCount: 1, defaultPanelValue: { gb: "9" } }), { context: { disks: [] } })), [{ raid: false, gb: "9" }]);
    for (const given of [[], null]) assert.equal(disks(await formOf(group(), { context: { disks: given } })), undefined, "without a minimum it may be empty");
});

test("answers a condition reads without a field: kept from -Context, changed by Set-UDSurvey, never sent on", { skip }, async () => {
    const form = await formOf({ elements: [{ type: "text", name: "a", visibleIf: "{role} = 'admin'" }, { type: "text", name: "b" }] }, { context: { role: "admin", b: "1" } });
    assert.equal(form.field("a").isVisible, true);
    form.set({ context: { role: "guest", unknown: "x" } });
    assert.equal(form.field("a").isVisible, false);
    assert.deepEqual(form.answers(), { b: "1" });
    assert.ok(!("unknown" in form.survey.data));
});

test("the ids of a form's elements are valid in a selector for every -Id, and differ between forms", { skip }, async () => {
    const ids = ["9b2f6c1e-0d4a-4c57-8a31-5e7d90c2b614", "9-order", "-1", "survey-network", "order", "Order", "a b", "a.b", "a:b", "a_b", "a_20_b", "a#b", "a\"]'\\b", "gr\u00f6\u00dfe", "\ud83d\ude00", 7];
    const prefixes = new Set();
    for (const id of ids) {
        const { survey, field } = await formOf({ elements: [list("size", { choices: ["x"] })] }, { id });
        for (const used of [field("size").inputId, field("size").renderedId, survey.pages[0].id]) assert.match(used, /^[a-z][\w-]*$/i, String(id));
        prefixes.add(survey.elementIdPrefix);
    }
    assert.equal(prefixes.size, ids.length);
});

test("a script PSU did not run is no success: nothing was sent, no step is passed, no list is empty", { skip }, async () => {
    const gone = /^Nothing was sent\. .* reload the page\.$/;
    const form = await formOf(TWO_STEPS, { scripts: { onFinish: () => "{}" }, context: { name: "x" }, activeStep: "two" });
    for (const count of [1, 2]) {
        await form.finish();
        assert.deepEqual([form.called("onFinish").length, form.survey.state, form.answers().name], [count, "running", "x"]);
        assert.match(form.said.at(-1), gone);
    }
    form.survey.prevPage();
    assert.equal(form.step(), "one", "the reader can go back to note down the answers");

    const step = await formOf(TWO_STEPS, { scripts: { onValidateStep: () => ({}) }, context: { name: "x" }, labels: { pageGone: "Gone" } });
    await step.next();
    assert.deepEqual([step.step(), step.said], ["one", ["Gone"]]);

    for (const answer of [{}, new Error("x")]) {
        const silent = await formOf(TWO_STEPS, { scripts: { onValidateStep: () => { if (answer instanceof Error) throw answer; return answer; } }, context: { name: "x" }, labels: { pageGone: "", checkFailed: "" } });
        await silent.next();
        assert.equal(silent.step(), "one", "an empty text lets no step pass");
    }

    const lists = await formOf({ elements: [list("site", { hideIfChoicesEmpty: true })] }, { sources: [source("site", "sites")], scripts: { sites: () => ({}) } });
    await settle(10);
    assert.deepEqual([lists.state("site"), lists.field("site").isVisible], ["failed", true]);
    await lists.finish();
    assert.match(lists.said.at(-1), gone, "Try again cannot help there, a reload does");

    for (const answer of [[], [{}], "[]", "[{}]", null]) {
        const sent = await formOf(TWO_STEPS, { scripts: { onValidateStep: () => answer, onFinish: () => answer }, context: { name: "x" } });
        await sent.next();
        await sent.finish();
        assert.deepEqual(sent.said, [{ components: null }], `${JSON.stringify(answer)} comes from a script that ran`);
    }
});

test("messages at fields stay over a remount, and go with the next change of the answer", { skip }, async () => {
    const definition = { elements: [
        { type: "text", name: "must", isRequired: true },
        { type: "paneldynamic", name: "servers", templateElements: [{ type: "text", name: "host" }] },
        { type: "panel", name: "contact", isRequired: true, elements: [{ type: "text", name: "mail" }] },
        { type: "multipletext", name: "lines", items: [{ name: "one", isRequired: true }] },
        { type: "matrixdynamic", name: "rows", columns: [{ name: "c", cellType: "text", isRequired: true }] }
    ] };
    const first = await formOf(definition, { context: { servers: [{ host: "a" }, { host: "a" }], rows: [{ d: 1 }] } });
    first.survey.validate(true, false);
    first.set({ fieldError: { field: "servers[1].host", message: "Taken" } });
    const messages = (form) => [form.field("must"), ...form.field("servers").panels.map((p) => p.questions[0]), form.field("lines").items[0].editor, form.field("rows").visibleRows[0].cells[0].question, form.survey.getPanelByName("contact")].map((q) => q.errors.map((e) => e.getText()));
    const shown = messages(first);
    assert.deepEqual([shown.map((texts) => texts.length), shown[2]], [[1, 0, 1, 1, 1, 1], ["Taken"]]);
    const second = await formOf(definition, { kept: first.keep(null) });
    assert.deepEqual(messages(second), shown);
    const renamed = await formOf({ elements: definition.elements.map((e) => (e.name === "must" ? { ...e, name: "other" } : e)) }, { kept: first.keep(null) });
    assert.equal(renamed.field("other").errors.length, 0, "a message goes to no other field");
    second.field("must").value = "x";
    second.field("servers").panels[1].questions[0].value = "b";
    assert.deepEqual(messages(second).map((texts) => texts.length), [0, 0, 0, 1, 1, 1]);
    const third = await formOf(definition, { kept: second.keep(null) });
    assert.deepEqual(messages(third), messages(second), "an old message does not come back");
});
