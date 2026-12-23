// The form of the Survey module on the real survey-core, without a browser: lists with slow and failing
// scripts, the way through the steps, what the scripts get, Set-UDSurvey. Needs the module's packages:
// skipped where they are not installed, run without skips by the build job in ci.yml.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";

const module = new URL("../../modules/PowerShellUniversal.Component.Survey/", import.meta.url);
const skip = existsSync(new URL("node_modules/survey-core/package.json", module)) ? false : "the Survey module's packages are not installed";
const load = (name) => import(new URL(`Components/${name}`, module));
const settle = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

/** A form as form.js builds it, without the browser parts; `scripts` answer by the name of their prop. */
async function formOf(definition, { sources = [], scripts = {}, clearDependent = false, send = () => Promise.reject(new Error("no web")), context, kept, ...props } = {}) {
    const [{ createModel, findStep }, { createLists }, { connectNavigation }, { runCommand }, { createUrlLists }, { labelsOf }, snapshot, { fittingAnswers }] = await Promise.all(
        ["model.js", "lists.js", "navigation.js", "commands.js", "urlLists.js", "labels.js", "snapshot.js", "restore.js"].map(load)
    );
    const calls = [];
    const said = [];
    const endpoint = (name) => scripts[name] && (async (payload) => {
        calls.push({ name, ...structuredClone(payload) });
        return scripts[name](payload);
    });
    const ui = { focusStatus() {}, say: (text) => text && said.push(text), busy() {}, finishing() {}, finished: (components) => said.push({ components }) };
    let lists = null;
    let urls = null;
    const { survey } = createModel({ id: "form", ...props }, {
        definition, sources, labels: labelsOf("en"), language: "en", isImageAllowed: () => true,
        connect(model) {
            urls = createUrlLists(model, { isAllowed: (url) => !url.includes("evil"), send, onChange: () => lists?.schedule() });
        }
    });
    lists = createLists(survey, { sources, clearDependent, endpoint, urls, onChange() {} });
    lists.take(kept);
    survey.mergeData(fittingAnswers(survey, context));
    lists.update();
    survey.currentPage = findStep(survey, props.activeStep) ?? survey.visiblePages[0];
    const { report } = connectNavigation(survey, { lists, endpoint, labels: labelsOf("en"), ui });
    const field = (name) => survey.getQuestionByName(name);
    return {
        survey, lists, calls, said, field, report,
        called: (name) => calls.filter((c) => c.name === name),
        state: (name) => lists.stateOf(field(name))?.state,
        choices: (name) => field(name).choices.map((c) => c.value),
        steps: () => snapshot.visibleSteps(survey).map((p) => p.name),
        step: () => snapshot.currentStep(survey).name,
        answers: (options) => snapshot.visibleAnswers(survey, options),
        set: (command) => runCommand({ ...command, context: command.context && JSON.stringify(command.context) }, { survey, lists, urls, report }),
        async next() {
            survey.nextPage();
            await settle(5);
        }
    };
}

const source = (field, prop, dependsOn = [], more = {}) => ({ field, group: "", prop, dependsOn, itemDependsOn: [], ...more });
const list = (name, more = {}) => ({ type: "dropdown", name, ...more });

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
    await settle(5);
    assert.deepEqual(form.steps(), ["vCenter", "Cluster"]);
    assert.deepEqual(form.choices("cluster"), ["without-none"]);
    assert.ok(!("datacenter" in form.called("clusters")[0].Context), "an empty field is not in the context");
    await form.next();
    assert.equal(form.step(), "Cluster");
    // and back to one that has some: the cluster list waits for the datacenter again
    form.field("vcenter").value = "with";
    await settle(5);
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
    await settle(5);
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
    await settle(5);
    assert.deepEqual(form.answers(), { a: "x", b: "both", c: ["both", "x"] }, "a restored answer waits for its list");
    form.field("a").value = "y";
    await settle(5);
    assert.deepEqual(form.answers(), { a: "y", b: "both", c: ["both"] });
    form.field("b").value = "y";
    form.field("a").value = "x";
    await settle(5);
    assert.deepEqual(form.answers(), { a: "x", c: ["both"] });

    const clearing = await make(true);
    await settle(5);
    assert.equal(clearing.answers().b, "both", "restoring clears nothing");
    clearing.field("a").value = "y";
    await settle(5);
    assert.deepEqual(clearing.answers(), { a: "y" }, "-ClearDependent clears what is still offered too");
});

test("lists in a repeating group are kept per entry and get the entry as Item", { skip }, async () => {
    const form = await formOf({ elements: [{ type: "paneldynamic", name: "disks", panelCount: 2, templateElements: [{ type: "text", name: "tier" }, list("store", { hideIfChoicesEmpty: true })] }] }, {
        sources: [source("store", "stores", [], { group: "disks", itemDependsOn: ["tier"] })],
        scripts: { stores: ({ Item }) => JSON.stringify(Item.tier ? [`ds-${Item.tier}`] : []) }
    });
    await settle(5);
    const [first, second] = form.field("disks").panels.map((p) => ({ tier: p.getQuestionByName("tier"), store: p.getQuestionByName("store") }));
    assert.equal(first.store.isVisible, false);
    first.tier.value = "fast";
    await settle(5);
    assert.deepEqual(first.store.choices.map((c) => c.value), ["ds-fast"]);
    assert.deepEqual([first.store.isVisible, second.store.isVisible], [true, false]);
    assert.deepEqual(form.called("stores").at(-1).Item, { tier: "fast" });
    const kept = form.lists.keep();
    assert.deepEqual(Object.keys(kept).sort(), ["disks[0].store", "disks[1].store"]);
});

