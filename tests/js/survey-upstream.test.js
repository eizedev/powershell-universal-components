// The upgrade guard of the Survey module: what it takes from survey-core still exists in the installed
// version. A Dependabot pull request that bumps the package fails here with the names that are gone,
// instead of shipping a form that silently lost a check. Needs the module's packages: skipped where they
// are not installed, run without skips by the build job in ci.yml.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

const module = new URL("../../modules/PowerShellUniversal.Component.Survey/", import.meta.url);
const core = new URL("node_modules/survey-core/", module);
const skip = existsSync(new URL("package.json", core)) ? false : "the Survey module's packages are not installed";
const components = readdirSync(new URL("Components/", module)).filter((n) => /\.jsx?$/.test(n)).map((n) => readFileSync(new URL(`Components/${n}`, module), "utf8")).join("\n");
const css = () => readFileSync(new URL("survey-core.css", core), "utf8");

test("definition-keys.json is what the installed survey-core knows", { skip }, async () => {
    const { definitionKeysText, keysFile } = await import("../../build/survey-definition-keys.js");
    assert.equal(readFileSync(keysFile, "utf8"), await definitionKeysText(), "run: node build/survey-definition-keys.js");
});

test("the events and methods of the model that the module uses still exist", { skip }, async () => {
    const { ChoicesRestful, Model, QuestionHtmlModel, QuestionSignaturePadModel, Serializer } = await import(new URL("fesm/survey-core.mjs", core));
    const survey = new Model({ elements: [{ type: "dropdown", name: "a", choicesByUrl: { url: "" } }] });
    const events = [...new Set(components.match(/\bon[A-Z]\w+(?=\.(?:add|remove)\()/g))].concat("onValueChanged", "onQuestionVisibleChanged", "onPanelVisibleChanged", "onPageVisibleChanged", "onDynamicPanelAdded", "onDynamicPanelRemoved");
    assert.ok(events.includes("onCompleting") && events.includes("onProcessHtml"), "the pattern above still finds the events");
    assert.deepEqual(events.filter((name) => typeof survey[name]?.add !== "function"), []);
    // the ways forward that model.js puts its gate in front of
    const methods = ["nextPage", "performNext", "showPreview", "tryComplete", "tryNavigateToPage", "doComplete", "doTimer", "cancelPreview", "setIsNavigationBlocked", "applyTheme", "mergeData", "processText", "dispose"];
    assert.deepEqual(methods.filter((name) => typeof survey[name] !== "function"), []);
    const question = survey.getQuestionByName("a");
    assert.equal(typeof question.runChoicesByUrl, "function");
    for (const name of ["isRunning", "isWaitingForParameters", "processedUrl", "lastObjHash"]) assert.ok(name in question.choicesByUrl, name);
    // what questions.js overrides
    for (const name of ["run", "sendXmlHttpRequest", "sendFetchRequest", "onError"]) assert.equal(typeof ChoicesRestful.prototype[name], "function", name);
    for (const name of ["setQuestionValue", "loadPreview"]) assert.equal(typeof QuestionSignaturePadModel.prototype[name], "function", name);
    for (const name of ["getProcessedText", "processHtml"]) assert.equal(typeof QuestionHtmlModel.prototype[name], "function", name);
    assert.equal(typeof Serializer.overrideClassCreator, "function");
});

test("SurveyJS hands HTML over before it fills in answers", { skip }, async () => {
    const { FormModel } = await import(new URL("Components/model.js", module));
    const survey = new FormModel({ elements: [{ type: "text", name: "who" }, { type: "html", name: "h", html: "<b>{who}</b>" }] });
    const seen = [];
    survey.onProcessHtml.add((_, options) => seen.push(options.html));
    survey.setValue("who", "<img src=x>");
    assert.ok(survey.getQuestionByName("h").locHtml.renderedHtml);
    assert.ok(seen.length);
    assert.deepEqual([...new Set(seen)], ["<b>{who}</b>"], "an answer reached the HTML before html.js could clean it");
});

test("the theme variables and classes the module sets are in SurveyJS's stylesheet", { skip }, () => {
    const text = css();
    const variables = [...new Set(components.match(/--sjs2-[a-z0-9-]+/g))].filter((name) => !name.endsWith("-"));
    assert.ok(variables.length > 20);
    assert.deepEqual(variables.filter((name) => !text.includes(name)), []);
    const own = readFileSync(new URL("Components/survey.css", module), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    // classes SurveyJS gives its elements without a rule of its own are only in its code
    const known = text + readFileSync(new URL("fesm/survey-core.mjs", core), "utf8");
    const classes = [...new Set(own.match(/\.s[dv]-[\w-]+/g))];
    assert.ok(classes.length > 5);
    assert.deepEqual(classes.filter((name) => !known.includes(name.slice(1))), []);
});

// what a reader downloads once: 601 KiB when written, the rest is room for updates of survey-core
const BUNDLE_LIMIT_KIB = 640;
const dist = new URL("dist/", module);
const bundle = existsSync(dist) && readdirSync(dist).find((n) => /^index\.\w+\.bundle\.js$/.test(n));

test("the compressed bundle stays within its limit", { skip: bundle ? false : "the Survey module is not built" }, () => {
    const size = Math.ceil(gzipSync(readFileSync(new URL(bundle, dist)), { level: 9 }).length / 1024);
    assert.ok(size <= BUNDLE_LIMIT_KIB, `${size} KiB: find out what made it grow before raising BUNDLE_LIMIT_KIB (${BUNDLE_LIMIT_KIB})`);
});
