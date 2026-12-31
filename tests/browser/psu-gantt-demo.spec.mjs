// Optional: the Gantt demo module's showcase (PowerShellUniversal.Component.Gantt.Demo, New-UDGanttShowcase) on a
// PSU instance. Runs only when PSU_GANTT_DEMO_URL points at the app
// (e.g. PSU_GANTT_DEMO_URL=https://psu.example.com/gantt npx playwright test psu-gantt-demo); skipped in CI.
import { test, expect } from "@playwright/test";
import { collectPageErrors } from "./page-errors.mjs";

const base = (process.env.PSU_GANTT_DEMO_URL || "").replace(/\/$/, "");

/** A bar of the chart by its title. */
const bar = (chart, title) => chart.locator(".wx-bar", { has: chart.page().locator(".udgt-task-title", { hasText: new RegExp(`^${title}$`) }) });
/** A row of the table by its title. */
const row = (chart, title) => chart.locator(".wx-table .wx-row", { hasText: title }).first();

/** The details of the Migration page start collapsed. */
const openDetails = (chart) => chart.getByRole("button", { name: "Show details" }).click({ timeout: 30000 });

async function drag(page, target, dx) {
    await target.scrollIntoViewIfNeeded();
    const box = await target.boundingBox();
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + dx, y, { steps: 6 });
    await page.mouse.up();
}

