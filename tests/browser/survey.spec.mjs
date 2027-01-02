// The form of New-UDSurvey in a real page: what a reader sees and where the focus is, which the unit tests
// (tests/js/survey-form.test.js) cannot show. The page stands in for a PSU app (survey-page.mjs).
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { formWith, isBuilt, openForm, pictures } from "./survey-page.mjs";

// CI builds the bundle first: there a missing one is a failure, not a skip
test.skip(!isBuilt && !process.env.CI, "build the Survey module first");

const text = (name, more = {}) => ({ type: "text", name, title: name, ...more });
const button = (page, name) => page.getByRole("button", { name, exact: true });
const field = (page, name) => page.getByRole("textbox", { name });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const twoSteps = { pages: [{ name: "one", title: "One", elements: [text("a", { isRequired: true })] }, { name: "two", title: "Two", elements: [text("b")] }] };

// Only this test guards safeHtml (html.js): it needs the parser of a browser, which Node does not have.
test("author's HTML: scripts and foreign addresses are gone, answers stay text", async ({ page }) => {
    const definition = {
        elements: [
            text("who"),
            text("secret"),
            { type: "html", name: "h", html: '<b style="position: fixed" id="own" class="sd-btn" name="own" tabindex="0">Hi {who}</b> <a href="/ok">own</a> <a href="https://other.example/x">other</a><img src="https://other.example/i.png" onerror="window.ran = 1"><script>window.ran = 1</script><form action="/go"><input name="n"></form>' },
            { type: "paneldynamic", name: "g", panelCount: 1, templateElements: [text("size"), { type: "html", name: "p", html: "<i>Size {panel.size}</i>" }] }
        ]
    };
    const { asked } = await openForm(page, definition, { context: { who: "<img src=x onerror='window.ran = 1'> {secret}", secret: "filled in", g: [{ size: "7" }] } });
    const shown = page.locator("#form [data-name=h]");
    await expect(shown.locator("b")).toHaveText("Hi <img src=x onerror='window.ran = 1'> {secret}");
    expect(await shown.locator("b").evaluate((element) => element.getAttributeNames())).toEqual([]);
    await expect(page.locator("#form [data-name=p] i")).toHaveText("Size 7");
    await expect(shown.getByRole("link", { name: "own" })).toHaveAttribute("href", "/ok");
    await expect(shown.getByRole("link", { name: "other" })).toHaveCount(0);
    await expect(shown.locator("img[src], img[onerror], form, input, script")).toHaveCount(0);
    expect(await page.evaluate(() => window.ran)).toBeUndefined();
    expect(asked).toEqual([]);
});

/** What a page does within 15 seconds: one that hangs fails with the name of the step, not only the test. */
const step = (name, run) => test.step(name, run, { timeout: 15000 });
/** Opens the form with its lists of pictures and gives every address it asked for besides those lists. */
const loadedBy = async (page, address, { player = address, ...props } = {}) => {
    const { asked } = await step("open the form", () => openForm(page, pictures(address, player), {
        props, scripts: { pics: () => JSON.stringify([{ value: 1, imageLink: address }]) }, lists: [{ field: "scripted", group: "", prop: "pics", dependsOn: [], itemDependsOn: [] }],
        files: { "/pictures": ["application/json", JSON.stringify([{ value: 1, imageLink: address }])] }
    }));
    await wait(400);
    await step("show the details of a row", () => page.getByRole("button", { name: "Show Details" }).click());
    await wait(300);
    await step("the page still answers", () => page.evaluate(() => new Promise((done) => requestAnimationFrame(done))));
    return asked;
};

for (const [name, address] of Object.entries({
    "a text": "https://other.example/x.png", "a list": ["https://other.example/x.png"], "a list in a list": [["https://other.example/x.png"]],
    "a text per language": { default: "https://other.example/x.png", de: "https://other.example/y.png" }, "a list per language": { default: ["https://other.example/x.png"] },
    "a link to YouTube": "youtu.be/abc123", "a full link to YouTube": { default: "https://www.youtube.com/watch?v=abc123" }, "a frame of YouTube": ["https://www.youtube.com/embed/abc123"]
})) {
    test(`pictures, videos and frames of every kind of field load from no other server: ${name}`, async ({ page }) => {
        const asked = await loadedBy(page, address);
        expect(asked.filter((url) => !url.startsWith("https://psu.example.com/"))).toEqual([]);
        await expect(page.locator("#form [data-name=image]")).toBeVisible();
    });
}

