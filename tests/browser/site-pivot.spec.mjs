// The pivot report on the documentation site, in a real browser: what a reader sees and does. Build the site first
// (see site.spec.mjs).
import { test, expect } from "@playwright/test";
import { collectErrors, examplesRendered, openPage } from "./site-page.mjs";
import { readFileSync } from "node:fs";
import { expectChartType, openSaveAs, openViews } from "./pivot-menus.mjs";
import { CSV, dropFiles, fileOf, openDataMenu, pickFile } from "./pivot-import.mjs";
import { colorScaleCells, onWhite, resolvedColor, workbookScaleColors } from "./pivot-colors.mjs";
// the component's own link and storage format, so the tests write views exactly as the report does
// (prepare.js is no public API; a change there changes these tests with it)
import { parseView, readLinkView, writeLinkView, writeStoredView } from "../../modules/PowerShellUniversal.Component.Pivot/Components/prepare.js";

// saves the report's view under a name through the Views menu's Save as level (pivot-menus.mjs)
async function saveView(report, name) {
    const menu = await openViews(report);
    await openSaveAs(menu);
    await menu.locator("[data-testid=saved-view-name]").fill(name);
    await menu.locator("[data-testid=saved-view-name]").press("Enter");
}

test("Pivot: the report holds the DataTable, follows the switch and shows the $EventData of a save", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/pivot/");
    const example = page.locator('[data-example="pivot-report-from-a-datatable"]');
    const report = example.locator(".pk-root");
    // 1200 rows: the grand total of the count
    await expect(report.getByRole("tabpanel", { name: "Table" })).toContainText("1,200");
    const theme = await report.getAttribute("data-pk-theme");
    await page.locator("[data-md-component=palette] label:visible").first().click();
    await expect(report).not.toHaveAttribute("data-pk-theme", theme);
    await saveView(report, "Mine");
    await expect(page.locator(".psu-event")).toContainText("-OnSaveTemplate");
    await expect(page.locator(".psu-event")).toContainText('"name": "Mine"');
    await expect(report.locator(".pk-toast-dock")).toContainText("saved");
    expect(errors).toEqual([]);
});

test("Pivot: the one-line example gets the API's rows; a click on a field puts it into Rows", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/pivot/");
    const report = page.locator('[data-example="pivot-report-from-a-web-api"] .pk-root');
    // the snapshot of https://endoflife.date/api/python.json: one row per release cycle
    await report.locator(".pk-field[data-field=cycle] .pk-field-name").click();
    await expect(report.getByRole("tabpanel", { name: "Table" })).toContainText("3.14");
    expect(errors).toEqual([]);
});

test("Pivot: the start view, field labels and both templates of the medium example", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/pivot/");
    const report = page.locator('[data-example="start-view-field-names-and-templates"] .pk-root');
    await expect(report.getByRole("tabpanel", { name: "Table" })).toContainText("End of life (year)");
    // -FieldDefaults labels in the field list
    await expect(report.locator(".pk-field-list")).toContainText("Release cycle");
    await expect(report.locator(".pk-field-list")).toContainText("Latest version");
    const menu = await openViews(report);
    await expect(menu).toContainText("End of life per year and product");
    await expect(menu).toContainText("Releases per year");
    expect(errors).toEqual([]);
});

test("Pivot: in the app example a saved view is listed under My views, its $EventData shows, and the admin panel is there", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/pivot/");
    const example = page.locator('[data-example="a-report-app-with-loading-views-per-reader-and-roles"]');
    const report = example.locator(".pk-root");
    await expect(report.getByRole("tabpanel", { name: "Table" })).toContainText("windows-server");
    // the reader has the role of -AdminRole
    const admin = example.locator("[data-testid=pivot-admin]");
    await admin.locator("summary").click();
    // the example's two shipped views, then the saved one too
    await expect(admin).toContainText("2 templates, store: File");
    await saveView(report, "Mine");
    await expect(admin).toContainText("3 templates, store: File");
    // the store's own event handler, registered by the module
    await expect(page.locator('[data-example="a-report-app-with-loading-views-per-reader-and-roles"] + .psu-event')).toContainText("-OnSaveTemplate");
    const menu = await openViews(report);
    await expect(menu).toContainText("My views");
    await expect(menu).toContainText("Mine");
    expect(errors).toEqual([]);
});

