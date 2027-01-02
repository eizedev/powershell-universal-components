// What the scripts get of every kind of question whose value holds several answers: only what the reader
// sees, complete, and filled from outside in any spelling. On the real survey-core, as survey-form.test.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { formOf, list, settle, skip, source } from "./survey-form-setup.js";

const text = (name, visibleIf, more) => ({ type: "text", name, visibleIf, ...more });
const cell = (name, visibleIf, more) => ({ name, cellType: "text", visibleIf, ...more });
const ON = "{show} = 'x'";
const choices = ["a", { value: "b", visibleIf: ON }, "c"];

/** Everything that can stand under a row: a field with and without a condition, a comment (a line of text has none), a panel, a group. */
const details = {
    detailPanelMode: "underRow",
    detailElements: [
        text("Note"), { type: "radiogroup", name: "Why", choices: ["2", "3"], visibleIf: "{row.Kind} = 'a'", showCommentArea: true }, { type: "panel", name: "box", visibleIf: "{row.Kind} = 'a'", elements: [text("Inner")] },
        { type: "paneldynamic", name: "Group", templateElements: [text("One"), text("Two", "{panel.One} = 'a'")] }
    ]
};
const columns = [cell("Kind"), cell("Secret", "{row.Kind} = 'a'"), cell("Site", ON), cell("Never", undefined, { visible: false }), cell("Day", undefined, { inputType: "date" })];
const row = (kind) => ({ Kind: kind, Secret: "s", Site: "s", Never: "n", Day: "2026-12-24T00:00:00", Note: "1", Why: "2", "Why-Comment": "c", Inner: "i", Group: [{ One: "b", Two: "h" }], Id: 7 });
const always = { Day: "2026-12-24", Note: "1", Group: [{ One: "b" }], Id: 7 };
const b = { Kind: "b", ...always };
const a = { Kind: "a", Secret: "s", Why: "2", "Why-Comment": "c", Inner: "i", ...always };

/** Per kind: the question, what it is given, what the scripts get, and what once {show} is 'x'. */
const KINDS = {
    matrixdynamic: { question: { columns, ...details }, given: [row("a"), row("b")], hidden: [a, b], shown: [{ ...a, Site: "s" }, { ...b, Site: "s" }] },
    "matrixdynamic, rowsVisibleIf": { question: { columns: [cell("Kind")], rowsVisibleIf: `{row.Kind} = 'a' or ${ON}` }, given: [{ Kind: "b" }, { Kind: "a" }], hidden: [{ Kind: "a" }], shown: [{ Kind: "b" }, { Kind: "a" }] },
    matrixdropdown: { question: { columns, ...details, rows: ["R1", { value: "R2", visibleIf: ON }] }, given: { R1: row("b"), R2: row("a"), other: row("a") }, hidden: { R1: b }, shown: { R1: { ...b, Site: "s" }, R2: { ...a, Site: "s" } } },
    matrix: { question: { columns: ["Yes", { value: "No", visibleIf: ON }], rows: ["R1", { value: "R2", visibleIf: ON }, "R3"] }, given: { R1: "Yes", R2: "Yes", R3: "No" }, hidden: { R1: "Yes" }, shown: { R1: "Yes", R2: "Yes", R3: "No" } },
    "matrix, rowsVisibleIf": { question: { columns: ["Yes"], rows: ["R1", "R2"], rowsVisibleIf: `{item} = 'R1' or ${ON}` }, given: { R1: "Yes", R2: "Yes" }, hidden: { R1: "Yes" }, shown: { R1: "Yes", R2: "Yes" } },
    "matrix, several per row": { question: { cellType: "checkbox", columns: ["Yes", { value: "No", visibleIf: ON }], rows: ["R1"] }, given: { R1: ["Yes", "No"] }, hidden: { R1: ["Yes"] }, shown: { R1: ["Yes", "No"] } },
    // SurveyJS knows no condition for a line of it
    multipletext: { question: { items: [{ name: "One" }, { name: "Two" }, { name: "Day", inputType: "date" }] }, given: { One: "1", Two: "2", Day: "2026-12-24T00:00:00" }, hidden: { One: "1", Two: "2", Day: "2026-12-24" }, shown: { One: "1", Two: "2", Day: "2026-12-24" } },
    paneldynamic: {
        question: { templateElements: [text("Kind"), text("Secret", "{panel.Kind} = 'a'"), { type: "panel", name: "box", visibleIf: "{panel.Kind} = 'a'", elements: [text("Inner")] }, { type: "matrixdynamic", name: "Table", columns: [cell("One"), cell("Site", ON)] }] },
        given: ["a", "b"].map((kind) => ({ Kind: kind, Secret: "s", Inner: "i", Table: [{ One: "1", Site: "s" }] })),
        hidden: [{ Kind: "a", Secret: "s", Inner: "i", Table: [{ One: "1" }] }, { Kind: "b", Table: [{ One: "1" }] }],
        shown: [{ Kind: "a", Secret: "s", Inner: "i", Table: [{ One: "1", Site: "s" }] }, { Kind: "b", Table: [{ One: "1", Site: "s" }] }]
    },
    ...Object.fromEntries(["checkbox", "tagbox", "ranking", "imagepicker"].map((type) => [type, { question: { choices, multiSelect: type === "imagepicker" || undefined }, given: ["c", "b", "a"], hidden: ["c", "a"], shown: null }]))
};

/** The same value with every name in it spelled `spell`; a list of plain values holds no names. */
function spelled(value, spell) {
    if (Array.isArray(value)) return value.map((one) => spelled(one, spell));
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(Object.entries(value).map(([name, one]) => [["Id", "other"].includes(name) ? name : name.replace(/^[^-]+/, spell), spelled(one, spell)]));
}
const plain = (value) => JSON.parse(JSON.stringify(value));

