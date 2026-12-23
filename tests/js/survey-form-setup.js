// The Survey module's real form (form.js) on the real survey-core, without a browser: shared by the
// survey-*.test.js files that need the module's packages. What the browser gives it is replaced here:
// the page's address, the web (fetch, XMLHttpRequest) and the component around it (`ui`).
import { existsSync } from "node:fs";

const module = new URL("../../modules/PowerShellUniversal.Component.Survey/", import.meta.url);
export const skip = existsSync(new URL("node_modules/survey-core/package.json", module)) ? false : "the Survey module's packages are not installed";
export const settle = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms));

/** Every address a form asked for, however it was asked, since `requests.length = 0`. */
export const requests = [];
let web = null;
globalThis.document = { baseURI: "https://psu.example.com/app" };
globalThis.fetch = async (url, options) => {
    requests.push({ url: String(url), redirect: options?.redirect });
    if (!web) throw new Error("no web");
    return { ok: true, status: 200, url: String(url), text: async () => web(String(url)) };
};
globalThis.XMLHttpRequest = class {
    open(_, url) {
        this.url = url;
    }
    setRequestHeader() {}
    send() {
        requests.push({ url: String(this.url), xhr: true });
    }
};

/**
 * A form as Survey.jsx makes it.
 * @param {object} definition
 * @param {object} options `sources` are the lists, `scripts` answer by the name of their prop, `answer`
 * gives the text for a web address; the rest are props
 */
export async function formOf(definition, { sources = [], scripts = {}, answer = null, context, kept = null, ...props } = {}) {
    const { createForm } = await import(new URL("Components/form.js", module));
    const snapshot = await import(new URL("Components/snapshot.js", module));
    web = answer;
    const calls = [];
    const said = [];
    const focused = [];
    const busy = [];
    const endpoint = (name) => scripts[name] && (async (payload) => {
        calls.push({ name, ...structuredClone(payload) });
        return scripts[name](payload);
    });
    const ui = {
        focus: { question: (q) => focused.push(q.name), status: (q) => focused.push(`status:${q.name}`), message: () => focused.push("message") },
        say: (text) => text && said.push(text),
        busy: (kind) => busy.push(kind),
        finishing: (finishing) => busy.push(finishing ? "finishing" : null),
        finished: (components) => said.push({ components }),
        lists() {}
    };
    const form = createForm({ id: "form", locale: "en", definition: JSON.stringify(definition), lists: JSON.stringify(sources), context: context && JSON.stringify(context), ...props }, { endpoint, ui, kept, mode: "light" });
    const { survey, lists } = form;
    const field = (name) => survey.getQuestionByName(name);
    return {
        ...form, calls, said, focused, busy, field,
        called: (name) => calls.filter((c) => c.name === name),
        state: (name) => lists.stateOf(field(name))?.state,
        choices: (name) => field(name).choices.map((c) => c.value),
        steps: () => snapshot.visibleSteps(survey).map((p) => p.name),
        step: () => snapshot.currentStep(survey).name,
        answers: (options) => snapshot.visibleAnswers(survey, options),
        set: (command) => form.run({ ...command, context: command.context && JSON.stringify(command.context) }),
        async next() {
            survey.nextPage();
            await settle(30);
        },
        async finish(ms = 20) {
            survey.tryComplete();
            await settle(ms);
        }
    };
}

export const source = (field, prop, dependsOn = [], more = {}) => ({ field, group: "", prop, dependsOn, itemDependsOn: [], ...more });
export const list = (name, more = {}) => ({ type: "dropdown", name, ...more });