test("Pivot: menus open inside the report's shadow root, styled, never on the page's body", async ({ page }) => {
    await openPage(page, "/pivot/templates/");
    const example = page.locator('[data-example="shared-views-and-my-views"]');
    await openViews(example.locator(".pk-root"));
    const state = await example.evaluate((el) => {
        const popover = el.shadowRoot && el.shadowRoot.querySelector(".pk-popover");
        return {
            inShadow: Boolean(popover),
            // pivotkit's own stylesheet reached it: a popover is positioned fixed over the report
            position: popover ? getComputedStyle(popover).position : null,
            onBody: document.querySelectorAll("body > .pk-popover").length
        };
    });
    expect(state).toEqual({ inShadow: true, position: "fixed", onBody: 0 });
});

// -Height 860px: above pivotkit's compact height, also in the narrow layout of the site's column
// (820 px), so without -Zones the zones of this report start open
test("Pivot: -Zones Folded starts the zones folded in a report tall enough for them; the view's chart settings reach the chart", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/pivot/views/");
    const report = page.locator('[data-example="chart-settings-in-a-view"] .pk-root');
    expect((await report.boundingBox()).height).toBeGreaterThanOrEqual(820);
    const fold = report.locator("[data-testid=layout-summary]");
    await expect(fold).toHaveAttribute("aria-expanded", "false");
    await expect(report.getByRole("region", { name: "Columns" })).toBeHidden();
    // the reader can still open them
    await fold.click();
    await expect(fold).toHaveAttribute("aria-expanded", "true");
    await expect(report.getByRole("region", { name: "Columns" })).toContainText("Team");
    // the start view opens the chart as stacked bars with the average as a reference line
    await expect(report.locator("[data-testid=pivot-chart] canvas")).toBeVisible();
    await expectChartType(report, "stacked");
    await expect(report.locator("[data-testid=chart-summary]")).toContainText("Reference lines:");
    // pivotkit 0.9's high and low points (chart.referenceLines.extremes) are known, not left out
    await expect(report.getByText("could not be used")).toHaveCount(0);
    expect(errors).toEqual([]);
});

test("Pivot: -ColorMap colours the series by name, in light and dark", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/pivot/themes/");
    const report = page.locator('[data-example="a-fixed-colour-per-result"] .pk-root');
    const canvas = report.locator("[data-testid=pivot-chart] canvas").first();
    // the pixels of the drawn chart that have exactly this colour
    const drawn = (colour) => canvas.evaluate((node, [r, g, b]) => {
        const { data } = node.getContext("2d").getImageData(0, 0, node.width, node.height);
        let count = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i] === r && data[i + 1] === g && data[i + 2] === b) count++;
        return count;
    }, [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)));
    for (const [mode, colours] of [["light", ["#c62828", "#d97d00", "#157554"]], ["dark", ["#e53935", "#fb8c00", "#31bf6a"]]]) {
        if (await report.getAttribute("data-pk-theme") !== mode) await page.locator("[data-md-component=palette] label:visible").first().click();
        await expect(report).toHaveAttribute("data-pk-theme", mode);
        for (const colour of colours) await expect.poll(() => drawn(colour), `${mode}: ${colour}`).toBeGreaterThan(500);
    }
    expect(errors).toEqual([]);
});

