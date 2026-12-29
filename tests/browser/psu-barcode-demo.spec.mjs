// Optional: the barcode demo module's showcase (PowerShellUniversal.Component.Barcode.Demo, New-UDBarcodeShowcase)
// on a PSU instance. Runs only when PSU_BARCODE_DEMO_URL points at the app
// (e.g. PSU_BARCODE_DEMO_URL=https://psu.example.com/barcode npx playwright test psu-barcode-demo); skipped in CI.
import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { readCodes } from "./barcode-reader.mjs";
import { collectPageErrors } from "./page-errors.mjs";

const base = (process.env.PSU_BARCODE_DEMO_URL || "").replace(/\/$/, "");
const codes = (page) => page.locator(".udbarcode");
const read = async (code) => readCodes(await code.getByRole("img").screenshot());

/** Opens a page of the app and waits for its codes. */
async function open(page, path, count) {
    await page.goto(`${base}/${path}`);
    await expect(codes(page).getByRole("img")).toHaveCount(count, { timeout: 40000 });
}

test.describe("barcode demo showcase on PSU", () => {
    test.skip(!base, "PSU_BARCODE_DEMO_URL is not set");

    test("a click in the table shows the label of that device, and its file reads right", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await open(page, "devices", 2);
        expect(await read(codes(page).first())).toEqual(["https://example.com/devices/srv-web01"]);
        expect(await read(codes(page).last())).toEqual(["SRV-WEB01-7Q4K"]);
        await page.getByRole("row", { name: /prn-hall/ }).getByRole("button", { name: "Label" }).click();
        await expect(page.locator("#deviceName")).toHaveText("prn-hall");
        await expect.poll(() => read(codes(page).last()), { timeout: 15000 }).toEqual(["PRN-HALL-33VB"]);
        expect(await read(codes(page).first())).toEqual(["https://example.com/devices/prn-hall"]);
        const file = page.waitForEvent("download");
        await codes(page).first().getByRole("button", { name: "Save as picture" }).click();
        await page.getByRole("menuitem", { name: "PNG" }).click();
        expect((await file).suggestedFilename()).toBe("prn-hall-page.png");
        expect(await readCodes(readFileSync(await (await file).path()))).toEqual(["https://example.com/devices/prn-hall"]);
        expect(errors).toEqual([]);
    });

    test("the buttons are English in a German browser too", async ({ browser }) => {
        const page = await browser.newPage({ locale: "de-DE" });
        await open(page, "devices", 2);
        await expect(codes(page).getByRole("button", { name: "Save as picture" })).toHaveCount(2);
        await expect(codes(page).getByRole("button", { name: "Full screen", exact: true })).toHaveCount(2);
        await open(page, "warehouse", 4);
        await expect(codes(page).getByRole("button", { name: "Full screen", exact: true })).toHaveCount(4);
        await open(page, "types", 16);
        await expect(codes(page).getByRole("button", { name: "Full screen", exact: true })).toHaveCount(16);
        await open(page, "warehouse", 4);
        await expect(codes(page).getByRole("button", { name: "Save as picture" })).toHaveCount(4);
        await open(page, "try", 1);
        await page.locator("#tryShow").click();
        await expect(codes(page).getByRole("button", { name: "Save as picture" })).toHaveCount(1);
        await expect(codes(page).getByRole("button", { name: "Full screen", exact: true })).toHaveCount(1);
        await page.close();
    });

    test("the code fills the full screen and still reads right", async ({ page }) => {
        await open(page, "devices", 2);
        await codes(page).first().getByRole("button", { name: "Full screen", exact: true }).click();
        await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className ?? "")).toContain("udbarcode");
        expect(await readCodes(await page.screenshot())).toEqual(["https://example.com/devices/srv-web01"]);
    });

    for (const width of [1280, 390]) {
        test(`the codes of the delivery and of all types read right, ${width} pixels wide`, async ({ browser }) => {
            const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 2 });
            await open(page, "warehouse", 4);
            const texts = [];
            for (const code of await codes(page).all()) texts.push(...await read(code));
            expect(texts).toEqual(["00095212340000000013", "19521234543210", "01095212345432131727123110LOT42", "9521234543213"]);
            await open(page, "types", 16);
            for (const code of await codes(page).all()) expect(await read(code), await code.getByRole("img").getAttribute("aria-label")).toHaveLength(1);
            expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), "nothing is wider than the window").toBeLessThanOrEqual(0);
            await page.close();
        });
    }

    test("on a phone, the page moves to the label of the chosen device", async ({ browser }) => {
        const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
        await open(page, "devices", 2);
        await expect(codes(page).last()).not.toBeInViewport();
        await page.getByRole("button", { name: "Label" }).nth(1).click();
        await expect(codes(page).last()).toBeInViewport({ ratio: 1, timeout: 15000 });
        await expect.poll(() => read(codes(page).first())).toEqual(["https://example.com/devices/srv-db02"]);
        await page.close();
    });

    test("a content that does not fit gets a message, one that fits a code", async ({ page }) => {
        await open(page, "try", 1);
        await page.locator("#tryValue").fill("Müller");
        await page.locator("#tryShow").click();
        await expect(page.getByRole("alert")).toContainText("Code 128 takes only ASCII characters", { timeout: 15000 });
        await expect(codes(page)).toHaveCount(0);
        await page.locator("#tryValue").fill("INV-0099");
        await page.locator("#tryShow").click();
        await expect(codes(page).getByRole("img")).toBeVisible({ timeout: 15000 });
        expect(await read(codes(page))).toEqual(["INV-0099"]);
        await page.getByRole("combobox").click();
        await page.getByRole("option", { name: "DataMatrix", exact: true }).click();
        await page.locator("#tryShow").click();
        await expect(codes(page).getByRole("img")).toHaveAttribute("aria-label", /DataMatrix/, { timeout: 15000 });
        expect(await read(codes(page))).toEqual(["INV-0099"]);
    });
});