test("pictures and videos load from the app's own server", async ({ page }) => {
    expect(new Set(await loadedBy(page, "/own.png"))).toEqual(new Set(["https://psu.example.com/own.png"]));
});

test("frames and videos load from another server with -AllowedUrl", async ({ page }) => {
    // not one address for both: in WebKit on Linux, Playwright can take a video with a frame's address for a navigation of the page that never ends
    const picture = "https://cdn.example/x.png";
    const asked = await loadedBy(page, picture, { player: "https://youtu.be/abc123", allowedUrl: ["https://cdn.example/", "https://www.youtube.com/embed/"] });
    expect(new Set(asked)).toEqual(new Set([picture, "https://www.youtube.com/embed/abc123"]));
    await expect(page.locator("#form [data-name^=detail-]").first()).toBeVisible();
    await expect(page.locator("#form iframe[src^='https://www.youtube.com/embed/']")).not.toHaveCount(0);
});

test("colours and sizes load nothing", async ({ page }) => {
    const style = "url(https://other.example/x.svg#a)";
    const colours = Object.fromEntries(["idle", "hover", "selected"].flatMap((state) => ["FillColor", "StrokeColor", "StrokeWidth"].map((part) => [state + part, style])));
    const { asked } = await openForm(page, { elements: [{ type: "imagemap", name: "map", imageLink: "/own.svg", defaultValue: ["a"], ...colours, areas: [{ value: "a", shape: "rect", coords: "0,0,90,90" }, { value: "b", shape: "rect", coords: "100,0,190,90", ...colours }] }] }, {
        files: { "/own.svg": ["image/svg+xml", '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100"/></svg>'] }
    });
    await expect(page.locator("#form [data-name=map] rect")).toHaveCount(2);
    await wait(300);
    expect(asked).toEqual([]);
});

/** What the page's own objects hold: a form adds nothing to them. */
const ownNames = () => JSON.stringify([Object, Object.prototype, Function.prototype, Array.prototype].map((o) => Object.getOwnPropertyNames(o).sort()));

for (const name of ["__proto__", "constructor", "prototype"]) {
    test(`a form leaves the objects of the page alone: ${name}`, async ({ page }) => {
        await page.addInitScript(`window.ownBefore = (${ownNames})()`);
        const columns = [{ name: "added", cellType: "text", defaultValue: "yes" }];
        const inner = [text("added", { defaultValue: "yes" })];
        const definition = {
            title: { default: "T", [name]: { added: 1 } },
            calculatedValues: [{ name, expression: "1", includeIntoResult: true }],
            triggers: [{ type: "setvalue", expression: "{typed} notempty", setToName: name, setValue: { added: 1 } }],
            elements: [
                text("typed"), text(name), text("named", { valueName: name }),
                ...[name, `${name}|Text`, { value: name }, [name]].map((row, index) => ({ type: "matrixdropdown", name: `fixed${index}`, rows: [row, "r"], columns })),
                { type: "matrixdynamic", name: "keyed", keyName: "key", rowCount: 1, columns: [{ name: "key", cellType: "text" }, { name, cellType: "text", defaultValue: { added: 1 } }, ...columns] },
                { type: "matrix", name: "plain", rows: [name, "r"], columns: ["added"], cells: { [name]: { added: "x" } }, defaultValue: { [name]: "added" } },
                { type: "multipletext", name: "many", items: [{ name, defaultValue: "yes" }, { name: "added", defaultValue: "yes" }] },
                { type: "multipletext", name, items: [{ name: "added", defaultValue: "yes" }] },
                { type: "paneldynamic", name: "group", keyName: "id", panelCount: 1, templateElements: [text("id"), ...inner, { type: "multipletext", name, items: [{ name: "added", defaultValue: "yes" }] }] },
                { type: "checkbox", name: "picked", showOtherItem: true, choices: [name, { value: name, showCommentArea: true, elements: inner }, "b"], defaultValue: [name] },
                { type: "checkbox", name: "listed", choices: [] }, { type: "checkbox", name: "loaded", choicesByUrl: { url: "/list" } }
            ]
        };
        const list = JSON.stringify([{ value: name, text: "Text" }, "b"]);
        const { calls } = await openForm(page, definition, {
            context: { [name]: { added: 1 }, fixed0: { [name]: { added: 1 } }, group: [{ [name]: { added: 1 }, id: name }] },
            lists: [{ field: "listed", group: "", prop: "list", dependsOn: [], itemDependsOn: [] }], scripts: { list: () => list, onFinish: () => null },
            files: { "/list": ["application/json", list] }
        });
        const form = page.locator("#form");
        await expect(form.getByRole("checkbox", { name: "b", exact: true })).toHaveCount(3);
        await expect(form.getByRole("checkbox", { name: "Text" })).toHaveCount(0);
        // a reader may type what they like
        await field(page, "typed").first().fill(name);
        await form.locator("[data-name=keyed] input").first().fill(name);
        await form.locator("[data-name=picked]").getByRole("checkbox", { name: /other/i }).check();
        await form.locator("[data-name=picked] textarea, [data-name=picked] input[type=text]").first().fill(name);
        await page.keyboard.press("Tab");
        await button(page, "Finish").click();
        await expect.poll(() => calls.filter((call) => call.name === "onFinish").length).toBe(1);
        const { Context: sent } = calls.find((call) => call.name === "onFinish").data;
        expect([sent.typed, sent.keyed[0].key, sent.group[0].id]).toEqual([name, name, name]);
        expect(await page.evaluate(`(${ownNames})() === window.ownBefore`)).toBe(true);
    });
}