test("Pivot: a start view with bars and lines reaches the chart (pivotkit 0.9)", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/pivot/views/");
    const report = page.locator('[data-example="bars-and-lines"] .pk-root');
    await expect(report.locator("[data-testid=pivot-chart] canvas")).toBeVisible();
    // the text for screen readers names the type drawn: a pivotkit that does not know combo draws bars
    await expect(report.locator("[data-testid=chart-summary]")).toContainText("Bars and lines:");
    // nothing of the view was left out
    await expect(report.getByText("could not be used")).toHaveCount(0);
    expect(errors).toEqual([]);
});

test("Pivot: shared views and my views; a reader with -AdminRole publishes and the page shows the $EventData", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/pivot/templates/");
    const report = page.locator('[data-example="shared-views-and-my-views"] .pk-root');
    await expect(report.getByRole("tabpanel", { name: "Table" })).toContainText("400");
    const menu = await openViews(report);
    await expect(menu).toContainText("Shared views");
    await expect(menu).toContainText("Lead time per priority");
    await expect(menu).toContainText("My views");
    await expect(menu).toContainText("My priorities");
    // Publish next to the entry asks in a level of the menu
    await menu.locator("[data-testid='publish-view-My priorities']").click();
    await menu.locator("[data-testid=confirm-publish]").click();
    await expect(page.locator(".psu-event")).toContainText("-OnPublishTemplate");
    await expect(page.locator(".psu-event")).toContainText('"name": "My priorities"');
    await expect(report.locator(".pk-toast-dock")).toContainText("published");
    expect(errors).toEqual([]);
});

// a CSV of `rows` records under a header, as a reader's export
const csvOf = (rows) => `Id,Team\n${Array.from({ length: rows }, (_, i) => `${i + 1},Team ${i % 3}`).join("\n")}\n`;

test("Pivot: -ImportLimit refuses a file over its rows or bytes, loads one at the limit, and leaves the app's data alone", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/pivot/import/");
    const report = page.locator('[data-example="readers-files-with-smaller-limits"] .pk-root');
    // the app's 300 rows, more than -ImportLimit rows = 200: the app's data keeps pivotkit's limits
    await expect(report.getByRole("tabpanel", { name: "Table" })).toContainText("300");
    await expect(report.getByText("300 rows", { exact: true })).toBeVisible();
    const dialog = page.getByTestId("import-dialog");
    // pivotkit reads an error to screen readers from an alert of its own and shows it as a note
    // with a Close button beside it
    const alert = report.getByRole("alert");
    const note = report.locator(".pk-toast.pk-error");

    // one row over -ImportLimit rows = 200: refused with a message that names the limit, the app's
    // data stays. The refused files are dropped and only the file at the limit is picked: in Firefox
    // under load, Playwright now and then gets no file chooser for a later pick on the same page
    // (#358). pivotkit checks a picked and a dropped file in one function (startFiles), so the drop
    // tests the same refusal. Go back to picks once Playwright opens every chooser
    await dropFiles(page, report.getByTestId("pivot-table"), [fileOf("over.csv", CSV, csvOf(201))]);
    await expect(note).toHaveText("over.csv could not be loaded: it has more than 200 rows (limits.rows): load a smaller extract of it, or ask the people who run this application to raise it");
    await expect(alert).toContainText("more than 200 rows (limits.rows)");
    await expect(dialog).toHaveCount(0);
    await expect(report.getByRole("tabpanel", { name: "Table" })).toContainText("300");
    await note.getByRole("button", { name: "Close" }).click();
    await expect(note).toHaveCount(0);

    // a file over -ImportLimit fileBytes = 1MB (1,048,576 bytes), whatever its rows
    await dropFiles(page, report.getByTestId("pivot-table"), [fileOf("large.csv", CSV, `Id,Text\n1,${"x".repeat(1024 * 1024)}\n`)]);
    await expect(note).toHaveText("large.csv could not be loaded: it has more than 1,048,576 bytes (limits.fileBytes): load a smaller extract of it, or ask the people who run this application to raise it");
    await expect(alert).toContainText("more than 1,048,576 bytes (limits.fileBytes)");
    await expect(dialog).toHaveCount(0);
    await expect(report.getByRole("tabpanel", { name: "Table" })).toContainText("300");
    await note.getByRole("button", { name: "Close" }).click();

    // exactly 200 rows load: the limit is the one set, not a lower one
    await pickFile(report, fileOf("at-limit.csv", CSV, csvOf(200)));
    await expect(dialog.getByTestId("import-meta")).toContainText("200 rows");
    await dialog.getByTestId("import-apply").click();
    await expect(report.getByTestId("source-line")).toContainText("at-limit.csv");
    // the row count under the result: every row of the file
    await expect(report.getByText("200 rows", { exact: true })).toBeVisible();
    // Back to original data: the app's 300 rows again, not capped by the file's limits
    await openDataMenu(report);
    await page.getByTestId("back-to-original").click();
    await expect(report.getByTestId("source-line")).toHaveCount(0);
    await expect(report.getByText("300 rows", { exact: true })).toBeVisible();
    expect(errors).toEqual([]);
});