for (const [kind, { question, given, hidden, shown }] of Object.entries(KINDS)) {
    test(`${kind}: the scripts get what the reader sees, whatever spelling it came in`, { skip }, async () => {
        const definition = plain({ elements: [text("show"), { type: kind.split(",")[0], name: "Field", ...question }] });
        const spellings = { "as in the form": (name) => name, lower: (name) => name.toLowerCase(), upper: (name) => name.toUpperCase() };
        for (const [spelling, spell] of Object.entries(spellings)) {
            const context = { [spell("Field")]: spelled(given, spell) };
            const set = await formOf(definition);
            await set.set({ context });
            const first = await formOf(definition, { context });
            const sources = { "-Context": first, "Set-UDSurvey": set, "a remount": await formOf(definition, { kept: first.keep(null) }) };
            for (const [source, form] of Object.entries(sources)) {
                assert.deepEqual(plain(form.answers()), { Field: hidden }, `${source}, ${spelling}`);
                if (!shown) continue;
                form.field("show").value = "x";
                assert.deepEqual(plain(form.answers()), { show: "x", Field: shown }, `${source}, ${spelling}, shown again`);
                form.field("show").value = "y";
                assert.deepEqual(plain(form.answers()), { show: "y", Field: hidden }, `${source}, ${spelling}, hidden again`);
            }
            const draft = await formOf(definition, { context: spelled({ Field: hidden }, spell) });
            assert.deepEqual(plain(draft.answers()), { Field: hidden }, `a draft, ${spelling}`);
        }
    });
}

for (const [type, more, rowsOf] of [["matrixdynamic", { rowCount: 0 }, (one) => [one]], ["matrixdropdown", { rows: ["R1"] }, (one) => ({ R1: one })]]) {
    const definition = plain({ elements: [{ type, name: "Field", columns: [cell("Kind")], ...details, ...more }] });

    test(`${type}: a condition under a row counts whatever is given there, and when the reader opens the row`, { skip }, async () => {
        for (const given of [{ Inner: "i" }, { "Why-Comment": "c" }]) {
            const form = await formOf(definition, { context: { Field: rowsOf({ Kind: "b", ...given }) } });
            assert.deepEqual(plain(form.answers()), { Field: rowsOf({ Kind: "b" }) });
            form.field("Field").allRows[0].cells[0].question.value = "a";
            assert.deepEqual(plain(form.answers()), { Field: rowsOf({ Kind: "a", ...given }) });
        }
        const form = await formOf(definition, { context: { Field: rowsOf({ Kind: "b" }) } });
        const [opened] = form.field("Field").allRows;
        opened.showDetailPanel();
        assert.equal(opened.detailPanel.getElementByName("box").isVisible, false);
    });
}

const OPTIONS = ["High", { value: "Low", visibleIf: ON }, 4];
const oneCell = (value) => [{ Pick: value }];
/** Per kind: a question named Field with the options High, a hidden Low and 4, and how one chosen value stands in its answer. */
const CHOICES = {
    radiogroup: [{ choices: OPTIONS }], dropdown: [{ choices: OPTIONS }], buttongroup: [{ choices: OPTIONS }],
    rating: [{ rateValues: OPTIONS }],
    checkbox: [{ choices: OPTIONS }, (one) => [one]],
    "checkbox, valuePropertyName": [{ choices: OPTIONS, valuePropertyName: "id" }, (one) => [{ id: one }]],
    matrix: [{ columns: OPTIONS, rows: ["R1"] }, (one) => ({ R1: one })],
    "matrixdynamic, options of the table": [{ rowCount: 0, choices: OPTIONS, columns: [{ name: "Pick", cellType: "dropdown" }] }, oneCell],
    "matrixdynamic, options of the column": [{ rowCount: 0, columns: [{ name: "Pick", cellType: "radiogroup", choices: OPTIONS }] }, oneCell],
    "matrixdynamic, under the row": [{ rowCount: 0, columns: [cell("Kind")], detailPanelMode: "underRow", detailElements: [{ type: "dropdown", name: "Pick", choices: OPTIONS }] }, oneCell],
    paneldynamic: [{ templateElements: [{ type: "dropdown", name: "Pick", choices: OPTIONS }] }, oneCell]
};

for (const [kind, [question, inAnswer = (one) => one]] of Object.entries(CHOICES)) {
    test(`${kind}: a given option counts as the form spells it, and one the reader does not see is no answer`, { skip }, async () => {
        const definition = plain({ elements: [text("show"), { type: kind.split(",")[0], name: "Field", ...question }] });
        for (const [given, own] of [["high", "High"], ["High ", "High"], ["4", 4]]) {
            const context = { Field: inAnswer(given) };
            const set = await formOf(definition);
            await set.set({ context });
            for (const form of [await formOf(definition, { context }), set]) assert.deepEqual(plain(form.answers()), { Field: inAnswer(own) });
        }
        const hidden = await formOf(definition, { context: { Field: inAnswer("low") } });
        assert.ok(!JSON.stringify(hidden.answers()).toLowerCase().includes("low"));
    });
}

test("-Required asks for a given option the reader does not see, and a visible one passes", { skip }, async () => {
    const definition = (type) => ({ elements: [text("show"), { type, name: "Field", isRequired: true, choices: OPTIONS, rateValues: type === "rating" ? OPTIONS : undefined }] });
    for (const type of ["radiogroup", "dropdown", "rating", "checkbox"]) {
        for (const [given, sent] of [["Low", 0], ["High", 1]]) {
            const form = await formOf(plain(definition(type)), { scripts: { onFinish: () => null }, context: { Field: given } });
            await form.finish();
            assert.equal(form.called("onFinish").length, sent, `${type}, ${given}`);
        }
    }
});