test("the focus goes to the first wrong field, then to the next step", async ({ page }) => {
    await openForm(page, twoSteps);
    await button(page, "Next").click();
    await expect(field(page, "a")).toBeFocused();
    await expect(field(page, "a")).toHaveAttribute("aria-invalid", "true");
    await field(page, "a").fill("x");
    await button(page, "Next").click();
    await expect(field(page, "b")).toBeVisible();
    await expect(page.locator("#form")).toBeFocused();
    await expect(page.locator("#form")).toHaveAccessibleName("Step 2 of 2: Two");
});

test("an error of a script: at its field, in its step, or as a message that has the focus", async ({ page }) => {
    let answer = { type: "ud-survey-error", field: "a", message: "This name is taken." };
    await openForm(page, twoSteps, { context: { a: "x" }, scripts: { onFinish: () => answer } });
    await button(page, "Next").click();
    await button(page, "Finish").click();
    await expect(field(page, "a")).toBeFocused();
    await expect(page.locator("#form [data-name=a]")).toContainText("This name is taken.");
    answer = { type: "ud-survey-error", field: "", message: "The quota is reached." };
    await field(page, "a").fill("y");
    await button(page, "Next").click();
    await button(page, "Finish").click();
    await expect(page.locator("#form .udsv-message")).toHaveText("The quota is reached.");
    await expect(page.locator("#form .udsv-message")).toBeFocused();
    await expect(page.locator("#form .udsv-message")).toBeInViewport();
});

test("the pressed button shows that a script runs, and none can be pressed twice", async ({ page }) => {
    let go;
    const { calls } = await openForm(page, twoSteps, { context: { a: "x" }, scripts: { onValidateStep: () => new Promise((done) => (go = done)) } });
    await button(page, "Next").click();
    await expect(page.locator("#form")).toHaveAttribute("data-busy", "next");
    await expect(button(page, "Next")).toBeDisabled();
    const mark = await button(page, "Next").evaluate((element) => getComputedStyle(element, "::before").animationName);
    expect(mark).toContain("udsv-turn");
    go();
    await expect(field(page, "b")).toBeVisible();
    await expect(page.locator("#form")).not.toHaveAttribute("data-busy");
    expect(calls).toHaveLength(1);
});

test("a list that failed: Try again under the field, tied to it for screen readers", async ({ page }) => {
    let isDown = true;
    const definition = { elements: [{ type: "dropdown", name: "list", title: "list", isRequired: true }] };
    await openForm(page, definition, {
        lists: [{ field: "list", group: "", prop: "options1", dependsOn: [], itemDependsOn: [] }],
        scripts: { options1: () => (isDown ? { type: "error", errorRecords: [] } : ["a", "b"]) }
    });
    const status = page.locator("#form .udsv-status-error");
    await expect(status).toBeVisible();
    const id = await status.getAttribute("id");
    const box = page.getByRole("combobox", { name: "list" });
    await expect(box).toHaveAttribute("aria-describedby", new RegExp(`(^| )${id}( |$)`));
    isDown = false;
    await status.getByRole("button").click();
    await expect(status).toHaveCount(0);
    await expect(box).toBeFocused();
    await expect(box).not.toHaveAttribute("aria-describedby", new RegExp(id));
});

