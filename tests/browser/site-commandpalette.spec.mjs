// The command palette on the documentation site, in a real browser: what a reader sees and does. Build the site
// first (see site.spec.mjs). The searches on a server are checked in psu-commandpalette-demo.spec.mjs.
import { test, expect } from "@playwright/test";
import { collectErrors, openPage } from "./site-page.mjs";

/** Opens the palette of an example with its button. */
async function openExample(page, path, id) {
    await openPage(page, path);
    const button = page.locator(`[data-example="${id}"]`).getByRole("button", { name: /^Search/ });
    await button.click();
    const dialog = page.getByRole("dialog", { name: "Command palette" });
    const field = dialog.getByRole("combobox");
    await expect(field).toBeFocused();
    return { button, dialog, field, entry: (name) => dialog.getByRole("option").filter({ hasText: name }).first() };
}

const PAGES = "how-does-someone-find-a-page-without-the-menu";
const ACTIONS = "how-does-an-action-ask-before-it-runs";
const SEARCH = "how-does-one-search-find-servers-people-and-tickets";

test("Command palette: a page is found by another word, a typing mistake and its description", async ({ page }) => {
    const errors = collectErrors(page);
    const { dialog, field, entry } = await openExample(page, "/commandpalette/", PAGES);
    for (const [text, name] of [["machines", "Servers"], ["setings", "Settings"], ["month", "Reports"]]) {
        await field.fill(text);
        await expect(entry(name)).toHaveAttribute("aria-selected", "true");
    }
    await field.fill("qqqq");
    await expect(dialog).toContainText("Nothing found");
    expect(errors).toEqual([]);
});

test("Command palette: no letter is lost when a reader types faster than the page draws", async ({ page }) => {
    const { field, entry } = await openExample(page, "/commandpalette/", PAGES);
    await page.keyboard.type("machines");
    await expect(field).toHaveValue("machines");
    await expect(entry("Servers")).toBeVisible();
    await page.keyboard.press("Escape");
    await page.locator(`[data-example="${PAGES}"]`).getByRole("button", { name: /^Search/ }).click();
    await expect(field).toHaveValue("");
});

test("Command palette: Escape closes it, and the focus is back on the button", async ({ page }) => {
    const { button, dialog } = await openExample(page, "/commandpalette/", PAGES);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(button).toBeFocused();
});