test("Pivot: -NoUnchangedCsv leaves one CSV entry in Export, the one guarded against formulas", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/pivot/readers/");
    const report = page.locator('[data-example="csv-for-excel-only"] .pk-root');
    await report.locator("[data-testid=export]").click();
    await expect(page.locator("[data-testid=export-csv]")).toHaveText(/^CSV \(\.csv\)/);
    // neither a second entry nor a level that could hold one
    await expect(page.locator("[data-testid=export-csv-unchanged], [data-testid=topic-csv]")).toHaveCount(0);
    const [csv] = await Promise.all([page.waitForEvent("download"), page.locator("[data-testid=export-csv]").click()]);
    const text = readFileSync(await csv.path(), "utf8");
    expect(text).toContain("'=1+1");
    expect(text).toContain("'@anna");
    expect(errors).toEqual([]);
});

test("Pivot: -ExportData offers Source data with the columns of -ExportDataColumn only, also in the drill-down's files; the report still shows every column", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/pivot/readers/");
    const report = page.locator('[data-example="source-data-for-readers"] .pk-root');
    const table = report.getByRole("tabpanel", { name: "Table" });
    await expect(table).toContainText("250");
    const text = async (download) => readFileSync(await download.path(), "utf8").replace(/^\uFEFF/, "");
    // removed with Select-Object: nowhere; narrowed with -ExportDataColumn: still in the field list
    await expect(report.locator(".pk-field-list")).toContainText("Lead hours");
    await expect(report.locator(".pk-field-list")).not.toContainText("Customer");

    // Export, Source data: every row, the named columns in their order; its explanation names them.
    // Its entries stand one level down, under All rows
    const openSourceData = async () => {
        await report.locator("[data-testid=export]").click();
        await page.getByTestId("topic-data").click();
    };
    await openSourceData();
    await page.locator("[data-testid=setting-info-exportDataCsv]").click();
    await expect(page.getByText("with these columns only: Ticket, Team.").filter({ visible: true })).toBeVisible();
    // the same button closes the explanation again
    await page.locator("[data-testid=setting-info-exportDataCsv]").click();
    const [csv] = await Promise.all([page.waitForEvent("download"), page.locator("[data-testid=export-data-csv]").click()]);
    const lines = (await text(csv)).trim().split(/\r?\n/);
    expect(lines[0]).toBe("Ticket,Team");
    expect(lines).toHaveLength(251);
    // the same rows unchanged, for other programs: a file of its own
    await openSourceData();
    const [unchanged] = await Promise.all([page.waitForEvent("download"), page.locator("[data-testid=export-data-csv-unchanged]").click()]);
    expect(unchanged.suggestedFilename()).toMatch(/-data-unchanged\.csv$/);
    expect((await text(unchanged)).trim().split(/\r?\n/)).toHaveLength(251);
    await openSourceData();
    const [json] = await Promise.all([page.waitForEvent("download"), page.locator("[data-testid=export-data-json]").click()]);
    const rows = JSON.parse(await text(json));
    expect(rows).toHaveLength(250);
    expect(Object.keys(rows[0])).toEqual(["Ticket", "Team"]);

    // the drill-down panel shows every column; its file keeps to the named ones
    await table.getByRole("cell").filter({ hasText: /^\d+$/ }).first().click();
    const panel = page.locator("[data-testid=drill-panel]");
    await expect(panel).toBeVisible();
    await expect(panel).toContainText("Lead hours");
    await panel.getByRole("button", { name: "Export" }).click();
    const [drill] = await Promise.all([page.waitForEvent("download"), page.locator("[data-testid=drill-csv]").click()]);
    expect((await text(drill)).split(/\r?\n/)[0]).toBe("Ticket,Team");
    expect(errors).toEqual([]);
});

