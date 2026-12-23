// Optional: the survey demo module's showcase (PowerShellUniversal.Component.Survey.Demo,
// New-UDSurveyShowcase) on a PSU instance. Runs only when PSU_SURVEY_DEMO_URL points at the app
// (e.g. PSU_SURVEY_DEMO_URL=https://psu.example.com/survey npx playwright test psu-survey-demo);
// skipped in CI.
import { test, expect } from "@playwright/test";
import { collectPageErrors } from "./page-errors.mjs";
import { answer, choose, externalPerson, inServer, next, onDisks, openCode, orderServer, purpose, reviewIncident, twoServers } from "./survey-showcase.mjs";

const base = (process.env.PSU_SURVEY_DEMO_URL || "").replace(/\/$/, "");
const FORM = ".udsv";

/** Opens a page of the app in a fresh session and returns its form. */
async function open(page, path) {
    await page.goto(`${base}/${path}`);
    const form = page.locator(FORM);
    await expect(form.locator(".sd-root-modern")).toBeVisible({ timeout: 30000 });
    return form;
}
const steps = (form) => form.getByRole("tab");

test.describe("survey demo showcase on PSU", () => {
    test.skip(!base, "PSU_SURVEY_DEMO_URL is not set");

    test("Server: only production asks for a change number, and checks it", async ({ page }) => {
        const form = await open(page, "server");
        const change = form.getByRole("textbox", { name: "Change number" });
        await expect(change).toHaveCount(0);
        await form.getByText("Production", { exact: true }).click();
        await change.fill("42");
        await answer(form, "Owner", "team@example.com");
        await next(form);
        await expect(form).toContainText("CHG and seven digits.");
        await change.fill("CHG0041872");
        await next(form);
        await expect(form.getByRole("radio", { name: /^Lab/ })).toBeVisible();
    });

    test("Server: the datacenter step goes for the lab; another vCenter clears the operating system", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        const form = await open(page, "server");
        await purpose(form);
        await form.getByText("Berlin (two datacenters)").click();
        await expect(steps(form)).toHaveCount(5);
        await choose(form, "Operating system", "Ubuntu 24.04 LTS");
        await form.getByText("Lab (no datacenters)").click();
        await expect(steps(form)).toHaveCount(4);
        await expect(form.getByRole("tab", { name: "Datacenter" })).toHaveCount(0);
        // the lab offers Ubuntu too, and still the reader chooses again
        await next(form);
        await expect(form.getByRole("combobox", { name: "Operating system" })).toHaveAttribute("aria-invalid", "true");
        await choose(form, "Operating system", "Debian 13");
        await next(form);
        // straight to the machine, with the lab's only cluster
        await choose(form, "Cluster", "LAB-01");
        expect(errors).toEqual([]);
    });

    test("Server: a taken name and disks that do not fit come back from PowerShell; the request ends with its answers", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        const form = await open(page, "server");
        await onDisks(form, { name: "srv-web01" });
        await expect(form).toContainText("This name is taken.");
        await answer(form, "Server name", "srv-app07");
        await next(form);
        // each disk alone fits on the datastore with 900 GB, both together do not
        await answer(form, "Size (GB)", "600");
        await choose(form, "Datastore", /^be-gen-ssd-01/);
        await form.getByRole("button", { name: "Add a disk" }).click();
        await answer(form, "Size (GB)", "500", 1);
        await choose(form, "Datastore", /^be-gen-ssd-01/, 1);
        await form.getByRole("button", { name: "Review", exact: true }).click();
        await expect(form).toContainText("The disks need 1100 GB there, 900 GB are free.");
        await choose(form, "Datastore", /^be-gen-hdd-01/, 1);
        await form.getByRole("button", { name: "Review", exact: true }).click();
        await form.getByRole("button", { name: "Request server" }).click();
        await expect(page.getByText("srv-app07 on BE-GEN-01 is requested.")).toBeVisible({ timeout: 15000 });
        const received = JSON.parse(await page.locator(`${FORM} pre`).innerText());
        expect(received).toMatchObject({ vcenter: "vc-berlin", datacenter: "Berlin East", cluster: "BE-GEN-01", cpu: 2, memory: 16 });
        expect(received.disks).toEqual([{ size: 600, datastore: "be-gen-ssd-01" }, { size: 500, datastore: "be-gen-hdd-01" }]);
        expect(errors).toEqual([]);
    });

    test("Server: a disk's datastores are only those with enough room for it", async ({ page }) => {
        const form = await open(page, "server");
        await onDisks(form);
        await answer(form, "Size (GB)", "2000");
        // the new size loads the list again, which closes an open list: open it as `choose` does
        const offered = page.getByRole("option");
        await expect(async () => {
            if (!(await offered.first().isVisible())) await form.getByRole("combobox", { name: "Datastore" }).click({ force: true });
            await expect(offered).toHaveText([/^be-gen-hdd-01/], { timeout: 1000 });
        }).toPass({ timeout: 15000 });
    });

    test("Server: the draft survives a reload, and can be discarded", async ({ page }) => {
        const form = await open(page, "server");
        // the draft is saved after the step has changed: wait for the step Storage to reach the server
        const saved = [];
        page.on("response", (response) => response.url().includes("onStepChange") && saved.push(response));
        await onDisks(form);
        await expect.poll(() => saved.length).toBe(4);
        await page.reload();
        await expect(form.getByRole("tab", { name: "Storage" })).toHaveAttribute("aria-selected", "true", { timeout: 30000 });
        await form.getByRole("button", { name: "Back" }).click();
        await expect(form.getByRole("textbox", { name: "Server name" })).toHaveValue("srv-app07");
        await expect(form.locator("[data-name=cluster]")).toContainText("BE-GEN-01");
        // -ClearOn vcenter clears the operating system for another vCenter, not when the draft is loaded
        for (const step of ["Datacenter", "vCenter"]) {
            await form.getByRole("button", { name: "Back" }).click();
            await expect(form.getByRole("tab", { name: step })).toHaveAttribute("aria-selected", "true");
        }
        await expect(form.locator("[data-name=image]")).toContainText("Windows Server 2025");
        // PSU reloads the page over its live connection, which stands a moment after the page has loaded
        await expect(async () => {
            await page.getByRole("button", { name: /^Discard the draft/ }).click();
            await expect(form.getByRole("tab", { name: "Purpose" })).toHaveAttribute("aria-selected", "true", { timeout: 4000 });
        }).toPass({ timeout: 20000 });
        await expect(form.getByRole("textbox", { name: "Owner" })).toHaveValue("");
    });

    test("Server: the draft keeps the disks once the review has opened", async ({ page }) => {
        const form = await open(page, "server");
        await onDisks(form);
        await answer(form, "Size (GB)", "300");
        await choose(form, "Datastore", /^be-gen-hdd-01/);
        await form.getByRole("button", { name: "Review", exact: true }).click();
        await expect(form.getByRole("button", { name: "Request server" })).toBeVisible();
        await page.reload();
        await expect(form.getByRole("tab", { name: "Storage" })).toHaveAttribute("aria-selected", "true", { timeout: 30000 });
        await expect(form.getByRole("spinbutton", { name: "Size (GB)" })).toHaveValue("300");
        await expect(form.locator("[data-name=datastore]")).toContainText("be-gen-hdd-01");
    });

    test("Incident review: answers that a reader changed on their way are refused, also from many readers at once", async ({ page }) => {
        const form = await open(page, "incident");
        // takes the finish request out of the browser, to send it again with other answers
        const taken = new Promise((resolve) => page.route(/incident-onFinish/, async (route) => {
            resolve(route.request());
            await route.abort();
        }));
        await reviewIncident(form);
        const request = await taken;
        // with the headers of PSU's own page, without those the browser sets
        const headers = Object.fromEntries(Object.entries(await request.allHeaders()).filter(([name]) => !name.startsWith(":") && name !== "content-length"));
        const body = JSON.parse(request.postData());
        // an empty list where the form has a text field: -match and -in alone would let it through
        Object.assign(body.Context, { service: "Nowhere", action: [] });
        const send = () => page.request.post(request.url(), { headers, data: JSON.stringify(body) });
        for (let round = 0; round < 3; round++) {
            for (const response of await Promise.all(Array.from({ length: 8 }, send))) {
                expect((await response.json()).map((error) => error.field)).toEqual(["service", "action"]);
            }
        }
    });

    test("Server: the keyboard alone reaches the second step", async ({ page }) => {
        const form = await open(page, "server");
        await form.getByRole("radio", { name: "Test" }).focus();
        await page.keyboard.press("Space");
        await page.keyboard.press("Tab");
        await expect(form.getByRole("textbox", { name: "Owner" })).toBeFocused();
        await page.keyboard.type("team@example.com");
        await form.getByRole("button", { name: "Next" }).focus();
        await page.keyboard.press("Enter");
        await expect(form.getByRole("radio", { name: /^Berlin/ })).toBeVisible();
        await expect(form).toBeFocused();
    });

    test("Server order: each server has its own sizes and conditions, and can be removed", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        const form = await open(page, "order");
        await twoServers(form);
        const window = (index) => inServer(form, index).getByRole("combobox", { name: "Maintenance window" });
        await expect(window(0)).toHaveCount(0);
        await expect(window(1)).toHaveCount(1);
        // another environment has no such size and no window
        await inServer(form, 1).getByText("Test", { exact: true }).click();
        await expect(window(1)).toHaveCount(0);
        await expect(inServer(form, 1).locator("[data-name=size]")).not.toContainText("Extra large");
        await expect(inServer(form, 0).locator("[data-name=size]")).toContainText("Small");
        await form.getByRole("button", { name: "Add a server" }).click();
        await expect(inServer(form, 2)).toBeVisible();
        await inServer(form, 0).getByRole("button", { name: "Remove" }).click();
        await expect(inServer(form, 2)).toHaveCount(0);
        await expect(inServer(form, 0).getByRole("textbox", { name: "Server name" })).toHaveValue("srv-app08");
        expect(errors).toEqual([]);
    });

    test("Server order: a name used twice comes back at the second server; the review and one request per server", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        const form = await open(page, "order");
        await twoServers(form, { second: "srv-app07" });
        const review = form.getByRole("button", { name: "Review", exact: true });
        await review.click();
        await expect(inServer(form, 1)).toContainText("Server 1 has the same name.");
        await expect(inServer(form, 0)).not.toContainText("the same name");
        await answer(inServer(form, 1), "Server name", "srv-app08");
        await review.click();
        const send = form.getByRole("button", { name: "Order servers" });
        await expect(send).toBeVisible();
        for (const [index, name] of ["srv-app07", "srv-app08"].entries()) await expect(inServer(form, index).getByRole("textbox", { name: "Server name" })).toHaveValue(name);
        await expect(inServer(form, 1)).toContainText("Sunday morning");
        // back from the review, with the answers kept
        await form.getByRole("button", { name: "Edit" }).click();
        await expect(inServer(form, 1).getByRole("textbox", { name: "Server name" })).toHaveValue("srv-app08");
        await orderServer(form, 0, { name: "srv-app09", environment: "Staging", size: /^Large/ });
        await review.click();
        await send.click();
        await expect(page.getByText("Requested for team@example.com: srv-app09, srv-app08.")).toBeVisible({ timeout: 15000 });
        const requests = (await page.locator(`${FORM} pre`).allInnerTexts()).map((text) => JSON.parse(text));
        expect(requests).toEqual([
            { owner: "team@example.com", name: "srv-app09", environment: "Staging", size: "Large", window: null },
            { owner: "team@example.com", name: "srv-app08", environment: "Production", size: "Extra large", window: "Sunday morning" }
        ]);
        expect(errors).toEqual([]);
    });

    test("Onboarding: the steps and conditions of the rows hold, and PowerShell gets the answers", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        const form = await open(page, "onboarding");
        await expect(steps(form)).toHaveCount(3);
        expect(await steps(form).evaluateAll((tabs) => tabs.map((tab) => tab.getAttribute("aria-label") || tab.textContent))).toEqual(["Person", "Workplace", "Access"]);
        await expect(form.getByRole("textbox", { name: "Company" })).toHaveCount(0);
        await externalPerson(form);
        await next(form);
        await form.getByText("Home", { exact: true }).click();
        await choose(form, "Laptop", "MacBook Pro");
        await form.getByText("2", { exact: true }).click();
        await next(form);
        await choose(form, "Applications", "CRM");
        await page.keyboard.press("Escape");
        await form.getByRole("button", { name: "Announce" }).click();
        await expect(page.getByText("Robin Example is announced.")).toBeVisible({ timeout: 15000 });
        expect(JSON.parse(await page.locator(`${FORM} pre`).innerText())).toMatchObject({ contract: "External", company: "Example Ltd", monitors: 2, applications: ["CRM"], admin: false, mobile: null });
        expect(errors).toEqual([]);
    });

    test("Incident review: a definition from a file with a list from PowerShell, a rating, a table and a ranking", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        const form = await open(page, "incident");
        await expect(form.getByRole("textbox", { name: /^Which customers/ })).toHaveCount(0);
        await reviewIncident(form);
        await expect(page.getByText("The review of Webshop is complete.")).toBeVisible({ timeout: 15000 });
        const received = JSON.parse(await page.locator(`${FORM} pre`).innerText());
        expect(received.severity).toBe(4);
        expect(received.timeline.map((row) => row.event)).toEqual(["Alert", "Rollback"]);
        expect(errors).toEqual([]);
    });

    for (const width of [1440, 390]) {
        test(`Every page at ${width} pixels, light and dark: the form follows the theme, nothing is wider than the window`, async ({ page }) => {
            await page.setViewportSize({ width, height: 900 });
            const codes = { server: "-HideWhenEmpty", order: "Get-OrderNameError", onboarding: "contract=External", incident: '"type": "rating"' };
            for (const [path, code] of Object.entries(codes)) {
                const form = await open(page, path);
                // the longest lines of the page: they scroll in their block
                await expect((await openCode(page)).filter({ hasText: code })).toBeVisible();
                const text = [];
                for (const mode of ["light", "dark"]) {
                    if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== mode) {
                        await page.locator("header input[type=checkbox]").first().click();
                        await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe(mode);
                        await expect(form.locator(".sd-root-modern")).toBeVisible();
                    }
                    text.push(await form.evaluate((node) => getComputedStyle(node).color));
                    expect(await page.evaluate(() => document.documentElement.scrollWidth), `${path} ${mode}`).toBeLessThanOrEqual(width);
                }
                expect(text[0]).not.toBe(text[1]);
                // back to light for the next page: PSU remembers the theme
                await page.locator("header input[type=checkbox]").first().click();
            }
        });
    }
});
