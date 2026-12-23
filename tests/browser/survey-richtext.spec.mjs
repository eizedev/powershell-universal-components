// The rich text field of a definition: its value is HTML, from the definition, a database or the reader.
import { expect, test } from "@playwright/test";
import { isBuilt, openForm } from "./survey-page.mjs";

test.skip(!isBuilt && !process.env.CI, "build the Survey module first");

const rich = (name, more = {}) => ({ type: "richtext", name, title: name, ...more });
// not by its role: with that, Playwright 1.65 makes its Firefox crash on an editable element
const editor = (page, name) => page.locator(`[data-name=${name}] [contenteditable]`);
const OWN = '<a href="https://psu.example.com/own" target="_blank" rel="noopener noreferrer">own</a>';
const HOSTILE = [
    '<b>bold</b><img src="https://other.example/i.png" onerror="window.ran = 1"><script>window.ran = 1</script><iframe src="https://other.example/"></iframe>',
    '<a href="javascript:window.ran = 1">run</a> <a href="https://other.example/x">other</a> <a href="https://psu.example.com/own" onclick="window.ran = 1">own</a>',
    "&lt;<!-- -->img src=x onerror=window.ran=1&gt; <p style=\"background: url(https://other.example/i.png)\">styled</p>"
].join(" ");

/** What is in the page of a value, and that nothing in it ran or loaded. */
async function expectSafe(page, asked, box) {
    await expect(box.locator("strong")).toHaveText("bold");
    await expect(box.locator("img, script, iframe, [style*=url], [onclick], [onerror]")).toHaveCount(0);
    expect(await box.locator("a").evaluateAll((links) => links.map((link) => link.href))).toEqual(["https://psu.example.com/own"]);
    expect(await page.evaluate(() => window.ran)).toBeUndefined();
    expect(asked).toEqual([]);
}

test("rich text: a value from anywhere keeps its formatting, runs and loads nothing", async ({ page }) => {
    const definition = { pages: [{ name: "one", elements: [
        rich("first", { defaultValue: HOSTILE }), rich("second"), rich("third"),
        { type: "paneldynamic", name: "group", panelCount: 1, templateElements: [rich("inner", { defaultValue: HOSTILE })] },
        { type: "matrixdynamic", name: "rows", rowCount: 1, columns: [{ name: "cell", cellType: "richtext", defaultValue: HOSTILE }] }
    ] }] };
    const { asked, calls } = await openForm(page, definition, { props: { review: true }, context: { second: HOSTILE }, scripts: { onFinish: () => null } });
    await page.evaluate((context) => window.UniversalDashboard.publish("form", { type: "setState", state: { command: JSON.stringify({ context }) } }), { third: HOSTILE });
    for (const name of ["first", "second", "third", "inner"]) await expectSafe(page, asked, editor(page, name));
    await expectSafe(page, asked, editor(page, "rows"));
    await page.evaluate(() => window.mount());
    await expectSafe(page, asked, editor(page, "second"));
    await page.getByRole("button", { name: "Review", exact: true }).click();
    await expect(page.getByRole("button", { name: /^Edit/ })).toHaveCount(1);
    await expect(page.locator("#form [contenteditable]")).toHaveCount(0);
    for (const name of ["first", "second", "third", "inner"]) await expectSafe(page, asked, page.locator(`#form [data-name=${name}]`));
    await page.getByRole("button", { name: "Finish", exact: true }).click();
    await expect.poll(() => calls.length).toBe(1);
    const { Context } = calls[0].data;
    // an answer as a script gets it; a cell nobody has changed comes back as it was given
    for (const answer of [Context.first, Context.second, Context.third, Context.group[0].inner]) {
        expect(answer).toContain(OWN);
        expect(answer).not.toMatch(/other\.example|javascript|<img|<script|style=/);
    }
});

test("rich text: what the reader types and pastes stays, also when PSU mounts the form anew", async ({ page }) => {
    const { asked, calls } = await openForm(page, { elements: [rich("note", { isRequired: true })] }, { scripts: { onFinish: () => null } });
    const box = editor(page, "note");
    await box.click();
    await page.keyboard.type("5 < 6 & ");
    await box.evaluate((node, html) => {
        // Firefox gives a made ClipboardEvent no data
        const clipboardData = { getData: (type) => (type === "text/html" ? html : "") };
        node.dispatchEvent(Object.assign(new Event("paste", { bubbles: true, cancelable: true }), { clipboardData }));
    }, HOSTILE);
    await page.keyboard.type(" end");
    await box.evaluate((node) => (node.dataset.old = ""));
    await page.evaluate(() => window.mount());
    await expect(box).not.toHaveAttribute("data-old");
    await expect(box).toContainText("5 < 6 & ");
    await expect(box).toContainText("end");
    await expectSafe(page, asked, box);
    await page.getByRole("button", { name: "Finish", exact: true }).click();
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0].data.Context.note).toContain("<strong>bold</strong>");
    expect(calls[0].data.Context.note).not.toMatch(/other\.example|javascript|<img/);
});