test("a list in an old tab says to reload the page, and offers no Try again", async ({ page }) => {
    await openForm(page, { elements: [{ type: "dropdown", name: "list", title: "list" }] }, {
        lists: [{ field: "list", group: "", prop: "options1", dependsOn: [], itemDependsOn: [] }],
        scripts: { options1: () => ({}) }
    });
    const status = page.locator("#form .udsv-status-error");
    await expect(status).toContainText("The server no longer knows this page.");
    await expect(status.getByRole("button")).toHaveCount(0);
});

// without -Id the form gets a GUID, and most of them start with a digit
for (const id of ["9b2f6c1e-0d4a-4c57-8a31-5e7d90c2b614", "9-order", "survey-network", "order.new: 1 #a", "a\"]'\\b", "-1"]) {
    test(`a form works with any -Id: ${id}`, async ({ page }) => {
        const failed = [];
        page.on("pageerror", (error) => failed.push(error.message));
        const select = (name, more = {}) => ({ type: "dropdown", name, title: name, choices: ["x", "y"], ...more });
        await openForm(page, { elements: [
            select("size", { isRequired: true }), { type: "buttongroup", name: "env", title: "env", choices: ["test", "prod"], isRequired: true },
            select("other", { showOtherItem: true }), { type: "checkbox", name: "many", title: "many", choices: ["x", "y"], showCommentArea: true },
            { type: "paneldynamic", name: "disks", title: "disks", panelCount: 1, templateElements: [text("label"), select("tier")] }
        ] }, { props: { id } });
        await button(page, "Add").click();
        await expect(field(page, "label")).toHaveCount(2);
        await button(page, "Finish").click();
        const size = page.getByRole("combobox", { name: "size" });
        await expect(size).toBeFocused();
        // the message at a field, also as a screen reader reads it out
        await expect(size).toHaveAccessibleDescription("Please fill in this field.");
        await expect(page.getByRole("radiogroup", { name: "env" })).toContainText("Please fill in this field.");
        await size.click();
        await page.getByRole("option", { name: "y" }).click();
        await expect(page.locator("[data-name=size]")).toContainText("y");
        await expect(formWith(page, id)).toHaveCount(1);
        expect(failed).toEqual([]);
    });
}

/** Opens a list with the mouse and takes an entry. Forced: SurveyJS lays the shown value over the input, and the click works there too. */
async function choose(page, name, entry) {
    const list = page.getByRole("combobox", { name, exact: true });
    // an open list closes when the page scrolls
    await list.scrollIntoViewIfNeeded();
    await wait(200);
    await list.click({ force: true });
    await page.getByRole("option", { name: entry, exact: true }).filter({ visible: true }).click();
}

/** The reader types and clicks a button while the field still has the focus: only the press ends the typing. */
async function typeAndClick(page, name, value, label) {
    await field(page, name).click();
    await page.keyboard.type(value);
    const box = await button(page, label).boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.up();
    await wait(300);
}

