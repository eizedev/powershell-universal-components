// The form of New-UDSurvey in a real page: what a reader sees and where the focus is, which the unit tests
// (tests/js/survey-form.test.js) cannot show. The page stands in for a PSU app (survey-page.mjs).
import { expect, test } from "@playwright/test";
import { isBuilt, openForm } from "./survey-page.mjs";

// CI builds the bundle first: there a missing one is a failure, not a skip
test.skip(!isBuilt && !process.env.CI, "build the Survey module first");

const text = (name, more = {}) => ({ type: "text", name, title: name, ...more });
const button = (page, name) => page.getByRole("button", { name, exact: true });
const field = (page, name) => page.getByRole("textbox", { name });
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const twoSteps = { pages: [{ name: "one", title: "One", elements: [text("a", { isRequired: true })] }, { name: "two", title: "Two", elements: [text("b")] }] };

test("author's HTML: scripts and foreign addresses are gone, answers stay text", async ({ page }) => {
    const definition = {
        elements: [
            text("who"),
            { type: "html", name: "h", html: '<b>Hi {who}</b> <a href="/ok">own</a> <a href="https://other.example/x">other</a><img src="https://other.example/i.png" onerror="window.ran = 1"><script>window.ran = 1</script><form action="/go"><input name="n"></form>' },
            { type: "paneldynamic", name: "g", panelCount: 1, templateElements: [text("size"), { type: "html", name: "p", html: "<i>Size {panel.size}</i>" }] }
        ]
    };
    const { asked } = await openForm(page, definition, { context: { who: "<img src=x onerror='window.ran = 1'>", g: [{ size: "7" }] } });
    const shown = page.locator("#form [data-name=h]");
    await expect(shown.locator("b")).toHaveText("Hi <img src=x onerror='window.ran = 1'>");
    await expect(page.locator("#form [data-name=p] i")).toHaveText("Size 7");
    await expect(shown.getByRole("link", { name: "own" })).toHaveAttribute("href", "/ok");
    await expect(shown.getByRole("link", { name: "other" })).toHaveCount(0);
    await expect(shown.locator("img[src], img[onerror], form, input, script")).toHaveCount(0);
    expect(await page.evaluate(() => window.ran)).toBeUndefined();
    expect(asked).toEqual([]);
});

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

test("PSU mounts the form anew: answers and step stay, a running -OnFinish shows its result", async ({ page }) => {
    let go;
    const { calls } = await openForm(page, twoSteps, { context: { a: "x" }, scripts: { onFinish: () => new Promise((done) => (go = done)) } });
    await button(page, "Next").click();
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
