// Optional: the event calendar demo module's showcase (PowerShellUniversal.Component.EventCalendar.Demo,
// New-UDEventCalendarShowcase) on a PSU instance. Runs only when PSU_EVENTCALENDAR_DEMO_URL points at the app
// (e.g. PSU_EVENTCALENDAR_DEMO_URL=https://psu.example.com/calendar npx playwright test psu-eventcalendar-demo);
// skipped in CI.
import { test, expect } from "@playwright/test";
import { collectPageErrors } from "./page-errors.mjs";
import { focusedRingProblems, focusRingProblems } from "./focus-ring.mjs";

const base = (process.env.PSU_EVENTCALENDAR_DEMO_URL || "").replace(/\/$/, "");
const CALENDAR = ".udec";

// The showcase opens on the week of the next patch window. That week can lie ahead, where no backup job
// has run yet: the week before today has only jobs with a run history.
async function showLastWeek(calendar) {
    await calendar.getByRole("button", { name: "Today", exact: true }).click();
    await calendar.getByRole("button", { name: /^Previous/ }).click();
}

test.describe("event calendar demo showcase on PSU", () => {
    test.skip(!base, "PSU_EVENTCALENDAR_DEMO_URL is not set");

    test("Operations opens on the next patch window with all three kinds; a machine link opens a modal", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/operations`);
        const calendar = page.locator(CALENDAR);
        const patch = calendar.locator(".udec-event", { hasText: "Patch window" }).first();
        await expect(patch).toBeVisible({ timeout: 30000 });
        // the week shows a change and a backup job too (the types are classes udec-type-<slot>: 1 patch, 2 change, 3 backup)
        for (const slot of [1, 2, 3]) expect(await calendar.locator(`.udec-event.udec-type-${slot}`).count()).toBeGreaterThan(0);
        await patch.click();
        const panel = calendar.locator(".udec-panel");
        await expect(panel).toContainText("Recurrence");
        await panel.getByRole("button", { name: /^SRV-/ }).first().click();
        const modal = page.getByRole("dialog");
        await expect(modal).toContainText("Customer");
        await modal.getByRole("button", { name: "Close" }).click();
        expect(errors).toEqual([]);
    });

    test("Operations list: a mouse click and Enter open the panel; the run history has a legend and a tip on focus", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/operations`);
        const calendar = page.locator(CALENDAR);
        await expect(calendar.locator(".udec-event").first()).toBeVisible({ timeout: 30000 });
        await calendar.locator(".udec-views").getByRole("button", { name: "List", exact: true }).click();
        const rows = calendar.locator(".udec-view-list .udec-event");
        await expect(rows.first()).toBeVisible();
        await expect(rows.first()).toHaveCSS("cursor", "pointer");
        const panelTitle = calendar.locator(".udec-panel-title");
        // a real pointer: press, move a little, release, as a hand does
        const box = await rows.nth(1).boundingBox();
        await page.mouse.move(box.x + 200, box.y + 20);
        await page.mouse.down();
        await page.mouse.move(box.x + 203, box.y + 22, { steps: 3 });
        await page.mouse.up();
        await expect(panelTitle).toHaveText((await rows.nth(1).locator(".udec-event-title").first().textContent()) ?? "");
        await rows.nth(2).focus();
        await page.keyboard.press("Enter");
        await expect(panelTitle).toHaveText((await rows.nth(2).locator(".udec-event-title").first().textContent()) ?? "");
        // a backup job that has run: the history's legend, and the tip of a focused bar
        await showLastWeek(calendar);
        await rows.filter({ hasText: "Backup Databases" }).first().click();
        const history = calendar.locator(".udec-history-figure");
        await expect(history.locator(".udec-history-legend")).toContainText("planned");
        await history.locator(".udec-history-run").last().focus();
        await expect(history.getByRole("tooltip")).toContainText(" min, ");
        expect(errors).toEqual([]);
    });

    test("Frame: the panel collapses to a strip and an event click opens it again, Enlarge takes the window and Escape leaves it", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/operations`);
        const calendar = page.locator(CALENDAR);
        await expect(calendar.locator(".udec-event").first()).toBeVisible({ timeout: 30000 });
        const wide = (await calendar.locator(".udec-calendar").boundingBox()).width;
        await calendar.getByRole("button", { name: "Hide details" }).click();
        await expect(calendar.locator(".udec-panel-collapsed")).toBeVisible();
        expect((await calendar.locator(".udec-calendar").boundingBox()).width).toBeGreaterThan(wide + 200);
        // collapsed, a click on an event opens the panel with it
        await calendar.locator(".udec-event", { hasText: "Backup" }).first().click();
        await expect(calendar.locator(".udec-panel-title")).toContainText("Backup");
        await expect(calendar.getByRole("separator")).toBeVisible();
        await calendar.getByRole("button", { name: "Enlarge" }).click();
        const viewport = page.viewportSize();
        await expect.poll(async () => (await calendar.boundingBox()).height).toBe(viewport.height);
        // enlarged, the whole toolbar stays
        await expect(calendar.locator(".udec-export")).toBeVisible();
        await expect(calendar.getByRole("group", { name: "Filter by type" })).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(calendar.getByRole("button", { name: "Enlarge" })).toBeVisible();
        expect((await calendar.boundingBox()).height).toBeLessThan(viewport.height);
        expect(errors).toEqual([]);
    });

    test("Export: a menu button that the arrows walk, Escape closes back to the button, a format downloads", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/operations`);
        const calendar = page.locator(CALENDAR);
        await expect(calendar.locator(".udec-event").first()).toBeVisible({ timeout: 30000 });
        const button = calendar.getByRole("button", { name: "Export" });
        await expect(button).toHaveAttribute("aria-haspopup", "menu");
        await button.focus();
        await page.keyboard.press("ArrowDown");
        const items = page.getByRole("menuitem");
        await expect(items.first()).toBeFocused();
        await page.keyboard.press("ArrowDown");
        await expect(items.nth(1)).toBeFocused();
        await page.keyboard.press("End");
        await expect(items.last()).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(page.getByRole("menu")).toHaveCount(0);
        await expect(button).toBeFocused();
        await button.click();
        const download = page.waitForEvent("download");
        await page.getByRole("menuitem", { name: /^CSV/ }).click();
        expect((await download).suggestedFilename()).toMatch(/\.csv$/);
        await expect(button).toBeFocused();
        expect(errors).toEqual([]);
    });

    test("Focus: every control, the panel's buttons and the run history's bars show their whole ring, light and dark, wide and narrow", async ({ page }) => {
        for (const width of [1440, 390]) {
            await page.setViewportSize({ width, height: 900 });
            await page.goto(`${base}/operations`);
            const calendar = page.locator(CALENDAR);
            await expect(calendar.locator(".udec-event").first()).toBeVisible({ timeout: 30000 });
            for (const mode of ["light", "dark"]) {
                if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== mode) {
                    // PSU's theme switch remounts the calendar
                    await page.locator("header input[type=checkbox]").first().click();
                    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe(mode);
                    await expect(calendar.locator(".udec-event").first()).toBeVisible();
                }
                // a backup job: its panel has actions and a run history
                await showLastWeek(calendar);
                await calendar.locator(".udec-event", { hasText: "Backup" }).first().click();
                await expect(calendar.locator(".udec-history-run").first()).toBeVisible();
                const { problems, checked } = await focusRingProblems(page, CALENDAR);
                expect(problems, `${width}px ${mode}`).toEqual([]);
                expect(checked).toBeGreaterThan(20);
                // the Export menu's items, which the arrows reach
                await calendar.getByRole("button", { name: "Export" }).focus();
                await page.keyboard.press("ArrowDown");
                expect(await focusedRingProblems(page, CALENDAR), `menu ${width}px ${mode}`).toEqual([]);
                await page.keyboard.press("Escape");
            }
        }
    });

    test("Operations: every view shows text on every event, and the timeline opens at the current time or the first event", async ({ page }) => {
        await page.goto(`${base}/operations`);
        const calendar = page.locator(CALENDAR);
        await expect(calendar.locator(".udec-event").first()).toBeVisible({ timeout: 30000 });
        // the first event or the current time is in the window, past the resource column
        const opened = await calendar.evaluate((root) => {
            const main = root.querySelector(".udec-ec-main");
            const edge = main.getBoundingClientRect().left + parseFloat(getComputedStyle(main).scrollPaddingInlineStart);
            const marks = [...root.querySelectorAll(".udec-ec-now, .udec-event")].map((e) => e.getBoundingClientRect().left);
            return marks.some((x) => x >= edge - 1 && x <= main.getBoundingClientRect().right);
        });
        expect(opened).toBe(true);
        const views = calendar.locator(".udec-views button");
        for (let i = 0; i < await views.count(); i++) {
            await views.nth(i).click();
            await expect(calendar.locator(".udec-event").first()).toBeVisible();
            const empty = await calendar.evaluate((root) => [...root.querySelectorAll(".udec-event")]
                .filter((e) => e.checkVisibility({ visibilityProperty: true }) && e.innerText.trim() === "").map((e) => e.title));
            expect(empty, await views.nth(i).innerText()).toEqual([]);
        }
    });

    test("Operations: the week opens at the current time or the first timed event, not at EventCalendar's morning", async ({ page }) => {
        await page.goto(`${base}/operations`);
        const calendar = page.locator(CALENDAR);
        await expect(calendar.locator(".udec-event").first()).toBeVisible({ timeout: 30000 });
        await calendar.locator(".udec-views").getByRole("button", { name: "Week", exact: true }).click();
        // the now line when the week holds today, else the earliest timed event, lies in the scrolled window
        await expect.poll(() => calendar.evaluate((root) => {
            const main = root.querySelector(".udec-view-time-grid .udec-ec-main");
            if (!main) return "no week";
            const box = main.getBoundingClientRect();
            const now = root.querySelector(".udec-ec-now");
            const timed = [...root.querySelectorAll(".udec-view-time-grid .udec-event")].filter((e) => !e.closest(".udec-ec-all-day"));
            const mark = now ?? timed.sort((x, y) => x.getBoundingClientRect().top - y.getBoundingClientRect().top)[0];
            const r = mark.getBoundingClientRect();
            return r.top >= box.top - 1 && r.top < box.bottom ? "in view" : `${now ? "now line" : "first event"} at ${Math.round(r.top - box.top)} px`;
        })).toBe("in view");
    });

    test("Team: each vacation and on-call event names its person, all-day events show no time", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/team`);
        const events = page.locator(`${CALENDAR} .udec-event`);
        await expect(events.first()).toBeVisible({ timeout: 30000 });
        const titles = await events.locator(".udec-event-title:not(.udec-subtitle)").allTextContents();
        for (const title of titles.filter((t) => /^(Vacation|On call)/.test(t))) expect(title).toMatch(/: \w+ \w+$/);
        await expect(page.locator(`${CALENDAR} .udec-event-time`)).toHaveCount(0);
        expect(errors).toEqual([]);
    });

    test("Rooms: only timelines; selecting a free range books it through -OnCreate", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/rooms`);
        const calendar = page.locator(CALENDAR);
        await expect(calendar.locator(".udec-event").first()).toBeVisible({ timeout: 30000 });
        // a day and a week of the timeline, named Day and Week (-Labels)
        await expect(calendar.locator(".udec-views button")).toHaveText(["Day", "Week"]);
        await expect(calendar.locator(".udec-view-timeline")).toHaveCount(1);
        const before = await calendar.locator(".udec-event").count();
        // drag across the free time before the 09:00 meeting, in its room's row (the day is scrolled to 07:00)
        const box = await calendar.locator(".udec-event", { hasText: "Weekly ops meeting" }).boundingBox();
        const y = box.y + box.height / 2;
        await page.mouse.move(box.x - 200, y);
        await page.mouse.down();
        await page.mouse.move(box.x - 120, y, { steps: 5 });
        await page.mouse.up();
        // the booking comes back from the server with Set-UDEventCalendarData
        await expect(calendar.locator(".udec-event", { hasText: "New booking" })).toHaveCount(1, { timeout: 15000 });
        expect(await calendar.locator(".udec-event").count()).toBe(before + 1);
        expect(errors).toEqual([]);
    });
});