const shownBy = (name, more = {}) => text(name, { visibleIf: "{a} = 'yes'", ...more });
for (const [label, more] of Object.entries({ Next: { pages: [{ name: "last", elements: [text("z")] }] }, Review: { props: { review: true } }, Finish: {} })) {
    for (const isRequired of [true, false]) {
        test(`${label} pressed out of a field that shows ${isRequired ? "a required" : "another"} one: the reader sees it first`, async ({ page }) => {
            const pages = [{ name: "one", elements: [text("a"), shownBy("late", { isRequired })] }, ...(more.pages ?? [])];
            const { calls } = await openForm(page, { pages }, { props: more.props, scripts: { onFinish: () => null } });
            await typeAndClick(page, "a", "yes", label);
            await expect(field(page, "late")).toBeEditable();
            await expect(page.locator("#form")).not.toHaveAttribute("data-busy");
            expect(calls).toHaveLength(0);
            await field(page, "late").fill("seen");
            await button(page, label).click();
            if (label === "Next") await expect(field(page, "z")).toBeVisible();
            else if (label === "Review") await expect(page.getByRole("button", { name: /^Edit/ }).first()).toBeVisible();
            else await expect.poll(() => calls.length).toBe(1);
        });
    }
    test(`${label} pressed out of a field that shows a step: the reader gets to it`, async ({ page }) => {
        const { calls } = await openForm(page, { pages: [{ name: "one", elements: [text("a")] }, { name: "late", visibleIf: "{a} = 'yes'", elements: [text("b")] }, ...(more.pages ?? [])] }, { props: more.props, scripts: { onFinish: () => null } });
        await typeAndClick(page, "a", "yes", label);
        expect(calls).toHaveLength(0);
        // a press on a button that goes with the new step is no click on the one that takes its place
        if (!(await field(page, "b").isVisible())) await button(page, "Next").click();
        await expect(field(page, "b")).toBeEditable();
    });
}

test("the message at a field goes when the reader fills it in after a refused Finish", async ({ page }) => {
    await openForm(page, { elements: [text("a", { isRequired: true }), { type: "dropdown", name: "size", title: "size", choices: ["x", "y"], isRequired: true }] });
    await button(page, "Finish").click();
    const messages = page.getByText("Please fill in this field.");
    await expect(messages).toHaveCount(2);
    await field(page, "a").fill("x");
    await page.keyboard.press("Tab");
    await expect(messages).toHaveCount(1);
    await choose(page, "size", "y");
    await expect(messages).toHaveCount(0);
});

