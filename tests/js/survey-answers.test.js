// What the scripts get of every kind of question whose value holds several answers: only what the reader
// sees, complete, and filled from outside in any spelling. On the real survey-core, as survey-form.test.js.
import { test } from "node:test";
import assert from "node:assert/strict";
import { formOf, skip } from "./survey-form-setup.js";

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
