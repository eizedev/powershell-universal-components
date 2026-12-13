// Optional: the event calendar demo module's showcase (PowerShellUniversal.Component.EventCalendar.Demo,
// New-UDEventCalendarShowcase) on a PSU instance. Runs only when PSU_EVENTCALENDAR_DEMO_URL points at the app
// (e.g. PSU_EVENTCALENDAR_DEMO_URL=https://psu.example.com/calendar npx playwright test psu-eventcalendar-demo);
// skipped in CI.
import { test, expect } from "@playwright/test";
import { collectPageErrors } from "./page-errors.mjs";

const base = (process.env.PSU_EVENTCALENDAR_DEMO_URL || "").replace(/\/$/, "");
const CALENDAR = ".udec";

test.describe("event calendar demo showcase on PSU", () => {
    test.skip(!base, "PSU_EVENTCALENDAR_DEMO_URL is not set");

    test("Operations opens on the next patch window with all three kinds; a machine link opens a modal", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/operations`);
        const calendar = page.locator(CALENDAR);
        const patch = calendar.locator(".ec-event", { hasText: "Patch window" }).first();
        await expect(patch).toBeVisible({ timeout: 30000 });
        // the week shows a change and a backup job too (the types are classes udec-type-<slot>: 1 patch, 2 change, 3 backup)
        for (const slot of [1, 2, 3]) expect(await calendar.locator(`.ec-event.udec-type-${slot}`).count()).toBeGreaterThan(0);
        await patch.click();
        const panel = calendar.locator(".udec-panel");
        await expect(panel).toContainText("Recurrence");
        await panel.getByRole("button", { name: /^SRV-/ }).first().click();
        const modal = page.getByRole("dialog");
        await expect(modal).toContainText("Customer");
        await modal.getByRole("button", { name: "Close" }).click();
        expect(errors).toEqual([]);
    });

    test("Team: each vacation and on-call event names its person, all-day events show no time", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/team`);
        const events = page.locator(`${CALENDAR} .ec-event`);
        await expect(events.first()).toBeVisible({ timeout: 30000 });
        const titles = await events.locator(".ec-event-title:not(.udec-subtitle)").allTextContents();
        for (const title of titles.filter((t) => /^(Vacation|On call)/.test(t))) expect(title).toMatch(/: \w+ \w+$/);
        await expect(page.locator(`${CALENDAR} .ec-event-time`)).toHaveCount(0);
        expect(errors).toEqual([]);
    });

    test("Rooms: only timelines; selecting a free range books it through -OnCreate", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/rooms`);
        const calendar = page.locator(CALENDAR);
        await expect(calendar.locator(".ec-event").first()).toBeVisible({ timeout: 30000 });
        await expect(calendar.locator(".ec-toolbar").getByRole("button", { name: /week$|^Week|List/ })).toHaveCount(0);
        const before = await calendar.locator(".ec-event").count();
        // drag across the free time before the 09:00 meeting, in its room's row (the day is scrolled to 07:00)
        const box = await calendar.locator(".ec-event", { hasText: "Weekly ops meeting" }).boundingBox();
        const y = box.y + box.height / 2;
        await page.mouse.move(box.x - 200, y);
        await page.mouse.down();
        await page.mouse.move(box.x - 120, y, { steps: 5 });
        await page.mouse.up();
        // the booking comes back from the server with Set-UDEventCalendarData
        await expect(calendar.locator(".ec-event", { hasText: "New booking" })).toHaveCount(1, { timeout: 15000 });
        expect(await calendar.locator(".ec-event").count()).toBe(before + 1);
        expect(errors).toEqual([]);
    });
});
