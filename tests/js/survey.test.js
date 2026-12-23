// The parts of the Survey module that need no package: addresses, script answers, labels, the
// author's definition. The form itself: survey-form.test.js. Run: node --test tests/js/
import { test } from "node:test";
import assert from "node:assert/strict";
import { addressRule, imageRule } from "../../modules/PowerShellUniversal.Component.Survey/Components/address.js";
import { callEndpoint, componentsIn, errorsIn, isFailure, parseAnswer } from "../../modules/PowerShellUniversal.Component.Survey/Components/answer.js";
import { HIDE_EMPTY, prepareDefinition } from "../../modules/PowerShellUniversal.Component.Survey/Components/definition.js";
import { fill, LABEL_KEYS, labelsOf, languageOf } from "../../modules/PowerShellUniversal.Component.Survey/Components/labels.js";
import { stillOffered } from "../../modules/PowerShellUniversal.Component.Survey/Components/lists.js";

const APP = "https://psu.example.com/app/page";

test("addresses: the app's own server and what -AllowedUrl names, nothing else", () => {
    const allowed = addressRule(["https://cmdb.example.com/api"], APP);
    for (const good of ["/endpoint/list", "list?x=1", "https://psu.example.com/x", "https://cmdb.example.com/api", "https://cmdb.example.com/api/hosts?a=b"]) assert.ok(allowed(good), good);
    for (const bad of [
        "https://cmdb.example.com/apix", "https://cmdb.example.com/", "http://cmdb.example.com/api/", "https://cmdb.example.com.evil.example/api/",
        "https://cmdb.example.com/api/../secret", "https://cmdb.example.com/api/%2e%2e/secret", "https://cmdb.example.com/api/..%2fsecret",
        "//evil.example/x", "https://user:pw@cmdb.example.com/api/x", "javascript:alert(1)", "data:text/html,x", "file:///etc/passwd", "https://"
    ]) assert.ok(!allowed(bad), bad);
});

test("images: the address rule, pictures inside the definition, never an address with a placeholder", () => {
    const allowed = imageRule(addressRule([], APP));
    assert.ok(allowed("/logo.png"));
    assert.ok(allowed("data:image/png;base64,AAAA"));
    assert.ok(!allowed("data:text/html,<script>"));
    assert.ok(!allowed("/log?user={name}"));
    assert.ok(!allowed("https://evil.example/x.png"));
});

test("answers: errors of both kinds, components, failed scripts, and nothing else", async () => {
    const field = { type: "ud-survey-error", field: "name", message: "Taken" };
    assert.deepEqual(errorsIn([field, null, "text"]), [{ field: "name", message: "Taken" }]);
    assert.deepEqual(errorsIn({ valid: false, validationError: "No", activeStep: -1 }), [{ field: "", message: "No" }]);
    assert.deepEqual(errorsIn({ valid: true }), []);
    assert.deepEqual(errorsIn(null), []);
    assert.equal(componentsIn(["text", 5, { rows: 1 }, field]), null);
    assert.deepEqual(componentsIn([[{ type: "mu-typography" }], "x"]), [{ type: "mu-typography" }]);
    const failure = { type: "error", errorRecords: [{}] };
    assert.ok(isFailure(failure));
    assert.equal(componentsIn(failure), null);
    assert.ok(!isFailure([{ type: "mu-alert" }]));
    assert.deepEqual(parseAnswer("[1]"), [1]);
    assert.equal(parseAnswer("no json"), "no json");
    assert.equal(await callEndpoint(undefined, {}), null);
    assert.ok(isFailure(await callEndpoint(() => Promise.reject(new Error("gone")), {})));
});

test("labels: two languages with the same keys, -Labels wins in any case, text only", () => {
    assert.equal(languageOf("de-CH"), "de");
    assert.equal(languageOf(undefined), "en");
    assert.deepEqual(Object.keys(labelsOf("de")).sort(), Object.keys(labelsOf("en")).sort());
    assert.equal(labelsOf("fr").next, "Next");
    const labels = labelsOf("de", { Next: "Los", back: 5, unknown: "x" });
    assert.equal(labels.next, "Los");
    assert.equal(labels.back, "Zurück");
    assert.ok(!("unknown" in labels));
    assert.ok(!LABEL_KEYS.includes("finish"), "Finish is -FinishText");
    assert.equal(fill("Step {number} {other}", { number: 2 }), "Step 2 {other}");
});

test("the definition: ignored keys, blocked images, defaults, and lists that are not empty yet", () => {
    const definition = {
        navigateToUrl: "https://evil.example", cookieName: "c", surveyId: "s", logo: "https://evil.example/l.png",
        elements: [
            { type: "dropdown", name: "own", placeholder: "Pick" },
            { type: "dropdown", name: "listed", hideIfChoicesEmpty: true },
            { type: "dropdown", name: "fixed", hideIfChoicesEmpty: true, choices: [] },
            { type: "image", name: "pic", imageLink: { default: "/ok.png", de: "https://evil.example/x.png" } },
            { type: "paneldynamic", name: "disks", templateElements: [{ type: "radiogroup", name: "listed", hideIfChoicesEmpty: true }, { type: "radiogroup", name: "store", hideIfChoicesEmpty: true }] }
        ]
    };
    const before = structuredClone(definition);
    const { json, ignored, blocked } = prepareDefinition(definition, {
        sources: [{ field: "listed", group: "" }, { field: "store", group: "disks" }], labels: labelsOf("en"), isImageAllowed: imageRule(addressRule([], APP))
    });
    assert.deepEqual(definition, before, "the given definition stays as it is");
    assert.deepEqual(ignored, ["navigateToUrl", "cookieName", "surveyId"]);
    assert.deepEqual(blocked, [{ field: "", address: "https://evil.example/l.png" }, { field: "pic", address: "https://evil.example/x.png" }]);
    const [own, listed, fixed, pic, disks] = json.elements;
    assert.equal(own.placeholder, "Pick");
    assert.equal(listed.placeholder, "Select ...");
    assert.deepEqual([listed[HIDE_EMPTY], listed.hideIfChoicesEmpty], [true, undefined]);
    assert.equal(fixed.hideIfChoicesEmpty, true);
    assert.ok(!("imageLink" in pic));
    assert.equal(disks.addPanelText, "Add");
    assert.equal(disks.templateElements[0].hideIfChoicesEmpty, true, "a field of the same name outside the group is another one");
    assert.equal(disks.templateElements[1][HIDE_EMPTY], true);
});

test("what a new list still offers of an answer, in the list's own type", () => {
    assert.equal(stillOffered("2", [1, 2]), 2);
    assert.equal(stillOffered("x", ["a"]), undefined);
    assert.equal(stillOffered("a", [{ value: "a", text: "A" }]), "a");
    assert.deepEqual(stillOffered(["a", "x"], ["a", "b"]), ["a"]);
    assert.equal(stillOffered(["x"], ["a"]), undefined);
    assert.equal(stillOffered("other", ["a"], ["other"]), "other");
});