test("names that differ only in their case: the exact one counts, and a doubtful one goes to none", { skip }, async () => {
    const rows = ["web", "Web"];
    const grid = { elements: [{ type: "matrix", name: "Field", rows, columns: ["Yes", "No"] }] };
    const answers = async (Field) => plain((await formOf(grid, { context: { Field } })).answers());
    assert.deepEqual(await answers({ web: "Yes", Web: "No" }), { Field: { web: "Yes", Web: "No" } });
    const single = await formOf({ elements: [{ type: "matrix", name: "Field", rows: ["Web"], columns: ["Yes", "No", "no"] }] }, { context: { Field: { Web: "No", web: "Yes" } } });
    assert.deepEqual(plain(single.answers()), { Field: { Web: "No" } });
    single.field("Field").value = { Web: "no" };
    assert.deepEqual(plain(single.answers()), { Field: { Web: "no" } }, "the column of just that name");
    assert.deepEqual(await answers({ web: "Yes" }), { Field: { web: "Yes" } });
    assert.deepEqual(await answers({ WEB: "Yes" }), {});
    const one = await formOf({ elements: [{ type: "dropdown", name: "Site", choices: ["x", "y"], showCommentArea: true }] }, { context: { Site: "y", site: "x", "site-comment": "c" } });
    assert.deepEqual(plain(one.answers()), { Site: "y", "Site-Comment": "c" });
});

test("what is no answer: a table without rows, a grid without a visible choice, a value that is no table", { skip }, async () => {
    const table = { type: "matrixdynamic", name: "Field", rowCount: 0, columns: [cell("Kind")] };
    for (const given of ["", false, 0, "x"]) assert.deepEqual(plain((await formOf({ elements: [table] }, { context: { Field: given } })).answers()), {});
    for (const type of ["matrix", "matrixdropdown"]) {
        const form = await formOf(plain({ elements: [text("show"), { type, name: "Field", rows: [{ value: "R1", visibleIf: ON }, "R2"], columns: type === "matrix" ? ["Yes"] : [cell("Yes")] }] }), { context: { Field: { R1: type === "matrix" ? "Yes" : { Yes: "1" } } } });
        assert.deepEqual(plain(form.answers()), {});
    }
});

test("a switch and a yes/no question take their own two values, true and false, 1 and 0; anything else changes nothing", { skip }, async () => {
    const definition = plain({ elements: [
        { type: "boolean", name: "off", defaultValue: false }, { type: "boolean", name: "on", defaultValue: true }, { type: "boolean", name: "own", valueTrue: "Yes", valueFalse: "No" },
        { type: "paneldynamic", name: "group", templateElements: [{ type: "boolean", name: "off", defaultValue: false }] },
        { type: "matrixdynamic", name: "table", rowCount: 0, columns: [{ name: "own", cellType: "boolean", valueTrue: "Yes", valueFalse: "No" }] }
    ] });
    const same = (value) => ({ off: value, on: value, own: value, group: [{ off: value }], table: [{ own: value }] });
    const yes = { off: true, on: true, own: "Yes", group: [{ off: true }], table: [{ own: "Yes" }] };
    const no = { off: false, on: false, own: "No", group: [{ off: false }], table: [{ own: "No" }] };
    const check = async (context, expected, message) => {
        const first = await formOf(definition, { context });
        const set = await formOf(definition);
        await set.set({ context });
        for (const form of [first, set, await formOf(definition, { kept: first.keep(null) })]) assert.deepEqual(plain(form.answers()), expected, message);
    };
    for (const given of [true, "True", "true", 1, "1"]) await check(same(given), yes, `given ${JSON.stringify(given)}`);
    for (const given of [false, "False", " false ", 0, "0"]) await check(same(given), no, `given ${JSON.stringify(given)}`);
    await check({ own: "yes" }, { off: false, on: true, own: "Yes" });
    await check({ own: "NO" }, { off: false, on: true, own: "No" });
    for (const given of ["maybe", "", "No", 2, [true], { a: 1 }]) await check({ off: given, on: given, Off: given }, { off: false, on: true }, `given ${JSON.stringify(given)}`);
    // a definition may write into a switch itself; what is given is read the same way
    const computed = { ...definition, calculatedValues: [{ name: "on", expression: "{on}", includeIntoResult: true }], triggers: [{ type: "setvalue", setToName: "off", setValue: true, expression: "{never} = 1" }] };
    for (const [given, off] of [["No", false], ["yes", false], ["True", true]]) assert.equal((await formOf(computed, { context: { off: given } })).answers().off, off, `with a trigger, given ${given}`);
});

test("a given value waits for the list of a script, also where the field has options of its own", { skip }, async () => {
    for (const context of [{ site: "a" }, { group: [{ site: "a" }] }]) {
        const isGroup = Boolean(context.group);
        const site = { type: "dropdown", name: "site", choices: ["z"] };
        const definition = { elements: isGroup ? [{ type: "paneldynamic", name: "group", templateElements: [site] }] : [site] };
        const options = { sources: [source("site", "loadOptions0", [], { group: isGroup ? "group" : "" })], scripts: { loadOptions0: () => ["a", "b"] } };
        const form = await formOf(definition, { ...options, context });
        const set = await formOf(definition, options);
        await settle();
        await set.set({ context });
        await settle();
        for (const one of [form, set]) assert.deepEqual(plain(one.answers()), context);
    }
});

