// The conditions the survey showcase makes of its rows (Onboarding.Data.ps1), in the module's real form: the
// browser and the check on the server have to agree. The check: tests/powershell/SurveyDemoRows.Tests.ps1.
import test from "node:test";
import assert from "node:assert/strict";
import { formOf, skip } from "./survey-form-setup.js";

const shown = (when, visibleIf) => formOf({ pages: [{ name: "one", elements: [when, { type: "text", name: "more", visibleIf }] }] });

test("a condition on a switch counts an untouched switch as off", { skip }, async () => {
    // as New-UDSurveyField writes a switch
    const untouched = { type: "boolean", name: "admin", defaultValue: false };
    const off = await shown(untouched, "{admin} anyof [false]");
    assert.equal(off.field("more").isVisible, true);
    off.survey.setValue("admin", true);
    assert.equal(off.field("more").isVisible, false);
    const on = await shown(untouched, "{admin} anyof [true]");
    assert.equal(on.field("more").isVisible, false);
    on.survey.setValue("admin", true);
    assert.equal(on.field("more").isVisible, true);
});

test("a condition on a choice compares its texts, also those that are the same number", { skip }, async () => {
    for (const [choices, list, yes, no] of [
        [["Office", "Home", "Both"], "'Home', 'Both'", "Both", "Office"],
        [[0, 1, 2], "'1', '2'", 2, 0],
        [[0, 1, 2], "'0'", 0, 1],
        [["3.1", "3.10"], "'3.1'", "3.1", "3.10"],
        [["007", "7"], "'007'", "007", "7"]
    ]) {
        const form = await shown({ type: "radiogroup", name: "place", choices }, `substring({place}, 0) anyof [${list}]`);
        assert.equal(form.field("more").isVisible, false);
        form.survey.setValue("place", yes);
        assert.equal(form.field("more").isVisible, true);
        form.survey.setValue("place", no);
        assert.equal(form.field("more").isVisible, false);
    }
});