// PSU also runs where there is no internet: the form brings everything it needs
test("a form without addresses of its own asks no server for anything: every type of field, filled in and reviewed", async ({ page }) => {
    const { elements } = JSON.parse(readFileSync(new URL("../../modules/PowerShellUniversal.Component.Survey/definition-keys.json", import.meta.url), "utf8"));
    // New-UDSurvey refuses the rich text field
    const types = elements.filter((type) => type !== "richtext");
    const parts = {
        html: { html: "<b>Text</b>" }, expression: { expression: "1 + 1" }, multipletext: { items: [{ name: "one" }] }, paneldynamic: { panelCount: 1, templateElements: [text("inner")] }, panel: { elements: [text("inside")] },
        matrix: { columns: ["a"], rows: ["r"] }, matrixdropdown: { columns: [{ name: "c" }], rows: ["r"], choices: [1] }, matrixdynamic: { columns: [{ name: "c" }], choices: [1] }, image: {}, imagemap: { areas: [] }
    };
    const definition = { showTimer: true, timeLimit: 600, showTOC: true, elements: [
        ...types.map((type) => ({ type, name: type, title: type, choices: parts[type] ? undefined : ["x", "y"], ...parts[type] })),
        ...["date", "datetime-local", "color", "range", "time", "tel"].map((inputType) => text(`t-${inputType}`, { inputType }))
    ].map((element) => JSON.parse(JSON.stringify(element))) };
    const { asked, calls } = await openForm(page, definition, { props: { review: true }, scripts: { onFinish: () => null } });
    for (const type of types) await expect(page.locator(`[data-name=${type}], [id$=_${type}]`).or(page.getByText(type, { exact: true })).first(), type).toBeAttached();
    const pad = page.locator("[data-name=signaturepad] canvas");
    await pad.scrollIntoViewIfNeeded();
    const box = await pad.boundingBox();
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(box.x + 90, box.y + 60, { steps: 5 });
    await page.mouse.up();
    await choose(page, "dropdown", "y");
    await button(page, "Review").click();
    await expect(page.getByRole("button", { name: /^Edit/ }).first()).toBeVisible();
    await button(page, "Finish").click();
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0].data.Context).toMatchObject({ dropdown: "y", signaturepad: expect.stringMatching(/^data:image\//) });
    expect(asked).toEqual([]);
});

test("PSU mounts the form anew: answers and step stay, a running -OnFinish shows its result", async ({ page }) => {
    let go;
    const { calls } = await openForm(page, twoSteps, { context: { a: "x" }, scripts: { onFinish: () => new Promise((done) => (go = done)) } });
    await button(page, "Next").click();
    // the step takes the focus first, or it would end the typing
    await expect(page.locator("#form")).toBeFocused();
    await field(page, "b").fill("kept");
    await page.evaluate(() => window.mount());
    await expect(field(page, "b")).toHaveValue("kept");
    await button(page, "Finish").click();
    await expect(page.locator("#form")).toHaveAttribute("data-busy", "finish");
    await page.evaluate(() => window.mount());
    await expect(page.locator("#form")).toHaveAttribute("data-busy", "finish");
    await expect(button(page, "Finish")).toBeDisabled();
    await wait(100);
    go(null);
    await expect(field(page, "b")).toHaveCount(0);
    expect(calls).toHaveLength(1);
});

test("PSU mounts the form anew while -OnValidateStep runs: asked once, and the reader's Next goes on", async ({ page }) => {
    let go;
    const { calls } = await openForm(page, twoSteps, { context: { a: "x" }, scripts: { onValidateStep: () => new Promise((done) => (go = done)) } });
    await button(page, "Next").click();
    await expect.poll(() => calls.length).toBe(1);
    await page.evaluate(() => window.mount());
    await expect(page.locator("#form")).toHaveAttribute("data-busy", "next");
    await wait(100);
    go(null);
    await expect(field(page, "b")).toBeVisible();
    expect(calls.map((call) => call.data.Context)).toEqual([{ a: "x" }]);
});

test("the review: every step with Edit beside its title, empty answers short", async ({ page }) => {
    // a group with a required and an empty field does not count as answered itself: its answers still show
    const disks = { type: "paneldynamic", name: "disks", title: "disks", templateElements: [text("size", { isRequired: true }), text("tier")] };
    const pages = [{ name: "one", title: "One", elements: [text("a"), { type: "comment", name: "long", title: "long" }] }, twoSteps.pages[1], { name: "three", title: "Three", elements: [disks] }];
    await openForm(page, { pages }, { props: { review: true }, context: { a: "x", disks: [{ size: "5" }] } });
    await expect(page.getByRole("button", { name: /^Edit/ })).toHaveCount(0);
    await button(page, "Next").click();
    await button(page, "Next").click();
    await button(page, "Review").click();
    await expect(page.getByRole("button", { name: /^Edit/ })).toHaveCount(3);
    await expect(page.locator("#form textarea")).toBeHidden();
    await expect(field(page, "size")).toBeVisible();
    await expect(field(page, "size")).toHaveValue("5");
    await expect(field(page, "tier")).toBeHidden();
    const accent = await page.locator("#form .sd-navigation__complete-btn").evaluate((node) => getComputedStyle(node).backgroundColor);
    for (const name of ["One", "Two", "Three"]) {
        const [title, edit] = await Promise.all([page.getByText(name, { exact: true }).boundingBox(), button(page, `Edit: ${name}`).boundingBox()]);
        expect(Math.abs(title.y + title.height / 2 - edit.y - edit.height / 2)).toBeLessThan(6);
        expect(edit.x - title.x - title.width).toBeLessThan(24);
        await expect(button(page, `Edit: ${name}`).locator(".sd-action__title")).toHaveCSS("color", accent);
    }
    await button(page, "Edit: One").click();
    await expect(field(page, "a")).toBeEditable();
});

test("a button group is a radio group with the field's label", async ({ page }) => {
    await openForm(page, { elements: [{ type: "buttongroup", name: "env", title: "Environment", choices: ["test", "prod"] }] });
    await expect(page.getByRole("radiogroup", { name: "Environment" }).getByRole("radio")).toHaveCount(2);
    await expect(page.getByRole("textbox")).toHaveCount(0);
});

test("the focus ring of the first and last step in the progress bar is not cut off", async ({ page }) => {
    await openForm(page, twoSteps);
    const steps = page.locator("#form .sd-progress-buttons__button");
    for (const step of [steps.first(), steps.last()]) {
        const room = await step.evaluate((node) => {
            const [box, clip] = [node, node.closest(".sd-progress-buttons__list-container")].map((n) => n.getBoundingClientRect());
            return Math.min(box.left - clip.left, clip.right - box.right);
        });
        expect(room).toBeGreaterThanOrEqual(4);
    }
});

test("an app's font size without a unit counts as pixels, as in the charts", async ({ page }) => {
    await openForm(page, { elements: [text("a")] }, { css: ":root { --psu-chart-font-size: 20; }" });
    await expect(field(page, "a")).toHaveCSS("font-size", "20px");
});

const dates = ["date", "time", "datetime-local", "month", "week"];

test("on a touch screen every field and button is 44 px high, and a tap above a choice takes it", async ({ browser, browserName }) => {
    test.skip(browserName === "firefox", "Playwright has no touch screen for Firefox");
    const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    const choices = ["red", "blue"];
    await openForm(page, { elements: [
        text("t"), ...dates.map((inputType) => text(inputType, { inputType })), { type: "dropdown", name: "d", choices }, { type: "buttongroup", name: "bg", choices }, { type: "checkbox", name: "cb", choices },
        { type: "paneldynamic", name: "pd", panelCount: 1, templateElements: [text("x")] }, { type: "file", name: "f" }, { type: "boolean", name: "one", renderAs: "checkbox" }, { type: "ranking", name: "rank", choices, rankDropdownEnabled: true }
    ] });
    const controls = page.locator("#form").locator(".sd-formbox, .sv-button-group, .sd-paneldynamic__btn, .sd-file__choose-btn, .sv-ranking-item__rank-dropdown-control, .sd-navigation__complete-btn");
    await expect(controls.first()).toBeVisible();
    const heights = await controls.evaluateAll((all) => all.filter((e) => e.offsetWidth > 0).map((e) => [e.className.split(" ").slice(0, 2).join(" "), Math.round(e.getBoundingClientRect().height)]));
    expect(heights.length).toBeGreaterThan(7);
    expect(heights.filter(([, height]) => height !== 44)).toEqual([]);
    const left = (name) => page.locator(`#form [data-name=${name}] .sd-item__decorator`).first().evaluate((e) => Math.round(e.getBoundingClientRect().x));
    expect(await left("one")).toBe(await left("cb"));
    const tops = await page.locator("#form [data-name=cb] .sd-selectbase__label").evaluateAll((all) => all.map((e) => e.getBoundingClientRect().y));
    expect(tops[1] - tops[0]).toBeGreaterThanOrEqual(44);
    const choice = page.locator("#form [data-name=cb] label", { hasText: "blue" });
    await choice.scrollIntoViewIfNeeded();
    const box = await choice.boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y - 4);
    await expect(page.getByRole("checkbox", { name: "blue" })).toBeChecked();
    await context.close();
});