test("a list whose parent is emptied offers its old options no more, only the field's own", { skip }, async () => {
    for (const own of [undefined, ["z"]]) {
        const form = await formOf(plain({ elements: [{ type: "dropdown", name: "parent" }, { type: "dropdown", name: "child", choices: own }] }), {
            sources: [source("parent", "parents"), source("child", "children", ["parent"])],
            scripts: { parents: () => ["a", "b"], children: ({ Context }) => [`${Context.parent}1`] }
        });
        const offered = () => form.field("child").choices.map((choice) => choice.value);
        for (const chosen of ["a", "b"]) {
            await settle();
            form.field("parent").value = chosen;
            await settle(5);
            assert.deepEqual(offered(), [`${chosen}1`]);
            form.field("parent").clearValue();
            await settle(5);
            assert.deepEqual(offered(), own ?? []);
        }
    }
});

test("the third list of a chain gives up its options and answer as well, when the first field is emptied or changed", { skip }, async () => {
    for (const next of [undefined, "2"]) {
        const form = await formOf(plain({ elements: ["a", "b", "c"].map((name) => ({ type: "dropdown", name })) }), {
            sources: [source("a", "as"), source("b", "bs", ["a"]), source("c", "cs", ["b"])],
            scripts: { as: () => ["1", "2"], bs: ({ Context }) => [`b${Context.a}`], cs: ({ Context }) => [`c${Context.b}`] }
        });
        const choose = async (name, value) => {
            await settle(5);
            form.field(name).value = value;
            await settle(5);
        };
        await choose("a", "1");
        await choose("b", "b1");
        await choose("c", "cb1");
        await choose("a", next);
        assert.deepEqual(form.field("c").choices.map((choice) => choice.value), []);
        assert.deepEqual(plain(form.answers()), next ? { a: next } : {});
        await choose("a", "1");
        await choose("b", "b1");
        assert.deepEqual(form.field("c").choices.map((choice) => choice.value), ["cb1"]);
        assert.deepEqual(plain(form.answers()), { a: "1", b: "b1" }, "the old answer does not come back");
    }
});

/** A field "child" whose list depends on "parent", alone, with options of its own, or in a repeating group. */
const DEPENDENT = {
    "a list": {}, "a list and options of its own": { choices: ["z"] }, "several answers": { type: "checkbox" }
};
const NAMES = { a: ["a1", "both"], b: ["b1", "both"] };
for (const [kind, more] of Object.entries(DEPENDENT)) {
    const several = more.type === "checkbox";
    const as = (value) => (several ? [value] : value);
    const definition = (required, parent = {}) => ({ elements: [{ type: "dropdown", name: "parent", ...parent }, { type: "dropdown", name: "child", isRequired: required, ...more }] });
    const lists = (more2 = {}) => ({
        sources: [source("parent", "parents"), source("child", "children", ["parent"])],
        scripts: { parents: () => ["a", "b"], children: async ({ Context }) => { await settle(more2.wait ?? 0); return NAMES[Context.parent] ?? []; }, onFinish: () => null, onStepChange: () => null, onValidateStep: () => null }
    });

    test(`${kind}: a given answer whose list waits for another field is no answer yet, and comes back with it`, { skip }, async () => {
        const context = { child: as("both") };
        const set = await formOf(definition(true), lists());
        await settle(10);
        await set.set({ context });
        const first = await formOf(definition(true), { ...lists(), context });
        await settle(10);
        const again = await formOf(definition(true), { ...lists(), kept: first.keep(null) });
        for (const [name, form] of Object.entries({ "-Context": first, "Set-UDSurvey": set, "a remount": again })) {
            await settle(10);
            assert.deepEqual(plain(form.answers()), {}, name);
            assert.equal(form.field("child").isEmpty(), true, name);
            await form.finish(30);
            assert.equal(form.called("onFinish").length, 0, `${name}: -Required asks for it`);
            form.field("parent").value = "a";
            await settle(20);
            assert.deepEqual(plain(form.answers()), { parent: "a", child: as("both") }, `${name}, the parent answered`);
        }
        const cleared = await formOf(definition(false), { ...lists(), context });
        await settle(10);
        await cleared.set({ context: { child: null } });
        cleared.field("parent").value = "a";
        await settle(20);
        assert.deepEqual(plain(cleared.answers()), { parent: "a" }, "cleared by Set-UDSurvey while it waited");
        const emptied = await formOf(definition(false), { ...lists(), context: { parent: "a", ...context } });
        await settle(10);
        for (const value of [undefined, "a"]) {
            emptied.field("parent").value = value;
            await settle(20);
        }
        assert.deepEqual(plain(emptied.answers()), { parent: "a" }, "the reader emptied the parent: that answer is over");
        const optional = await formOf(definition(false), { ...lists(), context });
        await settle(10);
        await optional.finish(30);
        assert.deepEqual(plain(optional.called("onFinish")[0].Context), {});
    });

    test(`${kind}: a draft brings back both answers, and nothing disappears while a list loads`, { skip }, async () => {
        const context = { parent: "b", child: as("both") };
        const form = await formOf(definition(true), { ...lists({ wait: 40 }), context });
        for (const wait of [0, 15]) {
            await settle(wait);
            assert.deepEqual(plain(form.answers()), context, "while it loads");
        }
        await form.finish(80);
        assert.deepEqual(plain(form.called("onFinish").map((call) => call.Context)), [context], "Finish waits for the list");
        const steps = { pages: definition(true).elements.concat({ type: "text", name: "last" }).map((element, index) => ({ name: `p${index}`, elements: [element] })) };
        const stepped = await formOf(steps, { ...lists({ wait: 60 }), context, activeStep: "p1" });
        await stepped.next();
        assert.equal(stepped.step(), "p1", "Next waits for the list");
        await settle(80);
        assert.equal(stepped.step(), "p2");
        assert.deepEqual(plain(stepped.answers()), context);
        const waiting = await formOf(steps, { ...lists(), context: { child: as("both") }, activeStep: "p1" });
        await settle(10);
        await waiting.next();
        assert.equal(waiting.step(), "p1", "Next asks for the answer that is not there yet");
    });

    test(`${kind}: Set-UDSurvey sets only what a loaded list offers`, { skip }, async () => {
        const form = await formOf(definition(true), { ...lists(), context: { parent: "a", child: as("a1") } });
        await settle(20);
        await form.set({ context: { child: as("zzz") } });
        assert.deepEqual(plain(form.answers()), { parent: "a" });
        await form.finish(30);
        assert.equal(form.called("onFinish").length, 0);
        await form.set({ context: { parent: "b", child: as("b1") } });
        await settle(20);
        assert.deepEqual(plain(form.answers()), { parent: "b", child: as("b1") });
        await form.set({ context: { parent: "zzz" } });
        await settle(20);
        assert.deepEqual(plain(form.answers()), {});
    });
}

