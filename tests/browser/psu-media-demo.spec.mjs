// Optional: the media demo module's showcase (PowerShellUniversal.Component.Media.Demo, New-UDMediaShowcase) on a
// PSU instance. Runs only when PSU_MEDIA_DEMO_URL points at the app
// (e.g. PSU_MEDIA_DEMO_URL=https://psu.example.com/media npx playwright test psu-media-demo); skipped in CI.
import { test, expect } from "@playwright/test";
import { collectPageErrors } from "./page-errors.mjs";

const base = (process.env.PSU_MEDIA_DEMO_URL || "").replace(/\/$/, "");

test.describe("media demo showcase on PSU", () => {
    test.skip(!base, "PSU_MEDIA_DEMO_URL is not set");

    test("Key figures: a click reaches PowerShell, and a number inside a card brings none of its own", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/numbers`);
        await page.locator("#available button").click({ timeout: 30000 });
        await expect(page.getByText(/^Availability: 0\.99/)).toBeVisible();
        await expect(page.locator("#cost .MuiPaper-root")).toHaveCount(0);
        await expect(page.locator("#available .MuiPaper-root")).toHaveCount(1);
        expect(errors).toEqual([]);
    });

    test("Carousel: a button in a slide works, and a reader pages on", async ({ page }) => {
        await page.goto(`${base}/carousel`);
        await page.locator("#call-Berlin").click({ timeout: 30000 });
        await expect(page.getByText("Contact: Team Infrastructure")).toBeVisible();
        const flow = page.locator("#coverflow");
        await flow.getByRole("button", { name: "Next slide" }).click();
        await expect(flow.locator(".swiper-slide-active")).toContainText("Oslo");
    });

    test("Video: the end of the film runs a script", async ({ page }) => {
        await page.goto(`${base}/video`);
        const film = page.locator("#tour video");
        await film.waitFor({ timeout: 30000 });
        await film.evaluate((el) => { el.muted = true; el.currentTime = el.duration - 0.5; return el.play(); });
        await expect(page.getByText("Seen to the end.")).toBeVisible();
    });
});
