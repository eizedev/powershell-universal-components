// A page that stands in for a PSU app with New-UDSurvey forms, without a PSU instance: React and the
// module's built bundle as PSU loads them, and the few functions of window.UniversalDashboard the
// component uses. Needs the bundle: npm ci && npm run build in modules/PowerShellUniversal.Component.Survey.
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const module = fileURLToPath(new URL("../../modules/PowerShellUniversal.Component.Survey/", import.meta.url));
const dist = join(module, "dist");
const bundle = existsSync(dist) ? readdirSync(dist).find((file) => /^index\..*\.bundle\.js$/.test(file)) : undefined;
export const isBuilt = Boolean(bundle);
export const APP = "https://psu.example.com/app/form";

const umd = (name) => readFileSync(join(module, "node_modules", name, "umd", `${name}.production.min.js`), "utf8");

/** Runs in the page: PSU's side of a component. `psuCall` is the test's function that answers the scripts. */
function standIn() {
    const { React, ReactDOM } = window;
    window.react = React;
    window.reactdom = ReactDOM;
    const components = {};
    const topics = {};
    let tokens = 0;
    const post = async (url, data, done) => done(await window.psuCall(url.split("/").pop(), JSON.parse(JSON.stringify(data ?? null))));
    window.UniversalDashboard = {
        register: (type, component) => (components[type] = component),
        post,
        postWithHeaders: post,
        subscribe(topic, listener) {
            tokens += 1;
            (topics[topic] ??= {})[`t${tokens}`] = listener;
            return `t${tokens}`;
        },
        unsubscribe: (token) => Object.values(topics).forEach((listeners) => delete listeners[token]),
        publish: (topic, data) => Object.values(topics[topic] ?? {}).forEach((listener) => listener(topic, data)),
        renderComponent: (item) => Array.isArray(item)
            ? item.map((one, index) => React.createElement(React.Fragment, { key: index }, window.UniversalDashboard.renderComponent(one)))
            : components[item.type] ? React.createElement(components[item.type], { ...item, key: item.id }) : React.createElement("div", { "data-type": item.type }, item.text)
    };
    let root = null;
    let round = 0;
    let shown = [];
    /** Draws the components; called again without any, it mounts the same ones anew, as PSU does. */
    window.mount = (items = shown) => {
        shown = items;
        round += 1;
        root ??= ReactDOM.createRoot(document.getElementById("root"));
        root.render(React.createElement(React.Fragment, { key: round }, items.map((item) => window.UniversalDashboard.renderComponent(item))));
    };
}

const html = (css) => `<!doctype html><html data-theme="light"><head><meta charset="utf-8"><title>Form</title>
<style>body { margin: 0; padding: 24px; font: 16px sans-serif; } ${css}</style></head><body><div id="root"></div>
<script src="/react.js"></script><script src="/react-dom.js"></script><script>(${standIn})()</script><script src="/bundle.js"></script></body></html>`;

/**
 * Opens a page with one form.
 * @param {import("@playwright/test").Page} page
 * @param {object} definition the SurveyJS definition
 * @param {{ scripts?: Record<string, (data: object) => unknown>, lists?: object[], context?: object, css?: string, props?: object, files?: Record<string, [string, string]> }} options
 * `scripts` answer as PSU does, by the name of their prop; `files` are more files of the app's server, path to type and text
 * @returns {Promise<{ calls: { name: string, data: object }[], asked: string[] }>} the scripts that ran, and
 * every address the page asked for besides its own files
 */
