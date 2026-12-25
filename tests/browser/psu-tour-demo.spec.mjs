// Optional: the tour demo module's showcase (PowerShellUniversal.Component.Tour.Demo, New-UDTourShowcase) on a
// PSU instance. Runs only when PSU_TOUR_DEMO_URL points at the app
// (e.g. PSU_TOUR_DEMO_URL=https://psu.example.com/tour npx playwright test psu-tour-demo); skipped in CI.
import { test, expect } from "@playwright/test";
import { collectPageErrors } from "./page-errors.mjs";

const base = (process.env.PSU_TOUR_DEMO_URL || "").replace(/\/$/, "");
const windowOf = (page) => page.locator(".driver-popover:not(.driver-hint-popover)");
const press = (page, name) => windowOf(page).getByRole("button", { name, exact: true }).click();

/** Chooses in a PSU select, as a reader does. */
async function choose(page, id, option) {
    await page.locator(`#${id}`).locator("xpath=..").click();
    await page.getByRole("option", { name: option }).click();
}

/** Opens a page of the app as a reader who closed the welcome tour. */
async function openSeen(page, path) {
    await page.goto(`${base}/machines`);
    await expect(windowOf(page)).toContainText("1 of 5", { timeout: 40000 });
    await page.keyboard.press("Escape");
    await expect(windowOf(page)).toHaveCount(0);
    if (path !== "machines") await page.goto(`${base}/${path}`);
}

test.describe("tour demo showcase on PSU", () => {
    test.skip(!base, "PSU_TOUR_DEMO_URL is not set");

    test("the welcome tour starts on the first visit, leads to the next page, and does not come back", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/machines`);
        for (const step of [1, 2, 3]) {
            await expect(windowOf(page)).toContainText(`${step} of 5`, { timeout: 40000 });
            await press(page, "Next");
        }
        await expect(windowOf(page)).toContainText("4 of 5");
        await page.locator("#newMachine").click();
        await expect(windowOf(page)).toContainText("5 of 5", { timeout: 20000 });
        await expect(page).toHaveURL(/\/order$/);
        await press(page, "Done");
        await page.goto(`${base}/machines`);
        await expect(page.locator(".driver-checklist-launcher")).toContainText("1/", { timeout: 40000 });
        // longer than the tour takes to start
        await page.waitForTimeout(2000);
        await expect(windowOf(page)).toHaveCount(0);
        expect(errors).toEqual([]);
    });

    test("a button lights up the machine that needs a restart, with a link in the window", async ({ page }) => {
        await openSeen(page, "machines");
        await page.locator("#attention").click();
        await expect(windowOf(page)).toContainText("srv-web02");
        await expect(windowOf(page).getByRole("link", { name: "Read the documentation" })).toBeVisible();
    });

    test("the first order: a wrong site and a taken name get a message, the order ends the tour", async ({ page }) => {
        await openSeen(page, "machines");
        await page.locator(".driver-checklist-launcher").click();
        await page.locator(".driver-checklist-panel").getByRole("button", { name: /Order your first/ }).click();
        await expect(page.locator("#site")).toBeAttached({ timeout: 20000 });
        await expect(windowOf(page)).toContainText("1 of 4", { timeout: 20000 });
        await choose(page, "site", "Paris");
        await expect(windowOf(page).locator(".driver-popover-feedback")).toContainText("Lab");
        await choose(page, "site", "Lab");
        await expect(windowOf(page)).toContainText("2 of 4");
        await page.locator("#name").fill("A");
        await press(page, "Next");
        await expect(windowOf(page).locator(".driver-popover-feedback")).toContainText("3 to 15");
        await page.locator("#name").fill("srv-web01");
        await press(page, "Next");
        // the step's own text names srv-web01 too: wait for PowerShell's answer
        await expect(windowOf(page).locator(".driver-popover-feedback")).toContainText("is taken");
        await page.locator("#name").fill("srv-lab08");
        await press(page, "Next");
        await expect(windowOf(page)).toContainText("3 of 4");
        await page.locator("#sendOrder").click();
        await expect(windowOf(page)).toContainText("4 of 4", { timeout: 15000 });
    });

    test("without the tour, the order checks the name itself", async ({ page }) => {
        await openSeen(page, "order");
        for (const [name, answer] of [["SRV-NEW", "3 to 15"], ["srv-lab08", "is ordered"]]) {
            await page.locator("#name").fill(name);
            await page.locator("#sendOrder").click();
            await expect(page.locator("#result")).toContainText(answer, { timeout: 15000 });
        }
    });

    test("the tour stays when the server's redirect to its page comes late and PSU builds the page again", async ({ page }) => {
        // holds back what the server sends over its live connection
        await page.routeWebSocket(/.*/, (socket) => {
            const server = socket.connectToServer();
            socket.onMessage((message) => server.send(message));
            server.onMessage((message) => setTimeout(() => socket.send(message), 1000));
        });
        await page.goto(`${base}/machines`);
        await expect(windowOf(page)).toContainText("1 of 5", { timeout: 40000 });
        for (let i = 0; i < 3; i++) await press(page, "Next");
        await page.locator("#newMachine").click();
        await expect(windowOf(page)).toContainText("5 of 5", { timeout: 20000 });
        // the redirect arrives meanwhile
        await page.waitForTimeout(2500);
        await expect(windowOf(page)).toContainText("5 of 5");
    });

    test("a tour goes on inside a modal", async ({ page }) => {
        await openSeen(page, "blocks");
        await page.locator("#startModal").click({ timeout: 40000 });
        await expect(windowOf(page)).toContainText("1 of 2");
        await press(page, "Next");
        await expect(windowOf(page)).toContainText("2 of 2", { timeout: 15000 });
        await expect(page.getByRole("dialog").locator("input").first()).toBeVisible();
        await press(page, "Done");
        await expect(windowOf(page)).toHaveCount(0);
    });
});
