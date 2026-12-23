// What the scripts get of every kind of question whose value holds several answers: only what the reader
// sees, complete, and filled from outside in any spelling. On the real survey-core, as survey-form.test.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { formOf, settle, skip, source } from "./survey-form-setup.js";

const text = (name, visibleIf, more) => ({ type: "text", name, visibleIf, ...more });
const cell = (name, visibleIf, more) => ({ name, cellType: "text", visibleIf, ...more });
const ON = "{show} = 'x'";
const choices = ["a", { value: "b", visibleIf: ON }, "c"];

/** Everything that can stand under a row: a field with and without a condition, a comment, a panel, a group. */
const details = {
    detailPanelMode: "underRow",
    detailElements: [
        text("Note"), text("Why", "{row.Kind} = 'a'", { showCommentArea: true }), { type: "panel", name: "box", visibleIf: "{row.Kind} = 'a'", elements: [text("Inner")] },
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