export async function openForm(page, definition, { scripts = {}, lists = [], context, css = "", props = {}, files: more = {} } = {}) {
    const calls = [];
    const asked = [];
    const files = { "/app/form": ["text/html", html(css)], "/react.js": ["text/javascript", umd("react")], "/react-dom.js": ["text/javascript", umd("react-dom")], "/bundle.js": ["text/javascript", bundle && readFileSync(join(dist, bundle), "utf8")], ...more };
    await page.route("**/*", async (route) => {
        const url = new URL(route.request().url());
        const [contentType, body] = (url.origin === new URL(APP).origin && files[url.pathname]) || [];
        if (body) return route.fulfill({ contentType: `${contentType}; charset=utf-8`, body });
        // blob: is the browser's own, such as the buttons WebKit draws on a video
        if (url.pathname !== "/favicon.ico" && url.protocol !== "blob:") asked.push(url.href);
        return route.fulfill({ status: 404, body: "" });
    });
    await page.exposeFunction("psuCall", async (name, data) => {
        calls.push({ name, data });
        return (await scripts[name](data)) ?? null;
    });
    await page.goto(APP);
    const endpoints = Object.fromEntries(Object.keys(scripts).map((name) => [name, { endpoint: true, name }]));
    await page.evaluate((item) => window.mount([item]), {
        type: "ud-survey", id: "form", locale: "en", definition: JSON.stringify(definition), lists: JSON.stringify(lists),
        context: context ? JSON.stringify(context) : null, ...endpoints, ...props
    });
    await page.locator("#form .sd-root-modern").waitFor();
    return { calls, asked };
}

/**
 * What a second in the page looks like around one element: whether the page draws, and what a click on the
 * element would hit. A page that draws no frame lets every click of Playwright wait for ever.
 * @param {import("@playwright/test").Locator} locator
 * @returns {Promise<{ frames: number, timers: number, longestGap: number, visible: string, first: number[], last: number[], hit: string }>}
 */
export const drawingAround = (locator) => locator.evaluate(async (element) => {
    element.scrollIntoView({ block: "center" });
    const place = () => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return [x, y, width, height].map(Math.round);
    };
    const seen = { frames: 0, timers: 0, longestGap: 0, visible: document.visibilityState, first: place() };
    const start = performance.now();
    let before = start;
    const draw = () => {
        seen.frames += 1;
        if (performance.now() - start < 1000) requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
    while (performance.now() - start < 1000) {
        await new Promise((done) => setTimeout(done, 20));
        seen.timers += 1;
        seen.longestGap = Math.max(seen.longestGap, Math.round(performance.now() - before));
        before = performance.now();
    }
    const [x, y, width, height] = place();
    const hit = document.elementFromPoint(x + width / 2, y + height / 2);
    return { ...seen, last: [x, y, width, height], hit: element.contains(hit) ? "the element" : (hit?.outerHTML.slice(0, 200) ?? "nothing") };
});

/** A definition with every place that can show a picture, a video or a frame: `player` stands where a frame is possible. */
export const pictures = (address, player = address) => {
    const kinds = {
        image: { imageLink: player }, video: { type: "image", contentMode: "video", imageLink: address }, player: { type: "image", contentMode: "youtube", imageLink: player },
        imagepicker: { choices: [{ value: 1, imageLink: address }, { value: 2, imageLink: address }] }, films: { type: "imagepicker", contentMode: "video", choices: [{ value: 1, imageLink: address }] },
        imagemap: { imageLink: address, areas: [{ value: "a", shape: "rect", coords: "0,0,9,9" }] }, signaturepad: { backgroundImage: address }
    };
    const fields = (prefix) => Object.entries(kinds).map(([kind, more]) => ({ type: kind, name: `${prefix}${kind}`, ...more }));
    const columns = Object.entries(kinds).map(([kind, { type = kind, ...more }]) => ({ name: kind, cellType: type, ...more }));
    return {
        logo: address, backgroundImage: address, headerView: "advanced", title: "Pictures",
        elements: [
            ...fields(""), { type: "imagepicker", name: "listed", choicesByUrl: { url: "/pictures", imageLinkName: "imageLink" } }, { type: "imagepicker", name: "scripted" },
            { type: "html", name: "html", html: typeof address !== "string" ? "" : `<img src="${address}"><video src="${address}" poster="${address}"></video><iframe src="${address}"></iframe>` },
            { type: "paneldynamic", name: "group", panelCount: 1, templateElements: fields("in-") },
            { type: "matrixdynamic", name: "rows", rowCount: 1, columns, detailPanelMode: "underRow", detailElements: fields("detail-") },
            { type: "matrixdropdown", name: "fixed", rows: ["r"], columns },
            ...columns.map(({ name, cellType, ...more }) => ({ type: "matrixdropdown", name: `by-${name}`, rows: ["r"], cellType, ...more, columns: [{ name: "c", ...more }] }))
        ]
    };
};