test("a list behind a list that waits keeps its answer back as well, in the entry of a group too", { skip }, async () => {
    const chain = { elements: [{ type: "text", name: "first", isRequired: true }, { type: "dropdown", name: "second" }, { type: "dropdown", name: "third" }, { type: "dropdown", name: "note" }] };
    const options = { sources: [source("note", "notes"), source("third", "thirds", ["second"]), source("second", "seconds", ["first"])], scripts: { seconds: () => ["s"], thirds: () => ["t"], notes: () => [] } };
    const form = await formOf(chain, { ...options, context: { second: "s", third: "t" } });
    await settle(20);
    assert.deepEqual(plain(form.answers()), {});
    assert.deepEqual(form.called("notes")[0]?.Context ?? {}, {}, "no list script gets it either");
    form.field("first").value = "x";
    await settle(20);
    assert.deepEqual(plain(form.answers()), { first: "x", second: "s", third: "t" });

    const group = { elements: [{ type: "paneldynamic", name: "group", templateElements: [{ type: "text", name: "kind", isRequired: true }, { type: "dropdown", name: "site" }] }] };
    const inGroup = await formOf(group, { sources: [source("site", "sites", [], { group: "group", itemDependsOn: ["kind"] })], scripts: { sites: () => ["s"] }, context: { group: [{ site: "s" }, { kind: "k", site: "s" }] } });
    await settle(20);
    assert.deepEqual(plain(inGroup.answers()), { group: [{}, { kind: "k", site: "s" }] });
    inGroup.field("group").panels[0].getQuestionByName("kind").value = "k";
    await settle(20);
    assert.deepEqual(plain(inGroup.answers()), { group: [{ kind: "k", site: "s" }, { kind: "k", site: "s" }] });
});

test("a loaded list keeps answers that are objects and the text for Other, and drops an object it does not offer", { skip }, async () => {
    const options = { sources: [source("ids", "ids"), source("other", "ids")], scripts: { ids: () => ["a", "b"] } };
    const definition = { storeOthersAsComment: false, elements: [{ type: "checkbox", name: "ids", valuePropertyName: "id" }, { type: "dropdown", name: "other", showOtherItem: true }] };
    const context = { ids: [{ id: "a" }, { id: "zzz" }], other: "own text" };
    const first = await formOf(definition, { ...options, context });
    await settle(20);
    const set = await formOf(definition, options);
    await settle(20);
    await set.set({ context });
    const again = await formOf(definition, { ...options, kept: first.keep(null) });
    await settle(20);
    for (const form of [first, set, again]) {
        const { ids, other } = plain(form.answers());
        assert.deepEqual({ ids, other }, { ids: [{ id: "a" }], other: "own text" });
    }
});

test("while a list waits, an option of the field itself can be chosen, and a hidden field keeps its answer for conditions", { skip }, async () => {
    const child = (more) => ({ elements: [{ type: "text", name: "parent", isRequired: true }, { type: "dropdown", name: "child", ...more }] });
    const options = { sources: [source("child", "children", ["parent"])], scripts: { children: () => ["a"] } };
    const own = await formOf(child({ choices: ["z"] }), options);
    own.field("child").value = "z";
    await settle(20);
    assert.deepEqual(plain(own.answers()), { child: "z" });
    const hidden = await formOf(child({ visible: false }), { ...options, context: { child: "a" } });
    await settle(20);
    assert.deepEqual([plain(hidden.answers()), hidden.survey.data.child], [{}, "a"]);
});

test("a field that is required only because of the list that waits for it ends in a steady state", { skip }, async () => {
    const definition = { elements: [{ type: "text", name: "parent", requiredIf: "{child} notempty" }, { type: "dropdown", name: "child" }] };
    const form = await formOf(definition, { sources: [source("child", "children", ["parent"])], scripts: { children: () => ["c"] }, context: { child: "c" } });
    let changes = 0;
    form.survey.onValueChanged.add(() => { if (++changes > 50) throw new Error("no end"); });
    await settle(30);
    assert.ok(changes < 10);
});

test("an entry of a list that is null is left out", { skip }, async () => {
    for (const [type, more, entry] of [["checkbox", { valuePropertyName: "id" }, { id: "a" }], ["tagbox", { valuePropertyName: "id" }, { id: "a" }], ["checkbox", {}, "a"], ["ranking", { selectToRankEnabled: true }, "a"], ["imagepicker", { multiSelect: true }, "a"]]) {
        const definition = plain({ elements: [{ type, name: "Field", choices: ["a", "b"], ...more }] });
        assert.deepEqual(plain((await formOf(definition, { context: { Field: [null, entry] } })).answers()), { Field: [entry] }, type);
        assert.deepEqual(plain((await formOf(definition, { context: { Field: [null] } })).answers()), {}, type);
    }
});