test("with a mouse a drop-down is as high as a text field, at every size of text", async ({ page }) => {
    await openForm(page, { elements: [text("t"), { type: "dropdown", name: "d", choices: ["red"], defaultValue: "red" }] });
    for (const size of [14, 16]) {
        await page.addStyleTag({ content: `body { font-size: ${size}px; }` });
        for (const name of ["t", "d"]) await expect(page.locator(`#form [data-name=${name}] .sd-formbox`)).toHaveCSS("height", "36px");
    }
});

for (const [name, css, colour] of [["the edge of a field", "", "rgb(128, 128, 128)"], ["the app's colour for borders", ":root { --psu-survey-border: #ff0000; }", "rgb(255, 0, 0)"]]) {
    test(`everything a reader fills in or switches has ${name}`, async ({ page }) => {
        const choices = ["red", "blue"];
        const edges = { t: ".sd-formbox", d: ".sd-formbox", cb: ".sd-item__decorator", rg: ".sd-item__decorator", bool: ".sd-boolean__switch, .sd-boolean", bg: ".sv-button-group", rate: ".sd-rating__item", smile: ".sd-rating__item-smiley", stars: ".sd-rating__item-star svg", s: ".sd-slider__thumb", sign: ".sjs_sp_container", f: ".sd-file__decorator" };
        const definition = { elements: [
            text("t"), { type: "dropdown", name: "d", choices }, { type: "checkbox", name: "cb", choices }, { type: "radiogroup", name: "rg", choices }, { type: "boolean", name: "bool" }, { type: "buttongroup", name: "bg", choices },
            { type: "rating", name: "rate" }, { type: "rating", name: "smile", rateType: "smileys" }, { type: "rating", name: "stars", rateType: "stars" }, { type: "slider", name: "s" }, { type: "signaturepad", name: "sign" }, { type: "file", name: "f" }
        ] };
        await openForm(page, definition, { css });
        for (const [question, part] of Object.entries(edges)) {
            const shown = page.locator(`#form [data-name=${question}]`).locator(part).first();
            const styles = await shown.evaluate((element) => { const { boxShadow, borderTopColor, borderTopWidth, stroke } = getComputedStyle(element); return `${boxShadow} ${stroke} ${borderTopWidth === "0px" ? "" : borderTopColor}`; });
            expect.soft(styles, question).toContain(colour);
        }
    });
}

