// Fills the forms of the survey showcase as a reader does; used by psu-survey-demo.spec.mjs and
// docs/site/screenshots.mjs.
import { expect } from "@playwright/test";

/** Types into the text field with this label; `index` is the entry in a repeating group. */
export const answer = (form, label, value, index = 0) =>
    form.getByRole("textbox", { name: label }).or(form.getByRole("spinbutton", { name: label })).nth(index).fill(value);

/**
 * Chooses an option of the list with this label. A list that loads again, or a field that appears beside it,
 * closes the open list; a script clicks fast enough to meet that, so it opens the list again as a reader would.
 */
export async function choose(form, label, option, index = 0) {
    const item = form.page().getByRole("option", { name: option });
    await expect(async () => {
        // SurveyJS lays the shown answer over the input, so the click lands on what the reader sees there
        if (!(await item.isVisible())) await form.getByRole("combobox", { name: label }).nth(index).click({ force: true });
        await item.click({ timeout: 1000 });
    }).toPass({ timeout: 15000 });
}

export const next = (form) => form.getByRole("button", { name: "Next", exact: true }).click();

/** The first step of the server request. */
export async function purpose(form) {
    await form.getByText("Test", { exact: true }).click();
    await answer(form, "Owner", "team@example.com");
    await next(form);
}

/** The server request up to its step Storage, or to the machine when PowerShell refuses the name. */
export async function onDisks(form, { name = "srv-app07" } = {}) {
    await purpose(form);
    await form.getByText("Berlin (two datacenters)").click();
    await choose(form, "Operating system", "Windows Server 2025");
    await next(form);
    await form.getByText("Berlin East", { exact: true }).click();
    await next(form);
    await choose(form, "Cluster", "BE-GEN-01");
    await answer(form, "Server name", name);
    await next(form);
}

/** The server request on its step vCenter with the lab chosen, whose empty list of datacenters hides that step. */
export async function labChosen(form) {
    await purpose(form);
    await form.getByText("Lab (no datacenters)").click();
    await expect(form.getByRole("tab", { name: "Datacenter" })).toHaveCount(0);
    await choose(form, "Operating system", "Debian 13");
}

/** The field with this label in one entry of the server order; the first entry is 0. */
export const inServer = (form, index) => form.locator("[data-name=servers] .sd-paneldynamic__panel-wrapper").nth(index);

/** Fills in one server of the order; `window` only for Production. */
export async function orderServer(form, index, { name, environment, size, window }) {
    const server = inServer(form, index);
    await answer(server, "Server name", name);
    await server.getByText(environment, { exact: true }).click();
    await choose(server, "Size", size);
    if (window) await choose(server, "Maintenance window", window);
}

/** A server order with two servers, one of them for Production. */
export async function twoServers(form, { second = "srv-app08" } = {}) {
    await answer(form, "Owner of all servers", "team@example.com");
    await orderServer(form, 0, { name: "srv-app07", environment: "Test", size: /^Small/ });
    await form.getByRole("button", { name: "Add a server" }).click();
    await orderServer(form, 1, { name: second, environment: "Production", size: /^Extra large/, window: "Sunday morning" });
}

/** The first step of the onboarding form for an external colleague, whose two fields show only then. */
export async function externalPerson(form) {
    await answer(form, "Full name", "Robin Example");
    await answer(form, "First day", "2027-02-01");
    await form.getByText("External", { exact: true }).click();
    await answer(form, "Company", "Example Ltd");
    await answer(form, "Contract ends", "2027-12-31");
}

/** The first step of the incident review with a severity that asks one more question. */
export async function severeIncident(form) {
    await choose(form, "Which service was affected?", "Webshop");
    await form.getByText("4", { exact: true }).click();
    await form.getByRole("textbox", { name: /^Which customers/ }).fill("All shops, by mail at 09:20.");
}

/** Opens the closed panel with the code of the page and returns the blocks of code in it. */
export async function openCode(page) {
    const panel = page.getByRole("button", { name: "Code of this example" });
    await expect(panel).toHaveAttribute("aria-expanded", "false");
    await panel.click();
    const code = page.locator("pre code");
    await expect(code.first()).toBeVisible();
    return code;
}

/** The whole incident review up to and with its last button. */
export async function reviewIncident(form) {
    await severeIncident(form);
    await next(form);
    const cells = form.getByRole("table").getByRole("textbox");
    await form.getByRole("button", { name: "Add an entry" }).click();
    // SurveyJS moves the focus to the new row a moment after the click; text typed before that can be lost
    await expect(cells.nth(2)).toBeFocused();
    for (const [index, value] of ["09:10", "Alert", "09:40", "Rollback"].entries()) await cells.nth(index).fill(value);
    await next(form);
    await expect(form.getByText("A tested rollback")).toBeVisible();
    await form.getByRole("textbox", { name: "What do we change?" }).fill("Test the rollback every month.");
    await form.getByRole("button", { name: "Save review" }).click();
}