test.describe("Gantt demo showcase on PSU", () => {
    test.skip(!base, "PSU_GANTT_DEMO_URL is not set");

    test("Change: twelve rows in days, no panel, and nothing to edit", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/change`);
        const chart = page.locator("#change");
        await bar(chart, "Move the servers").waitFor({ timeout: 30000 });
        await expect(chart.locator(".wx-table .wx-row")).toHaveCount(12);
        await expect(chart.locator(".udgt-panel")).toHaveCount(0);
        await expect(chart.getByRole("button", { name: "Add task" })).toHaveCount(0);
        // no sign for a task that starts before what it waits for
        await expect(chart.locator(".udgt-sign")).toHaveCount(0);
        expect(errors).toEqual([]);
    });

    test("Migration: a moved task stays moved on a new visit of the page", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/migration`);
        const chart = page.locator("#migration");
        const task = bar(chart, "Move the file servers");
        await task.waitFor({ timeout: 30000 });
        // a click alone shows no details
        await row(chart, "Move the file servers").click();
        await expect(chart.locator(".udgt-panel-title")).toHaveCount(0);
        await openDetails(chart);
        const range = chart.locator(".udgt-panel");
        const before = await range.innerText();
        await drag(page, task, 60);
        await expect.poll(() => range.innerText()).not.toBe(before);
        const after = await range.innerText();
        await expect(chart.locator(".udgt-status")).toHaveText(/^"Move the file servers": now .+, was .+\.$/);
        await page.waitForLoadState("networkidle");
        await page.goto(`${base}/roadmap`);
        await page.locator("#roadmap .wx-bar").first().waitFor({ timeout: 30000 });
        await page.goto(`${base}/migration`);
        await openDetails(chart);
        await row(chart, "Move the file servers").click();
        await expect.poll(() => range.innerText()).toBe(after);
        expect(errors).toEqual([]);
    });

    test("Migration: a task is added below another one", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/migration`);
        const chart = page.locator("#migration");
        await bar(chart, "Set up the cluster").waitFor({ timeout: 30000 });
        await openDetails(chart);
        await row(chart, "Set up the cluster").click();
        await chart.getByRole("button", { name: "Add task" }).click();
        const form = chart.getByRole("dialog", { name: "New task" });
        await form.getByLabel("Title").fill("Label the cables");
        await page.keyboard.press("Enter");
        // the new task is selected, so its details show
        await expect(chart.locator(".udgt-panel-title")).toHaveText("Label the cables");
        await expect(form).toHaveCount(0);
        await expect(row(chart, "Label the cables")).toBeVisible();
        expect(errors).toEqual([]);
    });

    test("Migration: an issue goes into the plan after a question, in sight, and can come again once its task is deleted", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/migration`);
        const chart = page.locator("#migration");
        const question = page.getByRole("dialog");
        const issue = (id) => page.getByRole("row").filter({ hasText: id });
        await issue("#214").getByRole("button", { name: "Add" }).click();
        await expect(question).toContainText("Check the licences");
        await expect(question).toContainText("Suggested dates");
        await question.getByRole("button", { name: "Cancel" }).click();
        await expect(question).toHaveCount(0);
        await expect(row(chart, "Check the licences")).toHaveCount(0);
        for (const [id, title, phase] of [["#214", "Check the licences", "Preparation"], ["#219", "Train the service desk", "Preparation"], ["#226", "Open the firewall for the backup", "Build"]]) {
            await issue(id).getByRole("button", { name: "Add" }).click();
            await question.getByRole("button", { name: "Add to the plan" }).click();
            await expect(page.getByText(`"${title}" is in the plan now. Phase: ${phase}.`)).toBeVisible();
            await expect(question).toHaveCount(0);
            await expect(issue(id)).toContainText("In the plan");
            // the whole bar in the chart's visible part, without scrolling the chart
            await expect(bar(chart, title)).toBeVisible();
            const inside = await bar(chart, title).evaluate((el) => {
                const [b, c] = [el.getBoundingClientRect(), el.closest(".wx-chart").getBoundingClientRect()];
                return b.top >= c.top && b.bottom <= c.bottom && b.left >= c.left && b.right <= c.right;
            });
            expect(inside, title).toBe(true);
        }
        await openDetails(chart);
        await row(chart, "Check the licences").click();
        // the text of the issue, in a window over the plan
        await chart.getByRole("button", { name: "Show the issue" }).click();
        await expect(question).toContainText("#214: Check the licences");
        await expect(question).toContainText("licensed per core");
        await question.getByRole("button", { name: "Close" }).click();
        await expect(question).toHaveCount(0);
        await row(chart, "Check the licences").click();
        await page.keyboard.press("Delete");
        await chart.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click();
        await expect(row(chart, "Check the licences")).toHaveCount(0);
        await expect(issue("#214").getByRole("button", { name: "Add" })).toBeVisible();
        expect(errors).toEqual([]);
    });

    test("Migration: the form changes a task and its dependencies by keyboard", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/migration`);
        const chart = page.locator("#migration");
        await openDetails(chart);
        // a moment after a click the library moves the focus into the table, and can take it away from "Edit". A press of
        // the mouse focuses the cell at once, so the test could not tell when that move is over: click without a press
        const task = row(chart, "Order the hardware");
        await task.dispatchEvent("click");
        await expect(task.getByRole("gridcell").first()).toBeFocused();
        const panel = chart.locator(".udgt-panel");
        await panel.getByRole("button", { name: "Edit", exact: true }).press("Enter");
        const form = chart.getByRole("dialog", { name: "Edit task" });
        await expect(form.getByLabel("Title")).toBeFocused();
        await form.getByLabel("Progress").fill("90");
        await form.getByLabel("Add a dependency").selectOption({ label: "List servers and shares" });
        await form.getByRole("button", { name: "Save" }).press("Enter");
        await expect(form).toHaveCount(0);
        await expect(panel).toContainText("90 %");
        await expect(panel.getByRole("button", { name: "List servers and shares" })).toBeVisible();
        await page.waitForLoadState("networkidle");
        await expect(chart.locator(".udgt-status")).toHaveText("");
        expect(errors).toEqual([]);
    });

    test("Migration: deleting asks first, and Backspace too", async ({ page }) => {
        await page.goto(`${base}/migration`);
        const chart = page.locator("#migration");
        await row(chart, "Size the new cluster").click({ timeout: 30000 });
        await page.keyboard.press("Backspace");
        const question = chart.getByRole("alertdialog");
        await question.getByRole("button", { name: "Cancel" }).click();
        await expect(row(chart, "Size the new cluster")).toBeVisible();
        await page.keyboard.press("Backspace");
        await question.getByRole("button", { name: "Delete" }).click();
        await expect(chart.locator(".wx-table .wx-row", { hasText: "Size the new cluster" })).toHaveCount(0);
    });

    test("Migration: a changed form asks before it closes, an unchanged one closes at once", async ({ page }) => {
        await page.goto(`${base}/migration`);
        const chart = page.locator("#migration");
        await openDetails(chart);
        await row(chart, "Set up the cluster").click();
        const edit = chart.locator(".udgt-panel").getByRole("button", { name: "Edit", exact: true });
        const form = chart.getByRole("dialog", { name: "Edit task" });
        await edit.click();
        await page.keyboard.press("Escape");
        await expect(form).toHaveCount(0);
        await edit.click();
        await form.getByLabel("Title").fill("Something else");
        await page.keyboard.press("Escape");
        await form.getByRole("button", { name: "Keep editing" }).click();
        await expect(form.getByLabel("Title")).toHaveValue("Something else");
        await form.getByRole("button", { name: "Cancel" }).click();
        await form.getByRole("button", { name: "Discard" }).click();
        await expect(form).toHaveCount(0);
        await expect(row(chart, "Set up the cluster")).toBeVisible();
    });

    test("Migration on a phone: the chart comes first, the tools are behind one button", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 800 });
        await page.goto(`${base}/migration`);
        const chart = page.locator("#migration");
        await bar(chart, "Failover test").waitFor({ state: "attached", timeout: 30000 });
        await expect(chart.getByRole("searchbox")).toHaveCount(0);
        await chart.getByRole("button", { name: "Search and tools" }).click();
        await chart.getByRole("searchbox").fill("failover");
        await expect(bar(chart, "Set up the cluster")).toHaveCount(0);
        await chart.getByRole("button", { name: "Search and tools (a search or filter is on)" }).click();
        await expect(chart.getByRole("searchbox")).toHaveCount(0);
        await expect(bar(chart, "Failover test")).toBeVisible();
    });

    test("Rollout: a ring loads its sites, and a site shows a PSU table", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/rollout`);
        const chart = page.locator("#rollout");
        await row(chart, "Ring 2: offices").locator("[data-action=open-task]").click({ timeout: 30000 });
        await row(chart, "Hill office").click();
        await expect(chart.locator(".udgt-panel table")).toContainText("Waiting");
        await expect(chart.getByRole("button", { name: "Edit", exact: true })).toHaveCount(0);
        expect(errors).toEqual([]);
    });

    test("Roadmap: details, a window with the project also from the full screen, and the plan", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base}/roadmap`);
        const chart = page.locator("#roadmap");
        await row(chart, "New server platform").click({ timeout: 30000 });
        await expect(chart.locator(".udgt-panel")).toContainText("The old cluster is switched off.");
        const project = page.getByRole("dialog");
        for (const size of ["Full screen", "Enlarge"]) {
            await chart.getByRole("button", { name: size }).click();
            await chart.getByRole("button", { name: "Show project" }).click();
            await expect(project).toContainText("The maintenance contract ends");
            // over the chart: a click reaches the button
            await project.getByRole("button", { name: "Close" }).click();
            await expect(project).toHaveCount(0);
        }
        await chart.getByRole("button", { name: "Reduce" }).click();
        await chart.getByRole("button", { name: "Plan", exact: true }).click();
        await expect(row(chart, "Cluster and storage")).toBeVisible();
        await chart.getByRole("button", { name: "Open the migration plan" }).click();
        await expect(page.locator("#migration")).toBeVisible();
        expect(errors).toEqual([]);
    });
});