test("messages stay when PSU mounts the form anew: at a field, above the step, and a field left empty", async ({ page }) => {
    const refused = [{ type: "ud-survey-error", field: "b", message: "Taken" }, { type: "ud-survey-error", field: "", message: "The server is full." }];
    await openForm(page, { elements: [text("a", { isRequired: true }), text("b")] }, { scripts: { onFinish: () => refused } });
    await button(page, "Finish").click();
    await expect(page.getByText("Please fill in this field.")).toBeVisible();
    await page.evaluate(() => window.mount());
    await expect(page.getByText("Please fill in this field.")).toBeVisible();
    await field(page, "a").fill("x");
    await button(page, "Finish").click();
    for (const round of [1, 2]) {
        await expect(page.getByText("Taken"), `round ${round}`).toBeVisible();
        await expect(page.getByText("The server is full."), `round ${round}`).toBeVisible();
        await page.evaluate(() => window.mount());
    }
    await field(page, "b").fill("y");
    await field(page, "a").focus();
    await expect(page.getByText("Taken")).toHaveCount(0);
    await page.evaluate(() => window.mount());
    await expect(field(page, "b")).toHaveValue("y");
    await expect(page.getByText("Taken")).toHaveCount(0);
});

test("a currency mask shows its prefix and suffix, and the script gets the number", async ({ page }) => {
    const { calls } = await openForm(page, { elements: [text("budget", { maskType: "currency", maskSettings: { prefix: "EUR ", suffix: " net" } })] }, { scripts: { onFinish: () => [] } });
    await field(page, "budget").pressSequentially("1234");
    await expect(field(page, "budget")).toHaveValue("EUR 1,234 net");
    await button(page, "Finish").click();
    await expect.poll(() => calls.at(-1)?.data.Context).toEqual({ budget: 1234 });
});

test("a ranking is sorted by dragging, with the arrow keys and from the list of each entry", async ({ page }) => {
    const choices = ["red", "green", "blue"];
    const { calls } = await openForm(page, { elements: [{ type: "ranking", name: "plain", choices, defaultValue: choices }, { type: "ranking", name: "listed", choices, defaultValue: choices, rankDropdownEnabled: true }] }, { scripts: { onFinish: () => [{ type: "ud-survey-error", field: "", message: "Again" }] } });
    const entries = (name) => page.locator(`#form [data-name=${name}] .sv-ranking-item`);
    const entry = (name, label) => entries(name).filter({ hasText: label });
    const sent = async (name) => {
        const count = calls.length;
        await button(page, "Finish").click();
        await expect.poll(() => calls.length).toBe(count + 1);
        // the form moves the focus there last
        await expect(page.getByRole("alert")).toBeFocused();
        return calls.at(-1).data.Context[name];
    };
    await expect(page.getByRole("button", { name: "Rank for" })).toHaveCount(3);

    await page.getByRole("button", { name: "Rank for blue" }).click();
    await page.locator(".sv-popup, .sd-list, .sv-list").getByText("1", { exact: true }).click();
    await expect(entries("listed").first()).toContainText("blue");
    expect(await sent("listed")).toEqual(["blue", "red", "green"]);

    await entry("plain", "red").focus();
    await page.keyboard.press("ArrowDown");
    await expect(entries("plain").first()).toContainText("green");
    expect(await sent("plain")).toEqual(["green", "red", "blue"]);

    const from = await entry("plain", "blue").boundingBox();
    const to = await entry("plain", "green").boundingBox();
    await page.mouse.move(from.x + 60, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + 60, from.y, { steps: 5 });
    await page.mouse.move(to.x + 60, to.y + 4, { steps: 15 });
    await page.mouse.up();
    await expect(entries("plain").first()).toContainText("blue");
    expect(await sent("plain")).toEqual(["blue", "green", "red"]);
});