test("typed under a condition of the row, hidden and shown again", { skip }, async () => {
    const form = await formOf(plain({ elements: [{ type: "matrixdynamic", name: "Field", rowCount: 1, columns }] }));
    const [typed] = form.field("Field").allRows;
    const type = (name, value) => { typed.cells.find((one) => one.column.name === name).question.value = value; };
    type("Kind", "a");
    type("Secret", "s");
    assert.deepEqual(plain(form.answers()), { Field: [{ Kind: "a", Secret: "s" }] });
    type("Kind", "b");
    assert.deepEqual(plain(form.answers()), { Field: [{ Kind: "b" }] });
    type("Kind", "a");
    assert.deepEqual(plain(form.answers()), { Field: [{ Kind: "a", Secret: "s" }] });
});

test("a field with the options of another one keeps its answer, from -Context, Set-UDSurvey and after a remount", { skip }, async () => {
    const main = (more) => list("main", { choicesFromQuestion: "pick", ...more });
    const pick = { type: "checkbox", name: "pick" };
    const loads = { sources: [source("pick", "pick")], scripts: { pick: async () => { await settle(5); return ["a", "b"]; } } };
    const selected = { choicesFromQuestionMode: "selected" };
    const group = (templateElements) => ({ type: "paneldynamic", name: "g", templateElements });
    for (const [message, elements, options, context, expected] of [
        ["the other one has a list", [pick, main()], loads, { pick: ["a"], main: "a" }, { pick: ["a"], main: "a" }],
        ["a value the list does not offer", [pick, main()], loads, { pick: ["a"], main: "zz" }, { pick: ["a"] }],
        ["through two fields, the last one first", [list("last", { choicesFromQuestion: "main" }), main(), pick], loads, { last: "b", main: "a", pick: ["a"] }, { last: "b", main: "a", pick: ["a"] }],
        ["another spelling of a selected option", [{ ...pick, choices: ["High", "Low", "Mid"] }, main(selected)], {}, { pick: ["High", "Low"], main: "LOW" }, { pick: ["High", "Low"], main: "Low" }],
        ["an option that is not selected", [{ ...pick, choices: ["High", "Low", "Mid"] }, main(selected)], {}, { pick: ["High"], main: "Mid" }, { pick: ["High"] }],
        ["in a group, from a field above it", [pick, group([main()])], loads, { pick: ["a"], g: [{ main: "a" }, { main: "zz" }, { main: "b" }] }, { pick: ["a"], g: [{ main: "a" }, {}, { main: "b" }] }],
        ["in a group, from a field of the same entry", [group([{ type: "checkbox", name: "pick" }, main({ choicesFromQuestion: "panel.pick", ...selected })])], { ...loads, sources: [source("pick", "pick", [], { group: "g" })] }, { g: [{ pick: ["a"], main: "a" }, { pick: ["a"], main: "b" }] }, { g: [{ pick: ["a"], main: "a" }, { pick: ["a"] }] }],
        ["the entries of a group", [{ type: "paneldynamic", name: "g", templateElements: [text("n")] }, main({ choicesFromQuestion: "g", choiceValuesFromQuestion: "n" })], {}, { g: [{ n: "x" }, { n: "y" }], main: "y" }, { g: [{ n: "x" }, { n: "y" }], main: "y" }]
    ]) {
        const first = await formOf({ elements }, { ...options, context });
        const early = first.keep(null);
        const set = await formOf({ elements }, options);
        set.set({ context });
        await settle(30);
        const forms = [first, set, await formOf({ elements }, { ...options, kept: first.keep(null) }), await formOf({ elements }, { ...options, kept: early })];
        await settle(30);
        for (const form of forms) assert.deepEqual(plain(form.answers()), expected, message);
    }
});

test("an answer goes with the option the reader takes away from the other field", { skip }, async () => {
    const elements = [{ type: "checkbox", name: "pick", choices: ["a", "b"] }, list("main", { choicesFromQuestion: "pick", choicesFromQuestionMode: "selected" })];
    const form = await formOf({ elements }, { context: { pick: ["a", "b"], main: "a" } });
    form.field("pick").value = ["b"];
    await settle(10);
    assert.deepEqual(plain(form.answers()), { pick: ["b"] });
    form.field("pick").value = ["a", "b"];
    await settle(10);
    assert.deepEqual(plain(form.answers()), { pick: ["a", "b"] }, "it does not come back");
});

test("a waiting answer never replaces what the reader chose meanwhile, and two fields may share it", { skip }, async () => {
    const slow = { sources: [source("pick", "pick")], scripts: { pick: async () => { await settle(20); return ["a", "b"]; } } };
    const elements = [{ type: "checkbox", name: "pick" }, list("main", { choicesFromQuestion: "pick", showNoneItem: true })];
    const form = await formOf({ elements }, { ...slow, context: { main: "a" } });
    form.field("main").value = "none";
    const early = form.keep(null);
    const next = await formOf({ elements }, { ...slow, kept: early });
    await settle(50);
    for (const one of [form, next]) assert.equal(one.answers().main, "none");
    next.set({ context: { main: "b" } });
    assert.equal(next.answers().main, "b", "a command does replace it");

    const shared = [text("kind"), { type: "checkbox", name: "one", choices: ["a"] }, { type: "checkbox", name: "two", choices: ["b"] },
        ...["one", "two"].map((name) => list(`from ${name}`, { valueName: "v", choicesFromQuestion: name, visibleIf: `{kind} = '${name}'` }))];
    const both = await formOf({ elements: shared }, { context: { kind: "two", v: "b" } });
    const again = await formOf({ elements: shared }, { kept: both.keep(null) });
    for (const one of [both, again]) assert.equal(one.answers().v, "b");
});