test("Command palette: an action asks first, Cancel is selected, and arrows lead into a group and back", async ({ page }) => {
    const { dialog, field, entry } = await openExample(page, "/commandpalette/entries/", ACTIONS);
    await field.fill("reboot");
    await expect(entry("Restart the web shop")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    await expect(dialog.getByRole("alert")).toContainText("Restart it now?");
    await expect(entry("Cancel")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    await expect(field).toHaveValue("reboot");
    await field.fill("design");
    await expect(entry("Design")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight");
    await expect(entry("Light")).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(field).toHaveValue("design");
});

/** Gives the example two entries that start alike; one has an entry of its own that fits the same text. */
async function withAlikeEntries(page) {
    await page.route("**/examples.json*", async (route) => {
        const response = await route.fetch();
        const examples = await response.json();
        examples[ACTIONS].props.items = [{ text: "Google", items: [{ text: "Maps" }, { text: "Google Mail" }] }, { text: "Go live", confirmText: "Go live now?", onClick: "__event__" }];
        await route.fulfill({ response, json: examples });
    });
    return openExample(page, "/commandpalette/entries/", ACTIONS);
}

test("Command palette: inside an entry the first row is selected, whatever was typed before", async ({ page }) => {
    const { dialog, field, entry } = await withAlikeEntries(page);
    await field.fill("google");
    await expect(entry("Google")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight");
    await expect(dialog.getByRole("option")).toHaveText(["Maps", "Google Mail"]);
    await expect(entry("Maps")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Backspace");
    await field.fill("go live");
    await expect(dialog.getByRole("option")).toHaveText(["Go live"]);
    await page.keyboard.press("Enter");
    await expect(dialog.getByRole("option")).toHaveCount(2);
    await expect(entry("Cancel")).toHaveAttribute("aria-selected", "true");
});

test("Command palette: the same text typed again starts at the first hit", async ({ page }) => {
    const { dialog, field } = await withAlikeEntries(page);
    const rows = dialog.getByRole("option");
    await field.fill("go");
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowDown");
    await expect(rows.nth(1)).toHaveAttribute("aria-selected", "true");
    await field.fill("");
    await expect(rows).not.toHaveCount(3);
    // the palette takes up the empty text a moment after the list
    await page.waitForTimeout(400);
    await field.fill("go");
    await expect(rows).toHaveCount(3);
    await expect(rows.first()).toHaveAttribute("aria-selected", "true");
});

test("Command palette: the help opens from a group and from a question, and leads back into it", async ({ page }) => {
    const { dialog, field, entry } = await openExample(page, "/commandpalette/entries/", ACTIONS);
    const help = dialog.getByRole("button", { name: "Help", exact: true });
    await field.fill("design");
    await expect(entry("Design")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight");
    await expect(entry("Light")).toBeVisible();
    await help.click();
    await expect(dialog).toContainText("Keys in the palette");
    await expect(entry("Light")).toHaveCount(0);
    await page.keyboard.press("Backspace");
    await expect(entry("Light")).toBeVisible();
    await page.keyboard.press("?");
    await expect(dialog).toContainText("Keys in the palette");
    await page.keyboard.press("Backspace");
    await expect(entry("Light")).toBeVisible();
    await page.keyboard.press("Backspace");
    await expect(field).toHaveValue("design");

    await field.fill("reboot");
    await expect(entry("Restart the web shop")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("Enter");
    await expect(dialog.getByRole("alert")).toBeVisible();
    await help.click();
    await expect(dialog.getByRole("alert")).toHaveCount(0);
    await page.keyboard.press("Backspace");
    await expect(dialog.getByRole("alert")).toContainText("Restart it now?");
    await expect(entry("Cancel")).toHaveAttribute("aria-selected", "true");
});

test("Command palette: the help opens from a hit too, and the hit is still there afterwards", async ({ page }) => {
    await page.route("**/examples.json*", async (route) => {
        const response = await route.fetch();
        const examples = await response.json();
        for (const { items } of Object.values(examples[SEARCH].answers)) for (const hit of items) hit.items = [{ text: "Restart it" }];
        await route.fulfill({ response, json: examples });
    });
    const { dialog, field, entry } = await openExample(page, "/commandpalette/search/", SEARCH);
    await field.fill("srv:web01");
    await expect(entry("srv-web01")).toHaveAttribute("aria-selected", "true");
    await page.keyboard.press("ArrowRight");
    await expect(entry("Restart it")).toBeVisible();
    await dialog.getByRole("button", { name: "Help", exact: true }).click();
    await expect(dialog).toContainText("Keys in the palette");
    await page.keyboard.press("Backspace");
    await expect(entry("Restart it")).toBeVisible();
    await page.keyboard.press("Backspace");
    await expect(field).toHaveValue("srv:web01");
    await expect(entry("srv-web01")).toBeVisible();
});

test("Command palette: a click right after the question appeared does not answer it", async ({ page }) => {
    const { dialog, field, entry } = await openExample(page, "/commandpalette/entries/", ACTIONS);
    await field.fill("reboot");
    await expect(entry("Restart the web shop")).toBeVisible();
    await page.waitForTimeout(500); // the rows are new, and a click right after that does not count either
    // the answer is clicked as soon as it stands there, sooner than a person could read it
    await dialog.evaluate((element) => {
        new MutationObserver((_, observer) => {
            const yes = [...element.querySelectorAll("[role=option]")].find((row) => row.textContent.includes("Yes, go on"));
            if (!yes) return;
            observer.disconnect();
            yes.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
        }).observe(element, { childList: true, subtree: true });
    });
    await entry("Restart the web shop").click();
    await expect(dialog.getByRole("alert")).toBeVisible();
    await page.waitForTimeout(600);
    await expect(dialog.getByRole("alert")).toBeVisible();
    await entry("Yes, go on").click();
    await expect(dialog).toBeHidden();
});

test("Command palette: sources do not wait for the slow one, and a prefix asks one of them", async ({ page }) => {
    const { dialog, field, entry } = await openExample(page, "/commandpalette/search/", SEARCH);
    const group = (name) => dialog.getByRole("group", { name, exact: true });
    await field.fill("web");
    await expect(entry("srv-web01")).toBeVisible();
    await expect(dialog).toContainText("Still searching: Tickets");
    await expect(dialog.getByRole("complementary")).toContainText("192.0.2.11");
    await expect(entry("Web shop is slow")).toBeVisible();
    await field.fill("srv:paris");
    await expect(group("People")).toHaveCount(0);
});

test("Command palette: on a phone it fills the width, and a finger has room", async ({ browser, browserName }) => {
    test.skip(browserName === "firefox", "Playwright's Firefox has no phone");
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await context.newPage();
    const { button, dialog, field, entry } = await openExample(page, "/commandpalette/", PAGES);
    await field.fill("servers");
    // the window grows to its size while it opens
    await expect.poll(async () => (await entry("Servers").boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(44);
    const box = await dialog.boundingBox();
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    expect(box.width).toBeGreaterThan(340);
    // the hints on keys are gone, and the help still names them
    await field.fill("");
    await dialog.getByRole("button", { name: "Help", exact: true }).click();
    await expect(entry("Up and down the list").locator("kbd").first()).toBeVisible();
    await context.close();
});
