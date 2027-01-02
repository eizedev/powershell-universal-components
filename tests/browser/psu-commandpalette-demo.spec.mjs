// Optional: the command palette demo module's showcase (PowerShellUniversal.Component.CommandPalette.Demo,
// New-UDCommandPaletteShowcase) on a PSU instance. Runs only when PSU_COMMANDPALETTE_DEMO_URL points at the app
// (e.g. PSU_COMMANDPALETTE_DEMO_URL=https://psu.example.com/palette npx playwright test psu-commandpalette-demo);
// skipped in CI.
import { test, expect } from "@playwright/test";
import { collectPageErrors } from "./page-errors.mjs";

const base = (process.env.PSU_COMMANDPALETTE_DEMO_URL || "").replace(/\/$/, "");
const dialog = (page) => page.getByRole("dialog", { name: "Command palette" });
const field = (page) => dialog(page).getByRole("combobox");
const entry = (page, name) => dialog(page).getByRole("option").filter({ hasText: name }).first();
const group = (page, name) => dialog(page).getByRole("group", { name, exact: true });

async function visit(page, path = "overview") {
    await page.goto(`${base}/${path}`);
    await expect(page.locator(".udcommandpalette-open")).toBeVisible({ timeout: 40000 });
}
async function search(page, text) {
    await page.keyboard.press("ControlOrMeta+k");
    await expect(field(page)).toBeFocused();
    await field(page).fill(text);
}