test("fields that take their options from each other end no form, and a chain in the wrong order keeps its answers", { skip }, async () => {
    const circle = await formOf({ elements: [list("x", { choicesFromQuestion: "y" }), list("y", { choicesFromQuestion: "x" })] }, { context: { x: "1", y: "1" } });
    assert.equal(circle.step(), "page1");
    const selected = { choicesFromQuestionMode: "selected", type: "checkbox" };
    const chain = [list("last", { ...selected, choicesFromQuestion: "main" }), list("main", { ...selected, choicesFromQuestion: "pick" }), { type: "checkbox", name: "pick", choices: ["a", "b"] }];
    const context = { last: ["b"], main: ["a", "b"], pick: ["a", "b"] };
    const form = await formOf({ elements: chain }, { context });
    assert.deepEqual(plain(form.answers()), context);
    const spelled = await formOf({ elements: chain }, { context: { last: ["B"], main: ["A", "B"], pick: ["A", "B"] } });
    assert.deepEqual(plain(spelled.answers()), context);
});

test("a given answer that waits for its options belongs to its entry, and a later command or the reader replaces it", { skip }, async () => {
    const slow = { sources: [source("pick", "pick")], scripts: { pick: async () => { await settle(20); return ["a", "b", "c"]; } } };
    const pick = { type: "checkbox", name: "pick" };
    const main = list("main", { choicesFromQuestion: "pick", showNoneItem: true });
    const group = { type: "paneldynamic", name: "g", templateElements: [text("host"), main] };
    const g = [{ host: "web", main: "a" }, { host: "db", main: "b" }, { host: "mail", main: "c" }];

    const form = await formOf({ elements: [pick, group] }, { ...slow, context: { g } });
    form.field("g").removePanel(0);
    const next = await formOf({ elements: [pick, group] }, { ...slow, kept: form.keep(null) });
    form.field("g").addPanel();
    await settle(60);
    assert.deepEqual(plain(form.answers()), { g: [g[1], g[2], {}] });
    assert.deepEqual(plain(next.answers()), { g: [g[1], g[2]] });

    for (const [change, expected] of [
        [(f) => f.set({ context: { main: null } }), undefined],
        [(f) => { f.set({ context: { main: "b" } }); f.set({ context: { main: "a" } }); }, "a"],
        [(f) => { f.field("main").value = "none"; }, "none"],
        [async (f) => { f.field("main").value = "none"; await settle(1); f.field("main").clearValue(); }, undefined]
    ]) {
        const one = await formOf({ elements: [pick, main] }, { ...slow, context: { main: "a" } });
        await change(one);
        const other = await formOf({ elements: [pick, main] }, { ...slow, kept: one.keep(null) });
        await settle(60);
        for (const each of [one, other]) assert.equal(each.answers().main, expected);
    }
});

test("an answer nobody can compare with the options is never sent", { skip }, async () => {
    const scripts = { pick: () => ["a", "b"] };
    const main = list("main", { choicesFromQuestion: "pick" });
    const pick = { type: "checkbox", name: "pick" };
    const site = list("site", { choices: ["x", "y"], isRequired: true });
    for (const [message, elements, options] of [
        ["the other field is hidden", [text("kind"), { ...pick, visibleIf: "{kind} = 'z'" }, main], { scripts }],
        ["its list waits for the reader", [site, pick, main], { scripts, sources: [source("pick", "pick", ["site"])] }],
        ["its list failed, and then it was hidden", [text("kind"), { ...pick, visibleIf: "{kind} empty" }, main], { scripts: { pick: () => ({}) } }]
    ]) {
        const form = await formOf({ elements }, { sources: [source("pick", "pick")], ...options, context: { main: "a" } });
        if (message.includes("failed")) {
            form.field("kind").value = "k";
            await settle(5);
        }
        assert.equal(form.answers().main, undefined, message);
    }

    const shared = [site, { ...pick, name: "one" }, { ...pick, name: "two", choices: ["b"] },
        ...["one", "two"].map((name) => list(`from ${name}`, { valueName: "v", choicesFromQuestion: name, visible: name === "two" }))];
    const form = await formOf({ elements: shared }, { scripts, sources: [source("one", "pick", ["site"])], context: { v: "b" } });
    form.set({ context: { two: ["b"] } });
    await settle(5);
    assert.equal(form.answers().v, "b", "a hidden field takes nothing from the one that is shown");
});

test("a list that failed keeps the answer for Try again", { skip }, async () => {
    let asked = 0;
    const form = await formOf({ elements: [{ type: "checkbox", name: "pick" }, list("main", { choicesFromQuestion: "pick" })] }, {
        sources: [source("pick", "pick")], scripts: { pick: () => (asked++ ? ["a"] : {}) }, context: { main: "a" }
    });
    await settle(5);
    assert.equal(form.state("pick"), "failed");
    form.retry(form.field("pick"));
    await settle(5);
    assert.deepEqual([form.state("pick"), form.answers().main], ["loaded", "a"]);
});

