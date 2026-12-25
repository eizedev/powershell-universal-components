// Optional: the media demo module's showcase (PowerShellUniversal.Component.Media.Demo, New-UDMediaShowcase) on a
// PSU instance. Runs only when PSU_MEDIA_DEMO_URL points at the app
// (e.g. PSU_MEDIA_DEMO_URL=https://psu.example.com/media npx playwright test psu-media-demo); skipped in CI.
import { test, expect } from "@playwright/test";
import { collectPageErrors } from "./page-errors.mjs";

const base = (process.env.PSU_MEDIA_DEMO_URL || "").replace(/\/$/, "");

test.describe("media demo showcase on PSU", () => {
    test.skip(!base, "PSU_MEDIA_DEMO_URL is not set");

    test("Start page: the carousel reaches the edges of the page, in a wide and a narrow window", async ({ page }) => {
        await page.goto(`${base}/start`);
        const hero = page.locator("#hero");
        await hero.waitFor({ timeout: 30000 });
        const gaps = () => hero.evaluate((el) => {
            const [own, main] = [el.getBoundingClientRect(), el.closest("main").getBoundingClientRect()];
            return [own.left - main.left, main.right - own.right, own.top - main.top, document.documentElement.scrollWidth - document.documentElement.clientWidth].map(Math.round);
        });
        for (const width of [1440, 700, 390]) {
            await page.setViewportSize({ width, height: 900 });
            await expect.poll(gaps, { message: `${width} pixels` }).toEqual([0, 0, 0, 0]);
        }
        await hero.locator(".swiper-slide-active .udmd-title").click();
        await expect(page.getByText(/^News: /)).toBeVisible();
    });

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

    test("With PSU components: fields and a table work in a slide, and both sides steer each other", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/psu`);
        const parts = page.locator("#parts");
        await parts.locator("table").waitFor({ timeout: 30000 });
        await parts.getByRole("button", { name: "Next slide" }).click();
        await parts.getByRole("button", { name: "Next slide" }).click();
        await parts.locator(".swiper-slide-active").getByRole("combobox").click();
        await page.getByRole("option", { name: "Oslo" }).click();
        await parts.locator(".MuiSlider-root input").press("ArrowRight");
        await expect(parts.locator(".swiper-slide-active #order-count, .swiper-slide-active .MuiSlider-root")).toHaveCount(1);
        await parts.getByRole("button", { name: "Order" }).click();
        await expect(page.getByText("Ordered for Oslo: 4")).toBeVisible();
        await page.locator("#steered").getByRole("button", { name: "Next slide" }).click();
        await expect(page.locator("#steered-servers")).toContainText("Servers in Hamburg");
        await expect(page.getByRole("combobox", { name: "Site" }).last()).toHaveText("Hamburg");
        // PSU mounts the page again when a window opens
        await page.locator("#open-compare").click();
        await expect(page.locator("#modal-racks")).toBeVisible();
        await expect(page.locator("#steered-servers")).toContainText("Servers in Hamburg");
        expect(errors).toEqual([]);
    });

    test("Video: the end of the film runs a script", async ({ page }) => {
        await page.goto(`${base}/video`);
        const film = page.locator("#tour video");
        await film.waitFor({ timeout: 30000 });
        await film.evaluate((el) => { el.muted = true; el.currentTime = el.duration - 0.5; return el.play(); });
        await expect(page.getByText("Seen to the end.")).toBeVisible();
    });
});