test("Pivot: a colour scale without colours runs over the heatmap's blues in both themes; a dark page exports the light colours of the documented stylesheet (#107)", async ({ page }) => {
    const errors = collectErrors(page);
    // the DataTable example with a colour scale on the count, as a reader adds it (no colours of its own)
    const view = { rows: ["Team"], cols: ["Priority"], values: [{ field: "Ticket", agg: "count", conditional: { type: "colorScale" } }] };
    await openPage(page, `/pivot/${writeLinkView("", "pivot-datatable", view)}`);
    const example = page.locator('[data-example="pivot-report-from-a-datatable"]');
    const report = example.locator(".pk-root");
    const table = report.getByRole("tabpanel", { name: "Table" });
    await expect(table).toContainText("1,200");

    const scaleCells = () => colorScaleCells(table);
    for (const mode of ["light", "dark"]) {
        if ((await page.locator("html").getAttribute("data-theme")) !== mode) {
            await page.locator("[data-md-component=palette] label:visible").first().click();
        }
        await expect(report).toHaveAttribute("data-pk-theme", mode);
        const tokens = await report.evaluate((root) => Object.fromEntries(["--pk-heat-low", "--pk-heat-high"].map((n) => [n, getComputedStyle(root).getPropertyValue(n).trim()])));
        const cells = await scaleCells();
        // 4 teams x 4 priorities
        expect(cells.count).toBe(16);
        expect(cells.painted).toBe(true);
        expect(await resolvedColor(report, cells.high), `${mode}: the highest count in the heatmap's strong blue`).toBe(await resolvedColor(report, tokens["--pk-heat-high"]));
        expect(await resolvedColor(report, cells.low), `${mode}: the lowest count in the heatmap's light colour`).toBe(await resolvedColor(report, tokens["--pk-heat-low"]));
    }

    // the dark page exports the light theme's colours: PSU's heat colours, not red, not the dark ones
    const exportScale = async () => {
        await report.locator("[data-testid=export]").click();
        const [download] = await Promise.all([page.waitForEvent("download"), page.locator("[data-testid=export-xlsx]").click()]);
        return workbookScaleColors(download);
    };
    expect(await exportScale()).toEqual(["#e6eff8", "#1771be"].map(onWhite));

    // a corporate stylesheet as docs/pivot/themes.md writes it: the light values reach the workbook
    // from the dark page; the same values on the page's data-theme alone would put the dark ones there
    const corporate = (selectors) => `${selectors.light} { --psu-pivot-heat-low: #e6eef7; --psu-pivot-heat-high: #003b6f; } ${selectors.dark} { --psu-pivot-heat-low: #1a2533; --psu-pivot-heat-high: #6fa8dc; }`;
    const addStyle = (css) => example.evaluate((el, text) => {
        // the page's root for :root, the example's shadow root for the report's own theme (in PSU one stylesheet does both)
        for (const host of [document.head, el.shadowRoot]) {
            const style = document.createElement("style");
            style.className = "test-corporate";
            style.textContent = text;
            host.appendChild(style);
        }
    }, css);
    const removeStyle = () => example.evaluate((el) => [...document.querySelectorAll(".test-corporate"), ...el.shadowRoot.querySelectorAll(".test-corporate")].forEach((s) => s.remove()));
    const documented = { light: ':root, .ud-pivot-report [data-pk-theme="light"]', dark: ':root[data-theme="dark"], .ud-pivot-report [data-pk-theme="dark"]' };
    expect(readFileSync(new URL("../../docs/pivot/themes.md", import.meta.url), "utf8")).toContain(':root[data-theme="dark"],\n.ud-pivot-report [data-pk-theme="dark"] {');
    await addStyle(corporate(documented));
    // on screen the dark values
    expect(await resolvedColor(report, (await scaleCells()).high)).toBe(await resolvedColor(report, "#6fa8dc"));
    expect(await exportScale()).toEqual(["#e6eef7", "#003b6f"].map(onWhite));
    await removeStyle();
    await addStyle(corporate({ light: ":root", dark: ':root[data-theme="dark"]' }));
    expect(await exportScale(), "the page's attribute alone: the dark colours land in the file").toEqual(["#1a2533", "#6fa8dc"].map(onWhite));
    expect(errors).toEqual([]);
});