test("a remount takes over loaded lists without asking the scripts again", { skip }, async () => {
    const first = await formOf(VCENTER, { sources: VCENTER_LISTS, scripts: vcenterScripts(), context: { vcenter: "with", datacenter: "dc1", cluster: "with-dc1" } });
    await settle(5);
    const again = await formOf(VCENTER, { sources: VCENTER_LISTS, scripts: vcenterScripts(), context: first.survey.data, kept: first.lists.keep(), activeStep: "Cluster" });
    await settle(5);
    assert.equal(again.calls.length, 0);
    assert.equal(again.step(), "Cluster");
    assert.deepEqual(again.answers(), { vcenter: "with", datacenter: "dc1", cluster: "with-dc1" });
});

test("scripts get the visible answers: no hidden field, an untouched switch as false, signatures only at the end", { skip }, async () => {
    const form = await formOf({
        elements: [
            { type: "boolean", name: "backup" }, { type: "text", name: "when", visibleIf: "{backup}" },
            { type: "signaturepad", name: "sign" }, { type: "text", name: "Host" }, { type: "text", name: "day", inputType: "date" }
        ],
        calculatedValues: [{ name: "label", expression: "{Host} + '-1'", includeIntoResult: true }]
    }, { context: { HOST: "srv", when: "x", day: "2026-12-24T00:00:00", sign: "data:image/png;base64,A", unknown: 1 } });
    assert.deepEqual(form.answers(), { backup: false, Host: "srv", day: "2026-12-24", label: "srv-1" });
    assert.equal(form.answers({ signatures: true }).sign, "data:image/png;base64,A");
    form.field("backup").value = true;
    assert.equal(form.answers().when, "x", "the hidden answer comes back with its field");
});

const TWO_STEPS = { pages: [{ name: "one", elements: [{ type: "text", name: "name", isRequired: true }] }, { name: "two", elements: [{ type: "text", name: "size" }] }] };

test("-OnValidateStep keeps the reader on the step and shows its errors", { skip }, async () => {
    const answers = [
        [{ type: "ud-survey-error", field: "NAME", message: "Taken" }],
        { valid: false, validationError: "Not today" },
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
    assert.equal(form.step(), "one");
    await form.next();
    assert.equal(form.step(), "two");
    assert.deepEqual(form.called("onStepChange"), [{ name: "onStepChange", Context: { name: "x" }, CurrentStep: "two", PreviousStep: "one" }]);
});

test("a click in the progress bar checks every step on the way", { skip }, async () => {
    const form = await formOf(VCENTER, { sources: VCENTER_LISTS, scripts: vcenterScripts() });
    form.field("vcenter").value = "with";
    await settle(5);
    form.survey.tryNavigateToPage(form.survey.getPageByName("Cluster"));
    await settle(10);
    assert.equal(form.step(), "Datacenter");
});

test("Finish goes to the first step with an error, stays filled when -OnFinish fails, and ends once", { skip }, async () => {
    const answers = [{ type: "error", errorRecords: [{}] }, [{ type: "ud-survey-error", field: "name", message: "No" }], "ignored"];
    const form = await formOf(TWO_STEPS, { scripts: { onFinish: () => answers.shift() }, activeStep: "two" });
    const finish = async () => {
        form.survey.tryComplete();
        await settle(20);
    };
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
    await settle(5);
    assert.deepEqual(form.answers(), { a: "x", b: "kept", c: "x1" }, "values set together do not clear each other");
    form.set({ context: { b: null } });
    assert.deepEqual(form.answers(), { a: "x", c: "x1" });
    const before = form.calls.length;
    form.set({ reloadOptions: true });
    form.set({ reloadOptions: true });
    assert.equal(form.calls.length, before + 2);
});

test("choices from a web address: waiting, failed with another try, blocked", { skip }, async () => {
    let answer = () => Promise.reject(new Error("500"));
    const form = await formOf({ elements: [
        { type: "text", name: "a" },
        list("b", { hideIfChoicesEmpty: true, choicesByUrl: { url: "https://psu.example.com/{a}" } }),
        list("c", { choicesByUrl: { url: "https://evil.example/list" } })
    ] }, { send: (url) => answer(url), context: { b: "two" } });
    await settle(5);
    assert.equal(form.state("b"), "waiting");
    assert.deepEqual([form.state("c"), form.lists.stateOf(form.field("c")).address], ["failed", "https://evil.example/list"]);
    form.field("a").value = "x/y";
    await settle(5);
    assert.equal(form.state("b"), "failed");
    assert.equal(form.field("b").value, "two", "a failed list takes no answer away");
    answer = async (url) => JSON.stringify(url.endsWith("x%2Fy") ? ["one", "two"] : []);
    form.set({ reloadOptions: true });
    await settle(5);
    assert.deepEqual([form.state("b"), form.field("b").value], ["loaded", "two"]);
    form.field("a").value = "none";
    await settle(5);
    assert.equal(form.field("b").isVisible, false);
});

test("a definition decides itself what the module only sets by default", { skip }, async () => {
    const plain = await formOf(TWO_STEPS, { finishText: "Order" });
    assert.deepEqual([plain.survey.showProgressBar, plain.survey.completeText, plain.survey.pageNextText], [true, "Order", "Next"]);
    const own = await formOf({ ...TWO_STEPS, showProgressBar: false, pageNextText: "Onwards", completeText: "Go" });
    assert.deepEqual([own.survey.showProgressBar, own.survey.completeText, own.survey.pageNextText], [false, "Go", "Onwards"]);
});
