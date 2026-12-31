// The survey form on the documentation site, in a real browser: what a reader sees and does. Build the site first
// (see site.spec.mjs).
import { test, expect } from "@playwright/test";
import { collectErrors, openPage } from "./site-page.mjs";

test("Survey: the vCenter example leaves out the datacenter step where there is none, and shows the $EventData of -OnFinish", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/survey/dependencies/");
    const form = page.locator('[data-example="which-cluster-can-take-the-new-machine"]');
    const steps = form.locator(".sd-progress-buttons__page-title");
    const press = (name) => form.getByRole("button", { name, exact: true }).click();
    await expect(steps).toHaveText(["vCenter", "Datacenter", "Machine"]);
    await form.getByText("vc-lab", { exact: true }).click();
    await press("Next");
    await expect(steps).toHaveText(["vCenter", "Machine"]);
    await expect(form.getByRole("textbox", { name: "Name" })).toBeVisible();
    await press("Back");
    await form.getByText("vc-prod", { exact: true }).click();
    await press("Next");
    await form.getByText("Hamburg", { exact: true }).click();
    await press("Next");
    await form.locator(".sd-dropdown").click();
    // the list for vc-prod and Hamburg, not the one of vc-lab
    await expect(form.getByRole("option")).toHaveText(["HAM-A"]);
    await form.getByRole("option", { name: "HAM-A" }).click();
    await form.getByRole("textbox", { name: "Name" }).fill("web01");
    await press("Create machine");
    await expect(page.locator(".psu-event")).toContainText("-OnFinish");
    expect(JSON.parse(await page.locator(".psu-event pre").textContent())).toEqual({ Context: { vcenter: "vc-prod", datacenter: "Hamburg", cluster: "HAM-A", name: "web01" } });
    expect(errors).toEqual([]);
});

test("Survey: the site's typography stays out of the form, and only pages with a form load its script", async ({ page }) => {
    const scripts = [];
    page.on("request", (request) => scripts.push(new URL(request.url()).pathname.split("/").pop()));
    await openPage(page, "/echarts/");
    expect(scripts).toContain("charts.js");
    expect(scripts).not.toContain("survey.js");
    await openPage(page, "/survey/dependencies/");
    expect(scripts).toContain("survey.js");
    // the progress bar is one row, not an indented list
    const tops = await page.locator(".sd-progress-buttons__button").evaluateAll((all) => all.map((b) => Math.round(b.getBoundingClientRect().top)));
    expect(tops.length).toBe(3);
    expect(new Set(tops).size).toBe(1);
    // the arrow of a select is an icon, not a picture of the page
    await openPage(page, "/survey/schema/");
    const arrow = await page.locator(".udsv .sd-editor-chevron-button svg").first().boundingBox();
    expect(arrow.height).toBeLessThanOrEqual(24);
    // an opened list belongs to the form: what -Style and -ClassName set there reaches it
    const form = page.locator(".udsv").first();
    await form.evaluate((el) => el.style.setProperty("--psu-survey-accent", "rgb(1, 2, 3)"));
    await form.locator(".sd-dropdown").first().click();
    const option = form.getByRole("option").first();
    await expect(option).toBeVisible();
    expect(await option.evaluate((el) => getComputedStyle(el).getPropertyValue("--udsv-accent"))).toContain("1, 2, 3");
});