test("Pivot: the placeholder shows the report's skeleton, tells screen readers it is loading and follows the switch", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/pivot/data/");
    const root = page.locator('[data-example="placeholder-while-the-data-loads"] .pk-root');
    await expect(root.getByRole("status")).toContainText("Loading the report");
    // pivotkit's own skeleton: field list, toolbar, four zones
    await expect(root.locator(".pk-skel-panel")).toHaveCount(1);
    await expect(root.locator(".pk-skel-zone")).toHaveCount(4);
    const box = await root.boundingBox();
    expect(Math.round(box.height)).toBe(420);
    const theme = await root.getAttribute("data-pk-theme");
    await page.locator("[data-md-component=palette] label:visible").first().click();
    await expect(root).not.toHaveAttribute("data-pk-theme", theme);
    expect(errors).toEqual([]);
});

test.describe("for readers who asked for reduced motion", () => {
    test.use({ reducedMotion: "reduce" });

    test("Pivot: the placeholder keeps still", async ({ page }) => {
        await openPage(page, "/pivot/data/");
        const bone = page.locator('[data-example="placeholder-while-the-data-loads"] .pk-skel').first();
        // pivotkit's rule for reduced motion: one run of a millisecond, then still
        const style = await bone.evaluate((el) => ({ duration: getComputedStyle(el).animationDuration, count: getComputedStyle(el).animationIterationCount }));
        expect(parseFloat(style.duration)).toBeLessThanOrEqual(0.001);
        expect(style.count).toBe("1");
    });
});

// links as pivotkit's create_link (MCP, REST /views/link) makes them for a source whose link is this
// page and whose linkKey is the report's -Id (bare: without linkKey; other: made for the data
// "costs"); tests/js/pivot-links.test.js checks that create_link still writes exactly these
const links = JSON.parse(readFileSync(new URL("fixtures/pivot-links.json", import.meta.url), "utf8"));

const linkPath = (address) => { const url = new URL(address); return url.pathname + url.hash; };

