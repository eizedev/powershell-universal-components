// The Perspective grid on the documentation site, in a real browser: what a reader sees and does. Build the site first
// (see site.spec.mjs).
import { test, expect } from "@playwright/test";
import { openPage } from "./site-page.mjs";

test("Perspective: the grid holds the rows and follows the switch", async ({ page }) => {
    await openPage(page, "/perspective/");
    const viewer = page.locator('[data-example="datagrid-that-readers-rearrange"] perspective-viewer');
    // the element is defined once the lazy Perspective chunk has loaded, the table a moment later
    const rows = () => viewer.evaluate(async (v) => {
        try {
            return await (await v.getTable()).size();
        } catch {
            return -1; // not defined yet, or no table loaded yet
        }
    });
    await expect.poll(rows, { timeout: 30000 }).toBe(800);
    const theme = () => viewer.evaluate(async (v) => (await v.save()).theme);
    const before = await theme();
    await page.locator("[data-md-component=palette] label:visible").first().click();
    await expect.poll(theme).not.toBe(before);
});

// PSU sets no color-scheme on the page, unlike the site; without one, Perspective asks the operating system
test("Perspective: status bar and settings follow the app, not the operating system", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await openPage(page, "/perspective/view/");
    await page.addStyleTag({ content: "html, body, [data-md-color-scheme] { color-scheme: normal !important; }" });
    const viewer = page.locator('[data-example="which-month-is-sunny-in-which-city"] perspective-viewer');
    await expect(viewer.locator("#status_bar")).toHaveCSS("background-color", "rgb(255, 255, 255)", { timeout: 30000 });
    await page.locator("[data-md-component=palette] label:visible").first().click();
    await expect(viewer.locator("#status_bar")).toHaveCSS("background-color", "rgb(36, 37, 38)");
    await expect(viewer.locator("#settings_panel")).toHaveCSS("background-color", "rgb(36, 37, 38)");

    // the chart picker shades the entry under the pointer, and never turns it white
    await viewer.locator("#plugin_selector_container").click();
    const entry = viewer.locator("#plugin_selector_container .plugin-select-item").nth(3);
    await entry.hover();
    await expect(entry).toHaveCSS("background-color", /0\.15\)$/);

    // a second view follows the switch too
    await page.keyboard.press("Escape");
    await viewer.evaluate(async (v) => {
        const { table, theme } = await v.save();
        await v.addPanel({ table, theme });
    });
    await expect(viewer.locator("perspective-viewer-tab")).toHaveCount(2);
    await page.locator("[data-md-component=palette] label:visible").first().click();
    const themes = () => viewer.evaluate(async (v) => Promise.all(v.getPanelNames().map(async (panel) => (await v.save({ panel })).theme)));
    await expect.poll(themes).toEqual(["Pro Light", "Pro Light"]);
});

test("Perspective: the only view cannot be closed", async ({ page }) => {
    await openPage(page, "/perspective/view/");
    const viewer = page.locator('[data-example="which-month-is-sunny-in-which-city"] perspective-viewer');
    const tabs = viewer.locator("perspective-viewer-tab");
    const plugin = () => viewer.evaluate(async (v) => {
        try {
            return (await v.save()).plugin;
        } catch {
            return ""; // not defined yet, or no view
        }
    });
    // a view that is still drawing closes the menu, so opening it is tried again
    const menu = (entry) => expect(async () => {
        await tabs.first().click({ button: "right", position: { x: 60, y: 10 } });
        await page.getByText(entry, { exact: true }).first().click({ timeout: 1000 });
    }).toPass({ timeout: 20000 });
    await expect.poll(plugin, { timeout: 30000 }).toBe("Heatmap");
    await expect(tabs.locator(".psp-tab-close")).toBeHidden();

    // the menu's Close starts the view again
    await viewer.evaluate((v) => v.restore({ plugin: "Treemap" }));
    await expect.poll(plugin).toBe("Treemap");
    await menu("Close");
    await expect.poll(plugin).toBe("Heatmap");
    await expect(tabs).toHaveCount(1);

    // a second view can be closed
    await menu("Duplicate");
    await expect(tabs).toHaveCount(2);
    await tabs.last().locator(".psp-tab-close").click();
    await expect(tabs).toHaveCount(1);
    await expect(tabs.locator(".psp-tab-close")).toBeHidden();
});