test("until the options are there no script gets the answer, and Finish waits for them, in a repeating group too", { skip }, async () => {
    const late = (answer) => async () => { await settle(40); return answer; };
    const main = list("main", { choicesFromQuestion: "pick" });
    const pick = { type: "checkbox", name: "pick" };
    const steps = { pages: [{ name: "one", elements: [main, text("n")] }, { name: "two", elements: [pick] }] };
    const other = list("other");
    for (const [value, expected] of [["a", "a"], ["zz", undefined]]) {
        const form = await formOf(steps, {
            sources: [source("pick", "pick")], scripts: { pick: late(["a", "b"]), onValidateStep: () => null }, context: { main: value }
        });
        assert.equal(form.answers().main, undefined);
        form.survey.nextPage();
        await settle(10);
        assert.equal(form.called("onValidateStep").length, 0, "Next waits");
        await settle(60);
        assert.equal(form.called("onValidateStep")[0].Context.main, expected);

        const dependent = await formOf({ elements: [pick, main, other] }, {
            sources: [source("pick", "pick"), source("other", "other", ["main"])], scripts: { pick: late(["a", "b"]), other: () => ["o"] }, context: { main: value }
        });
        await settle(80);
        assert.deepEqual(dependent.called("other").map((call) => call.Context.main), [expected]);

        const group = { type: "paneldynamic", name: "g", templateElements: [pick, { ...main, choicesFromQuestion: "panel.pick" }] };
        const grouped = await formOf({ elements: [group] }, {
            sources: [source("pick", "pick", [], { group: "g" })], scripts: { pick: late(["a", "b"]), onFinish: () => [] }, context: { g: [{ main: value }] }
        });
        await grouped.finish(100);
        assert.deepEqual(grouped.called("onFinish").map((call) => call.Context.g?.[0]?.main), [expected]);
    }
    const failed = await formOf({ elements: [{ type: "paneldynamic", name: "g", templateElements: [list("disk")] }] }, {
        sources: [source("disk", "disk", [], { group: "g" })], scripts: { disk: () => { throw new Error("down"); }, onFinish: () => [] }, context: { g: [{ disk: "old" }] }
    });
    await failed.finish(50);
    assert.deepEqual([failed.called("onFinish").length, failed.focused.at(-1)], [0, "status:disk"]);
});

test("Set-UDSurvey sets every answer of a chain in which each one clears the next (-ClearOn), in any order of the values", { skip }, async () => {
    const orders = (names) => names.length < 2 ? [names] : names.flatMap((name) => orders(names.filter((one) => one !== name)).map((rest) => [name, ...rest]));
    const names = ["vcenter", "datacenter", "cluster", "host"];
    const elements = names.map((name, i) => text(name, undefined, i ? { resetValueIf: `{${names[i - 1]}} notempty or {${names[i - 1]}} empty` } : {}));
    const first = { vcenter: "vc1", datacenter: "DC1", cluster: "Prod", host: "h1" };
    for (const next of [{ vcenter: "vc2", datacenter: "DC1", cluster: "Test", host: "h2" }, { vcenter: "vc2", datacenter: "DC2", cluster: "Test", host: "h2" }]) {
        for (const order of orders(names)) {
            const form = await formOf({ elements });
            form.survey.data = first;
            form.set({ context: Object.fromEntries(order.map((name) => [name, next[name]])) });
            await settle(1);
            assert.deepEqual(plain(form.answers()), next, order.join());
        }
    }
});

test("Set-UDSurvey ends with a value the form refuses, and with two fields that clear each other", { skip }, async () => {
    const refusing = await formOf({ elements: [text("a"), text("b", undefined, { resetValueIf: "{b} = 'no'" })] });
    refusing.set({ context: { a: "1", b: "no" } });
    assert.equal(refusing.answers().a, "1");
    const either = (name, other) => text(name, undefined, { resetValueIf: `{${other}} notempty` });
    const form = await formOf({ elements: [either("a", "b"), either("b", "a"), text("c")] });
    form.set({ context: { a: "1", b: "2", c: "3" } });
    assert.equal(form.answers().c, "3");
});

test("a list that depends on the field that takes its options from it ends no form", { skip }, async () => {
    const form = await formOf({ elements: [{ type: "checkbox", name: "pick" }, list("main", { choicesFromQuestion: "pick" })] }, {
        sources: [source("pick", "pick", ["main"])], scripts: { pick: () => ["a"] }, context: { main: "a" }
    });
    assert.equal(form.step(), "page1");
});

test("answers taken from a list that loads go with the answer it depends on", { skip }, async () => {
    const elements = [list("site", { choices: ["x", "y"], isRequired: true }), { type: "checkbox", name: "pick" }, list("main", { choicesFromQuestion: "pick" })];
    const scripts = { pick: async () => { await settle(20); return ["a", "b"]; } };
    const form = await formOf({ elements }, { sources: [source("pick", "pick", ["site"])], scripts, context: { site: "x", main: "a" } });
    form.field("site").clearValue();
    await settle(1);
    form.field("site").value = "y";
    await settle(50);
    assert.deepEqual(plain(form.answers()), { site: "y" });
});

test("an answer two fields share stays until the reader says which of them is shown", { skip }, async () => {
    const elements = [text("kind"), { type: "checkbox", name: "one", choices: ["a"] }, { type: "checkbox", name: "two", choices: ["b"] },
        ...["one", "two"].map((name) => list(`from ${name}`, { valueName: "v", choicesFromQuestion: name, visibleIf: `{kind} = '${name}'` }))];
    const form = await formOf({ elements }, { context: { v: "b" } });
    form.field("kind").value = "two";
    await settle(10);
    assert.equal(form.answers().v, "b");
});

test("answers for a large group are given at once", { skip }, async () => {
    const elements = [{ type: "checkbox", name: "pick", choices: ["a"] }, { type: "paneldynamic", name: "g", templateElements: [list("main", { choicesFromQuestion: "pick" })] }];
    const g = Array.from({ length: 300 }, () => ({ main: "a" }));
    const scripts = { pick: async () => { await settle(5); return ["a"]; } };
    for (const options of [{}, { sources: [source("pick", "pick")], scripts }]) {
        const form = await formOf({ elements }, { ...options, context: {} });
        let changes = 0;
        form.field("g").survey.onValueChanged.add(() => changes++);
        form.set({ context: { g } });
        await settle(30);
        assert.deepEqual(plain(form.answers().g), g);
        assert.ok(changes < 10, `${changes} changes`);
    }
});