test("Pivot: a create_link link opens its view, the address bar then holds the report's own entry, and a reload keeps it (#116)", async ({ page }) => {
    const errors = collectErrors(page);
    expect(links.keyed).toMatch(/#pivot-pivot-datatable=1\./);
    await openPage(page, linkPath(links.keyed));
    const report = page.locator('[data-example="pivot-report-from-a-datatable"] .pk-root');
    const table = report.getByRole("tabpanel", { name: "Table" });
    // the link's layout: priorities on the rows, no teams on the columns
    await expect(table).toContainText("P4");
    await expect(table).not.toContainText("Service Desk");
    await expect.poll(() => page.evaluate(() => location.hash)).not.toContain("=1.");
    expect(await page.evaluate(() => location.hash)).toMatch(/^#pivot-pivot-datatable=[A-Za-z0-9_-]+$/);
    await page.reload();
    await examplesRendered(page);
    await expect(table).toContainText("P4");
    await expect(table).not.toContainText("Service Desk");
    expect(errors).toEqual([]);
});

test("Pivot: a link without linkKey opens in the report of its data and leaves the address (#116)", async ({ page }) => {
    const errors = collectErrors(page);
    expect(links.bare).toMatch(/#pivot=1\./);
    await openPage(page, linkPath(links.bare));
    const report = page.locator('[data-example="pivot-report-from-a-datatable"] .pk-root');
    const table = report.getByRole("tabpanel", { name: "Table" });
    await expect(table).toContainText("P4");
    await expect(table).not.toContainText("Service Desk");
    await expect.poll(() => page.evaluate(() => location.hash)).not.toContain("pivot=1.");
    expect(errors).toEqual([]);
});

test("Pivot: a create_link link made for other data is not loaded; the report keeps its -View and says why (#116)", async ({ page }) => {
    const errors = collectErrors(page);
    const warnings = [];
    page.on("console", (m) => m.type() === "warning" && warnings.push(m.text()));
    await openPage(page, linkPath(links.other));
    const table = page.locator('[data-example="pivot-report-from-a-datatable"] .pk-root').getByRole("tabpanel", { name: "Table" });
    await expect(table).toContainText("1,200");
    // -View: teams on the rows
    await expect(table).toContainText("Service Desk");
    await expect.poll(() => warnings.join("\n")).toContain('made for other data ("costs"');
    expect(errors).toEqual([]);
});

test("Pivot: the tab's own view with 60 filters stays whole after a reload; only views from a link get the cap of 50 (#105)", async ({ page }) => {
    const errors = collectErrors(page);
    // the DataTable example's -View, as the report gets it, and a view of the tab's own with 60 filters
    const examples = JSON.parse(readFileSync(new URL("../../site/assets/charts/examples.json", import.meta.url), "utf8"));
    const serverKey = JSON.stringify(parseView(examples["pivot-report-from-a-datatable"].props.view) ?? null);
    const filters = Array.from({ length: 60 }, (_, i) => ({ field: "Ticket", type: "compare", op: "!=", value: 100000 + i }));
    const view = { version: 2, rows: ["Team"], values: [{ field: "Ticket", agg: "count" }], filters };
    // what the tab wrote before: sessionStorage and the address bar, as the report writes them
    const items = new Map();
    const storage = { getItem: (k) => (items.has(k) ? items.get(k) : null), setItem: (k, v) => items.set(k, String(v)), removeItem: (k) => items.delete(k) };
    expect(writeStoredView(storage, "/pivot/#pivot-datatable", serverKey, view)).toBe(true);
    await page.addInitScript((entries) => { for (const [k, v] of entries) sessionStorage.setItem(k, v); }, [...items]);
    await openPage(page, "/pivot/" + writeLinkView("", "pivot-datatable", view));
    const report = page.locator('[data-example="pivot-report-from-a-datatable"] .pk-root');
    await expect(report.getByRole("tabpanel", { name: "Table" })).toContainText("1,200");
    const shown = async () => readLinkView(await page.evaluate(() => location.hash), "pivot-datatable")?.filters?.length;
    await expect.poll(shown).toBe(60);

    // the same address in a new tab (no stored view): a link from outside, 50 filters
    const other = await page.context().newPage();
    await openPage(other, "/pivot/" + writeLinkView("", "pivot-datatable", view));
    await other.evaluate(() => sessionStorage.clear());
    await other.reload();
    await examplesRendered(other);
    await expect(other.locator('[data-example="pivot-report-from-a-datatable"] .pk-root').getByRole("tabpanel", { name: "Table" })).toContainText("1,200");
    await expect.poll(async () => readLinkView(await other.evaluate(() => location.hash), "pivot-datatable")?.filters?.length).toBe(50);
    expect(errors).toEqual([]);
});