test.describe("command palette showcase on PSU", () => {
    test.skip(!base, "PSU_COMMANDPALETTE_DEMO_URL is not set");
    test.setTimeout(90000);

    test("a page opens by another word for it, without loading the app again, and is used last afterwards", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await visit(page);
        await page.evaluate(() => { window.sameApp = true; });
        await search(page, "machines");
        await expect(entry(page, "Servers")).toHaveAttribute("aria-selected", "true");
        await page.keyboard.press("Enter");
        await expect(page).toHaveURL(/\/servers$/);
        await expect(dialog(page)).toHaveCount(0);
        expect(await page.evaluate(() => window.sameApp)).toBe(true);
        expect(errors).toEqual([]);
        // a reload cuts PSU's own connection, which Firefox reports
        await visit(page, "people");
        await search(page, "");
        await expect(group(page, "Used last").getByRole("option").first()).toContainText("Servers");
    });

    test("each source shows its hits when it is ready, and the slow one says that it still searches", async ({ page }) => {
        await visit(page);
        await search(page, "web");
        await expect(group(page, "Servers").getByRole("option")).toHaveCount(2, { timeout: 15000 });
        await expect(group(page, "Tickets").getByRole("option")).toHaveCount(2);
        await expect(dialog(page)).toContainText("Still searching: Archive");
        const selected = await dialog(page).locator("[aria-selected=true]").innerText();
        await expect(group(page, "Archive").getByRole("option")).toHaveText(/Report about web/, { timeout: 15000 });
        expect(await dialog(page).locator("[aria-selected=true]").innerText()).toBe(selected);
    });

    test("a prefix asks one source, an address is found, and a page shows all hits", async ({ page }) => {
        await visit(page);
        await search(page, "srv:app");
        await expect(group(page, "Servers").getByRole("option")).toHaveCount(6, { timeout: 15000 });
        await expect(group(page, "People")).toHaveCount(0);
        await entry(page, "Show all 40").click();
        await expect(page.getByText("40 servers for: app")).toBeVisible({ timeout: 20000 });
        await search(page, "00:00:5E:00:53:12");
        await expect(entry(page, "srv-web02")).toBeVisible({ timeout: 15000 });
        await expect(dialog(page).getByRole("complementary")).toContainText("192.0.2.12");
    });

    test("a source that fails says so and can be asked again", async ({ page }) => {
        await visit(page);
        await search(page, "old:meyer");
        await expect(group(page, "Old phone book")).toContainText("Old phone book does not answer", { timeout: 15000 });
        await expect(dialog(page)).not.toContainText("Nothing found");
        await entry(page, "Try again").click();
        await expect(group(page, "Old phone book")).toContainText("does not answer", { timeout: 15000 });
    });

    test("a hit's restart asks first, and cancel comes first", async ({ page }) => {
        await visit(page);
        await search(page, "srv:web02");
        await expect(entry(page, "srv-web02")).toBeVisible({ timeout: 15000 });
        await page.keyboard.press("ArrowRight");
        await expect(entry(page, "Restart")).toBeVisible();
        await page.waitForTimeout(500); // a click right after the rows changed does not count
        await entry(page, "Restart").click();
        await expect(dialog(page).getByRole("alert")).toContainText("Restart srv-web02 now?");
        await expect(entry(page, "Cancel")).toHaveAttribute("aria-selected", "true");
        await page.keyboard.press("ArrowDown");
        await page.keyboard.press("Enter");
        await expect(page.getByText("srv-web02 restarts (only in this showcase).")).toBeVisible({ timeout: 20000 });
    });

    test("a double click on an action that asks first only opens the question", async ({ page }) => {
        await visit(page);
        await search(page, "restart all");
        // a click right after the rows moved does not count
        await expect(entry(page, "Restart all web servers")).toBeVisible();
        await page.waitForTimeout(600);
        await entry(page, "Restart all web servers").dblclick();
        await expect(dialog(page).getByRole("alert")).toBeVisible();
        await page.waitForTimeout(600);
        await expect(dialog(page).getByRole("option")).toHaveCount(2);
    });

    test("the help shows the keys and the sources, and a click on an example searches", async ({ page }) => {
        await visit(page);
        await search(page, "");
        await page.keyboard.type("?");
        await expect(field(page)).toHaveValue("");
        await expect(entry(page, "Servers").filter({ hasText: "then" })).toBeVisible();
        await field(page).fill("phone number");
        await expect(entry(page, "People")).toBeVisible();
        // who holds Backspace to clear the text stays in the help
        for (let count = 0; count < 15; count++) await page.keyboard.down("Backspace");
        await page.keyboard.up("Backspace");
        await expect(field(page)).toHaveValue("");
        await expect(dialog(page).getByRole("button", { name: "Back: Help" })).toBeVisible();
        await page.keyboard.press("Backspace");
        await expect(dialog(page).getByRole("button", { name: "Back: Help" })).toHaveCount(0);
        await field(page).fill("cust:");
        await dialog(page).getByRole("button", { name: "C-1003" }).click();
        await expect(field(page)).toHaveValue("cust:C-1003");
        await expect(group(page, "Customers").getByRole("option")).toHaveCount(1, { timeout: 15000 });
    });

    test("the help opens inside a hit, and the hit is still there on the way back", async ({ page }) => {
        await visit(page);
        await search(page, "srv:web02");
        await expect(group(page, "Servers").getByRole("option")).toHaveCount(1, { timeout: 15000 });
        await page.keyboard.press("ArrowRight");
        await expect(entry(page, "Copy the IP address")).toBeVisible();
        await page.keyboard.press("?");
        await expect(dialog(page)).toContainText("Keys in the palette");
        await page.keyboard.press("Backspace");
        await expect(entry(page, "Copy the IP address")).toBeVisible();
        await page.keyboard.press("Backspace");
        await expect(field(page)).toHaveValue("srv:web02");
        await field(page).fill("people");
        await expect(entry(page, "People")).toBeVisible();
    });

    test("sources without a hit stand below the list", async ({ page }) => {
        await visit(page);
        await search(page, "meyer");
        await expect(dialog(page)).toContainText("Nothing found in: Servers, Customers, Tickets", { timeout: 15000 });
        await expect(group(page, "Servers")).toHaveCount(0);
        await expect(group(page, "Not searched yet")).toContainText("Old phone book");
    });

    test("a click on an address in the table finds the three servers that share it", async ({ page }) => {
        await visit(page, "servers");
        await page.locator("#serverTable").getByText("203.0.113.53").first().click({ timeout: 40000 });
        await expect(field(page)).toHaveValue("srv:203.0.113.53", { timeout: 15000 });
        await expect(group(page, "Servers").getByRole("option")).toHaveCount(3, { timeout: 15000 });
    });

    test("arrow left goes back to what was searched", async ({ page }) => {
        await visit(page);
        await search(page, "srv:web02");
        await expect(entry(page, "srv-web02")).toBeVisible({ timeout: 15000 });
        await page.keyboard.press("ArrowRight");
        await expect(entry(page, "Copy the IP address")).toBeVisible();
        await page.keyboard.press("ArrowLeft");
        await expect(field(page)).toHaveValue("srv:web02");
        await expect(entry(page, "srv-web02")).toBeVisible();
    });

    test("Ctrl and Enter open a hit in a new tab", async ({ page, context }) => {
        await visit(page);
        await search(page, "cust:alpine");
        await expect(entry(page, "Alpine Hotels")).toBeVisible({ timeout: 15000 });
        const [tab] = await Promise.all([context.waitForEvent("page"), page.keyboard.press("ControlOrMeta+Enter")]);
        await expect(tab).toHaveURL(/\/customers\/C-1004$/);
        await expect(page).toHaveURL(/\/overview$/);
        await expect(field(page)).toHaveValue("cust:alpine");
    });

    test("a tour starts from another page", async ({ page }) => {
        await visit(page, "people");
        await search(page, "show me around");
        await expect(entry(page, "Show me around")).toHaveAttribute("aria-selected", "true");
        await page.keyboard.press("Enter");
        await expect(page.locator(".driver-popover")).toContainText("The IT portal", { timeout: 20000 });
        await expect(page).toHaveURL(/\/overview$/);
    });

    test("the design changes, and the palette goes on working", async ({ page }) => {
        await visit(page);
        await search(page, "dark");
        await expect(entry(page, "Dark")).toHaveAttribute("aria-selected", "true");
        await page.keyboard.press("Enter");
        await expect(page.locator("html")).toHaveAttribute("data-theme", "dark", { timeout: 20000 });
        await page.keyboard.press("ControlOrMeta+k");
        await expect(field(page)).toBeFocused();
        await expect(field(page)).toHaveValue("");
    });

    test("the keyboard stays in the window, and Escape gives the focus back", async ({ page }) => {
        await visit(page);
        const button = page.locator(".udcommandpalette-open");
        await button.focus();
        await page.keyboard.press("Enter");
        await expect(field(page)).toBeFocused();
        await page.keyboard.press("Tab");
        await expect(field(page)).toBeFocused();
        await field(page).fill("who:zzzz");
        await expect(dialog(page).getByRole("status")).toHaveText("Nothing found", { timeout: 15000 });
        await page.keyboard.press("Escape");
        await expect(dialog(page)).toHaveCount(0);
        await expect(button).toBeFocused();
    });

    test("a button of the app opens it, and Get-UDElement reads it", async ({ page }) => {
        await visit(page);
        await page.locator("#readPalette").click();
        await expect(page.getByText('"open":false')).toBeVisible({ timeout: 20000 });
        for (const round of [1, 2]) {
            await page.locator("#openPalette").click();
            await expect(field(page), `round ${round}`).toBeFocused({ timeout: 20000 });
            await page.keyboard.press("Escape");
            await expect(dialog(page)).toHaveCount(0);
        }
    });

    test("keys open a page, but not while the reader types", async ({ page }) => {
        await visit(page, "order");
        await page.locator("#name").fill("", { timeout: 40000 });
        await page.locator("#name").pressSequentially("gs");
        await expect(page).toHaveURL(/\/order$/);
        await page.locator("#name").blur();
        await page.keyboard.press("g");
        await page.keyboard.press("s");
        await expect(page).toHaveURL(/\/servers$/);
    });
});
