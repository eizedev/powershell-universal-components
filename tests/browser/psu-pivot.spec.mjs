// Optional: the showcase app of the pivot module on a PSU instance, in all three browsers. Runs only
// when PSU_PIVOT_URL points at the app (e.g. PSU_PIVOT_URL=https://psu.example.com/pivot-report npx
// playwright test psu-pivot); skipped in CI. The app is modules/PowerShellUniversal.Component.Pivot/
// examples/showcase.ps1. The template test saves and deletes a template of the anonymous user.
import { test, expect } from "@playwright/test";
import { collectPageErrors } from "./page-errors.mjs";
import { chipMenu, expectChartType, openSaveAs, openShare, openViews } from "./pivot-menus.mjs";
import { assetsXlsx, CSV, dropFiles, fieldNames, fileOf, IMPORT_WORKER_URL, openDataMenu, pickFile, preview, TICKETS_CSV, watchWorkerMessages, XLSX } from "./pivot-import.mjs";
import { colorScaleCells, onWhite, resolvedColor, workbookScaleColors } from "./pivot-colors.mjs";
// the component's own link and storage format, so the tests write views exactly as the report does
// (prepare.js is no public API; a change there changes these tests with it)
import { writeLinkView } from "../../modules/PowerShellUniversal.Component.Pivot/Components/prepare.js";

const base = (process.env.PSU_PIVOT_URL || "").replace(/\/$/, "");
// the report itself, never the placeholder the Tickets page shows while its data loads
const REPORT = ".ud-pivot-report:not(.ud-pivot-placeholder) .pk-root";

async function open(page, path) {
    const errors = collectPageErrors(page, test.info());
    await page.goto(`${base}/${path}`);
    // the report itself, not the placeholder the Tickets page shows while the data loads
    await expect(page.locator(REPORT).first()).toBeVisible({ timeout: 30000 });
    await expect(page.locator(".ud-pivot-placeholder")).toHaveCount(0);
    return errors;
}

// PSU's own light/dark switch in the app bar
async function setTheme(page, mode) {
    // clicked again only while the mode is still the other one: a click within a moment of a field's
    // drop can be taken by dnd-kit still settling it
    await expect(async () => {
        if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== mode) {
            await page.locator("header .MuiSwitch-input").click();
        }
        await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme), { timeout: 2000 }).toBe(mode);
    }).toPass({ timeout: 15000 });
}

// Reset in the toolbar's Start over menu, or where the toolbar has no room for Start over (WebKit's
// wider font, a narrow window) in the level Start over's row opens in More; close leaves either menu
// (from that level, Escape goes back to More first)
async function resetButton(report) {
    const page = report.page();
    const startOver = report.locator("[data-testid=start-over]");
    if (await startOver.isVisible()) {
        await startOver.click();
        return { button: page.locator("[data-testid=reset]"), close: () => page.keyboard.press("Escape") };
    }
    await report.locator("[data-testid=more]").click();
    await page.locator("[data-testid=more-start-over]").click();
    const close = async () => {
        await page.keyboard.press("Escape");
        await expect(page.locator("[data-testid=more-start-over]")).toBeFocused();
        await page.keyboard.press("Escape");
    };
    return { button: page.locator("[data-testid=reset]"), close };
}

async function reset(report) {
    await (await resetButton(report)).button.click();
}

// the help "How do I…?" of the page's first report: its button (or "?" on a narrow toolbar), its list
async function openHelp(page) {
    await page.locator(REPORT).first().getByRole("button", { name: /^(How do I…\?|Wie geht …\?)$/ }).click();
    const panel = page.locator("[data-testid=help-panel]");
    await expect(panel.locator("[data-testid=help-list]")).toBeVisible();
    return panel;
}

// runs fn with the app in German: the Tickets page's language select sets it for the session
// (Sync-UDElement rebuilds the report on the server); English again afterwards, also when fn fails
async function inGerman(page, fn) {
    const language = async (option, columns) => {
        await page.goto(`${base}/tickets`);
        await page.getByRole("combobox", { name: "Language" }).click();
        await page.getByRole("option", { name: option }).click();
        await expect(page.locator(REPORT).getByRole("region", { name: columns })).toBeVisible({ timeout: 30000 });
    };
    await language("Deutsch", "Spalten");
    try {
        await fn();
    } finally {
        await language("English", "Columns");
    }
}

// the Views menu, its levels and the chip menus: tests/browser/pivot-menus.mjs

// the fields on a zone (rows, cols, values, filters), by their chips
const chipsIn = (report, zone) => report.locator(`[data-zone=${zone}] [data-testid^=chip-menu-]`).evaluateAll((els) => els.map((e) => e.dataset.testid.replace(/^chip-menu-/, "")));

// a field dragged from the field list onto a zone with the mouse, as a reader does (dnd-kit starts a
// drag after a few pixels of movement)
async function dragField(report, field, zone) {
    const page = report.page();
    const from = await report.getByRole("button", { name: `Drag ${field}`, exact: true }).boundingBox();
    const to = await report.getByRole("region", { name: zone }).boundingBox();
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(from.x + 30, from.y + 10, { steps: 5 });
    await page.mouse.move(to.x + to.width - 40, to.y + to.height / 2, { steps: 15 });
    await page.mouse.up();
}

// the pixels of a chart's canvas drawn in exactly this colour (#rrggbb), such as a series' bars
const chartPixels = (canvas, hex) =>
    canvas.evaluate((c, rgb) => {
        const data = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < data.length; i += 4) if (data[i] === rgb[0] && data[i + 1] === rgb[1] && data[i + 2] === rgb[2]) n++;
        return n;
    }, [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));

// Reset is disabled while the report shows its start view
async function expectAtStart(report) {
    const { button, close } = await resetButton(report);
    await expect(button).toBeDisabled();
    await close();
}

test.describe("pivot showcase on PSU", () => {
    test.skip(!base, "set PSU_PIVOT_URL to the pivot showcase app to run these");

    test("renders the DataTable with typed fields and totals", async ({ page }) => {
        const errors = await open(page, "tickets");
        const report = page.locator(REPORT);
        // dates of the DataTable are dates, DBNull leaves the column typed
        await expect(report.getByRole("button", { name: /^Drag Created$/ })).toBeVisible();
        await expect(report.getByRole("button", { name: "Drag Closed" }).locator("xpath=..")).toContainText("Date");
        await expect(report.getByRole("tabpanel", { name: "Table" })).toContainText("5,000");
        await expect(page.locator(".pk-issues")).toHaveCount(0);
        expect(errors).toEqual([]);
    });

    test("the placeholder shows the report's frame while the server builds the data, where the report will be", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        // hold the report's data back for two seconds, as a slow server would
        await page.route(/\/api\/internal\/component\/element\/tickets-report/, async (route) => {
            await new Promise((resolve) => setTimeout(resolve, 2000));
            await route.continue();
        });
        await page.goto(`${base}/tickets`);
        const placeholder = page.locator(".ud-pivot-placeholder .pk-root");
        await expect(placeholder).toBeVisible({ timeout: 30000 });
        // pivotkit's own skeleton: a status screen readers hear once
        await expect(placeholder.getByRole("status")).toContainText("Loading the report");
        await expect(placeholder.locator(".pk-skel-zone")).toHaveCount(4);
        const before = await placeholder.boundingBox();
        const report = page.locator(REPORT);
        await expect(report.getByRole("tabpanel", { name: "Table" })).toContainText("5,000", { timeout: 30000 });
        await expect(placeholder).toHaveCount(0);
        // the report takes the placeholder's place and size: nothing on the page moves
        const after = await report.boundingBox();
        for (const key of ["x", "y", "width", "height"]) expect(Math.round(after[key]), key).toBe(Math.round(before[key]));
        expect(errors).toEqual([]);
    });

    test("field names, descriptions, links and orders from -Schema, -FieldDescriptions and -FieldDefaults", async ({ page }) => {
        const warnings = [];
        page.on("console", (m) => {
            if (m.type() === "warning" && /New-UDPivotReport|pivotkit/.test(m.text())) warnings.push(m.text());
        });
        const errors = await open(page, "fields");
        const report = page.locator(REPORT);
        await expect(report).toHaveAttribute("aria-label", "Tickets with field descriptions");
        // the schema's title is the name the reader sees; the data keeps the column's name
        const list = report.getByRole("complementary", { name: "Field list" });
        await expect(list.getByRole("button", { name: "Drag Support team" })).toBeVisible();
        await expect(list.getByRole("button", { name: "Drag Lead time (h)" })).toBeVisible();
        // the description of each source behind the field's "i": schema with its https link, -FieldDescriptions (SQL), -FieldDefaults
        const dialog = page.getByRole("dialog");
        const about = async (field, text, href) => {
            // found through the field search, which also searches labels and descriptions
            await list.getByRole("searchbox", { name: "Search fields" }).fill(text.slice(0, 12));
            await list.getByRole("button", { name: `About ${field}`, exact: true }).click();
            await expect(dialog).toContainText(text);
            if (href) await expect(dialog.getByRole("link", { name: "Learn more" })).toHaveAttribute("href", href);
            // closed before the next one: an open description covers the fields below it
            await page.keyboard.press("Escape");
            await expect(dialog).toHaveCount(0);
        };
        await about("Support team", "The team the ticket is assigned to.", "https://powershell-universal-components.eize.dev/pivot/fields/");
        await about("Customer", "The customer who reported the ticket.");
        await about("Priority", "P1 is the most urgent.");
        // the schema's enum orders Status on Columns: Open, Waiting, Closed (not A to Z)
        const head = await report.getByRole("tabpanel", { name: "Table" }).locator("thead").innerText();
        expect(head.indexOf("Open")).toBeLessThan(head.indexOf("Waiting"));
        expect(head.indexOf("Waiting")).toBeLessThan(head.indexOf("Closed"));
        expect(warnings).toEqual([]);
        expect(errors).toEqual([]);
    });

    test("a field dragged into Rows becomes a chip there", async ({ page }) => {
        await open(page, "tickets");
        const report = page.locator(REPORT);
        const handle = report.getByRole("button", { name: "Drag Customer" });
        const rows = report.getByRole("region", { name: "Rows" });
        const from = await handle.boundingBox();
        const to = await rows.boundingBox();
        await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
        await page.mouse.down();
        // dnd-kit starts a drag after a few pixels of movement
        await page.mouse.move(from.x + 30, from.y + 10, { steps: 5 });
        await page.mouse.move(to.x + to.width - 40, to.y + to.height / 2, { steps: 15 });
        await page.mouse.up();
        await expect(rows.getByRole("button", { name: "Customer", exact: true })).toBeVisible();
    });

    test("exports an Excel workbook with the file name of -FileName", async ({ page }) => {
        await open(page, "tickets");
        await page.locator(`${REPORT} [data-testid=export]`).click();
        const [download] = await Promise.all([page.waitForEvent("download"), page.locator("[data-testid=export-xlsx]").click()]);
        expect(download.suggestedFilename()).toBe("tickets.xlsx");
        const stream = await download.createReadStream();
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        const bytes = Buffer.concat(chunks);
        // a zip file (XLSX), not an error page
        expect(bytes.subarray(0, 2).toString()).toBe("PK");
        expect(bytes.length).toBeGreaterThan(1000);
    });

    test("a click on a value runs -OnCellClick on the server with its fields", async ({ page }) => {
        await open(page, "events");
        await page.locator(REPORT).getByRole("tabpanel", { name: "Table" }).getByRole("cell", { name: /^\d[\d,]*$/ }).first().click();
        const log = page.locator("#event-log");
        await expect(log).toContainText("OnCellClick", { timeout: 15000 });
        await expect(log).toContainText('"field":"Team"');
        await expect(log).toContainText('"field":"Priority"');
    });

    // pivotkit 0.9's view keys through a view file of -TemplatePath and PSU's props (camelCased keys):
    // fieldLabels, display "both", a colour scale's own colours and a sort by one column
    test("a view file with fieldLabels, both, a colour preset and a sort by one column opens as written", async ({ page }) => {
        const errors = await open(page, "templates");
        const report = page.locator(REPORT);
        const menu = await openViews(report);
        await menu.locator("[data-testid='saved-view-Hours to close per group (table and chart)']").click();
        await expect(report.locator("[data-testid=show-both]")).toHaveAttribute("aria-selected", "true");
        // a chip is named by what it shows
        await expect(report.locator("[data-testid=chip-menu-Group]")).toBeVisible();
        const table = report.getByRole("tabpanel").locator("table").first();
        await expect(table).toContainText("Group");
        await expect(table).toContainText("Hours to close");
        await expect(report.locator(".pk-chart canvas").first()).toBeVisible();
        // the colours of the file, blue to orange, not the theme's scale
        await expect.poll(async () => resolvedColor(report, (await colorScaleCells(table)).high)).toBe(await resolvedColor(report, "#d97d00"));
        // the rows follow P1's values, the first column, highest first (the last row is the grand total)
        const p1 = await table.evaluate((t) => [...t.querySelectorAll("tbody tr")].map((tr) => tr.querySelector("td")?.textContent.trim()));
        const teams = p1.slice(0, -1).map((v) => Number(String(v).replace(/[^\d.]/g, "")));
        expect(teams.length).toBeGreaterThan(2);
        expect(teams).toEqual([...teams].sort((a, b) => b - a));
        expect(errors).toEqual([]);
    });

    // pivotkit 0.9 (#53): a click on a bar opens its menu; -OnCellClick runs at Show the rows, not before
    test("a click on a chart point opens its menu, Show the rows runs -OnCellClick", async ({ page }) => {
        await open(page, "events");
        const report = page.locator(REPORT);
        await report.locator("[data-testid=show-chart]").click();
        const canvas = report.locator(".pk-chart canvas").first();
        await expect(canvas).toBeVisible();
        // no ECharts instance on the page: real clicks along the plot's lower part until one hits a bar
        const rows = page.getByTestId("point-rows");
        await expect(async () => {
            const box = await canvas.boundingBox();
            for (let x = 0.15; x < 0.9; x += 0.05) {
                await page.mouse.click(box.x + box.width * x, box.y + box.height * 0.8);
                // the menu waits for a second click that would make a double click
                if (await rows.waitFor({ state: "visible", timeout: 1000 }).then(() => true, () => false)) return;
            }
            throw new Error("no bar hit");
        }).toPass({ timeout: 20000 });
        const log = page.locator("#event-log");
        await expect(log).not.toContainText("OnCellClick");
        await rows.click();
        await expect(log).toContainText("OnCellClick", { timeout: 15000 });
        await expect(log).toContainText('"field":"Team"');
        await expect(page.getByTestId("drill-panel")).toBeVisible();
    });

    // the page Charts: a bar's menu filters the report (Only, Without), a treemap and a donut whose
    // smallest slices go into one slice "Other (n)"
    test("Charts: a bar's menu keeps only its item; the treemap and the donut with its Other slice draw", async ({ page }) => {
        const errors = await open(page, "charts");
        const bars = page.locator("#charts-bars .pk-root");
        const canvas = bars.locator(".pk-chart canvas").first();
        await expect(canvas).toBeVisible();
        // the bar's team (its row item) and its priority (its column item) each have Only and Without
        const only = page.getByTestId("point-only-row");
        await expect(async () => {
            const box = await canvas.boundingBox();
            for (const y of [0.8, 0.7]) {
                for (let x = 0.15; x < 0.9; x += 0.05) {
                    await page.mouse.click(box.x + box.width * x, box.y + box.height * y);
                    if (await only.waitFor({ state: "visible", timeout: 700 }).then(() => true, () => false)) return;
                }
            }
            throw new Error("no bar hit");
        }).toPass({ timeout: 20000 });
        await expect(page.getByTestId("point-rows")).toBeVisible();
        await expect(page.getByTestId("point-without-row")).toBeVisible();
        await expect(page.getByTestId("point-only-col")).toBeVisible();
        await only.click();
        // the filter on Team keeps one team: the chart's description names one category
        const described = (report) => report.locator("[data-testid=pivot-chart]").evaluate((c) => document.getElementById(c.getAttribute("aria-describedby"))?.textContent || "");
        await expect.poll(() => described(bars)).toMatch(/\b1 categor/);
        // the treemap: a tile per customer and category
        await expect.poll(() => described(page.locator("#charts-treemap .pk-root"))).toMatch(/^Treemap: .*24 categories/);
        // the donut without a legend: its smallest slices in one grey slice "Other (n)". ECharts draws on
        // a canvas, so the test finds the grey slice's pixels and hovers them: the tooltip names it
        const donut = page.locator("#charts-donut .pk-root");
        await expect.poll(() => described(donut)).toMatch(/^Donut: /);
        const donutCanvas = donut.locator("[data-testid=pivot-chart] canvas");
        await donutCanvas.scrollIntoViewIfNeeded();
        await expect(async () => {
            const spot = await donutCanvas.evaluate((c) => {
                // the slice's colour, --pk-chart-other as the browser resolves it (translucent in the light theme)
                const probe = document.createElement("span");
                probe.style.color = getComputedStyle(c).getPropertyValue("--pk-chart-other");
                c.parentElement.appendChild(probe);
                const [r0, g0, b0, a0 = 1] = getComputedStyle(probe).color.match(/[\d.]+/g).map(Number);
                probe.remove();
                const { data, width, height } = c.getContext("2d").getImageData(0, 0, c.width, c.height);
                const near = (v, w) => Math.abs(v - w) <= 3;
                const xs = [], ys = [];
                for (let y = 0; y < height; y++) {
                    for (let x = 0; x < width; x++) {
                        const i = (y * width + x) * 4;
                        if (near(data[i], r0) && near(data[i + 1], g0) && near(data[i + 2], b0) && near(data[i + 3], Math.round(a0 * 255))) { xs.push(x); ys.push(y); }
                    }
                }
                if (xs.length < 100) return null;
                // the slice's own pixel nearest to the middle of its pixels (the middle of a ring can be its hole)
                const mid = (v) => [...v].sort((p, q) => p - q)[v.length >> 1];
                const [mx, my] = [mid(xs), mid(ys)];
                let best = 0;
                for (let i = 1; i < xs.length; i++) if ((xs[i] - mx) ** 2 + (ys[i] - my) ** 2 < (xs[best] - mx) ** 2 + (ys[best] - my) ** 2) best = i;
                const scale = c.width / c.getBoundingClientRect().width;
                return { x: xs[best] / scale, y: ys[best] / scale };
            });
            expect(spot).not.toBeNull();
            const box = await donutCanvas.boundingBox();
            await page.mouse.move(box.x + spot.x, box.y + spot.y);
            await expect(donut.locator("[data-testid=pivot-chart]")).toContainText(/Other \(\d+\)/, { timeout: 2000 });
        }).toPass({ timeout: 20000 });
        expect(errors).toEqual([]);
    });

    test("a view change runs -OnViewChange with the view as JSON", async ({ page }) => {
        await open(page, "events");
        await page.locator(`${REPORT} [data-testid=swap]`).click();
        const log = page.locator("#event-log");
        await expect(log).toContainText("OnViewChange", { timeout: 15000 });
        await expect(log).toContainText('"rows":["Priority"]');
    });

    test("Get-UDElement reads the report's view: the start view, after a change and after a reload (#158)", async ({ page }) => {
        await open(page, "events");
        const read = page.getByRole("button", { name: "Read the view (Get-UDElement)" });
        const log = page.locator("#element-log");
        // every expected answer differs from the one before it (a reload starts with "Not read yet.")
        const readView = async (text) => {
            await read.click();
            await expect(log).toContainText(text, { timeout: 15000 });
        };
        await readView('"rows":["Team"]');
        await page.locator(`${REPORT} [data-testid=swap]`).click();
        await expect(page.locator(`${REPORT} [data-zone=rows]`)).toContainText("Priority");
        await readView('"rows":["Priority"]');
        // the tab restores the reader's view on a reload; the server reads that one, not -View
        await page.reload();
        await expect(page.locator(REPORT).first()).toBeVisible({ timeout: 30000 });
        await expect(page.locator(`${REPORT} [data-zone=rows]`)).toContainText("Priority");
        await readView('"rows":["Priority"]');
    });

    // -AllowImport (pivotkit#44): the reader's file next to the app's data, on the page "Your file"
    test("-AllowImport: a CSV dropped onto the report is read in the module's worker, previewed and loaded; -OnDataLoad hears of it", async ({ page }) => {
        const workerMessages = await watchWorkerMessages(page);
        const errors = await open(page, "your-file");
        const report = page.locator(REPORT);
        const tickets = await fieldNames(report);
        expect(tickets).toContain("Lead hours");
        // the worker is a file of the module, served by PSU next to the bundle (with the bundle's query)
        const workers = [];
        page.on("worker", (w) => workers.push(w.url()));
        const [script] = await Promise.all([
            page.waitForResponse(IMPORT_WORKER_URL, { timeout: 15000 }),
            dropFiles(page, report.getByTestId("pivot-table"), [fileOf("tickets.csv", CSV, TICKETS_CSV)])
        ]);
        expect(script.status(), "PSU serves the worker's file").toBe(200);
        await expect.poll(() => workers).toEqual([script.url()]);
        // and the worker, not the page, reads the file: it says it is ready, then hands back the table
        const readBy = async () => Object.entries(await workerMessages()).map(([url, types]) => [url, types.filter((t) => t !== "progress")]);
        await expect.poll(readBy, { message: "the messages of each worker, by address" }).toEqual([[script.url(), ["ready", "done"]]]);
        const dialog = page.getByRole("dialog", { name: "Load tickets.csv" });
        const p = await preview(dialog);
        expect(p.columns).toEqual(["Id", "Team", "Opened", "Hours", "Zip"]);
        expect(p.types).toEqual(["number", "string", "date", "number", "string"]);
        expect(p.rows).toHaveLength(4);
        expect(p.rows[0]).toEqual(["1,001", "Network", "2026-11-10", "1.5", "01067"]);
        await expect(dialog.locator("li[data-code='ROWS_EMPTY']")).toHaveText("1 empty row was left out.");
        // the postcode as it is, the Id as text: the preview follows the type
        await dialog.getByTestId("import-type-0").selectOption("string");
        expect((await preview(dialog)).rows.map((r) => r[0])).toEqual(["1001", "1002", "1003", "1004"]);
        await dialog.getByTestId("import-apply").click();
        await expect(dialog).toHaveCount(0);
        await expect.poll(() => fieldNames(report)).toEqual(["Id", "Team", "Opened", "Hours", "Zip"]);
        await expect(report.getByTestId("source-line")).toHaveText("tickets.csv, only in this browser");
        await expect(page.locator("#import-log")).toHaveText("OnDataLoad: load, tickets.csv, 4 rows, 5 columns", { timeout: 15000 });
        expect(errors).toEqual([]);
    });

    test("-AllowImport: the bar after a load says what was loaded, shows the fields and undoes the load", async ({ page }) => {
        const errors = await open(page, "your-file");
        const report = page.locator(REPORT);
        await pickFile(report, fileOf("tickets.csv", CSV, TICKETS_CSV));
        await page.getByTestId("import-apply").click();
        const bar = report.getByTestId("load-bar");
        await expect(bar).toContainText("tickets.csv");
        await expect(bar).toContainText("4 rows, 5 columns");
        await bar.getByTestId("load-bar-fields").click();
        await expect(report.getByTestId("field-search")).toBeFocused();
        await bar.getByTestId("load-bar-undo").click();
        await expect(bar).toHaveCount(0);
        await expect.poll(() => fieldNames(report)).toContain("Lead hours");
        await expect(page.locator("#import-log")).toHaveText("OnDataLoad: undo, the app's data, 5000 rows, 12 columns", { timeout: 15000 });
        expect(errors).toEqual([]);
    });

    test("-AllowImport: an Excel workbook picked under Data, its sheet chosen in the preview", async ({ page }) => {
        const errors = await open(page, "your-file");
        const report = page.locator(REPORT);
        await pickFile(report, fileOf("assets.xlsx", XLSX, assetsXlsx()));
        const dialog = page.getByRole("dialog", { name: "Load assets.xlsx" });
        let p = await preview(dialog);
        expect(p.columns).toEqual(["Asset", "Kind", "Bought", "Price"]);
        // the date format of the cells makes Bought a date
        expect(p.types).toEqual(["string", "string", "date", "number"]);
        expect(p.rows[0]).toEqual(["A100", "Laptop", "2025-01-01", "100"]);
        const sheet = dialog.getByTestId("import-sheet");
        await expect(sheet.locator("option")).toHaveText(["Assets", "Legend"]);
        await sheet.selectOption({ label: "Legend" });
        await expect.poll(async () => (await preview(dialog)).columns).toEqual(["Kind", "Meaning"]);
        await sheet.selectOption({ label: "Assets" });
        await expect.poll(async () => (await preview(dialog)).columns).toEqual(["Asset", "Kind", "Bought", "Price"]);
        await dialog.getByTestId("import-apply").click();
        await expect.poll(() => fieldNames(report)).toEqual(["Asset", "Kind", "Bought", "Price"]);
        await expect(report.getByTestId("source-line")).toHaveText(/^assets\.xlsx, sheet .Assets., only in this browser$/);
        await expect(page.locator("#import-log")).toHaveText("OnDataLoad: load, assets.xlsx, 30 rows, 4 columns", { timeout: 15000 });
        expect(errors).toEqual([]);
    });

    test("-AllowImport: the file's view, cells and saved views stay in the browser; Back to original data brings the tickets and their events back", async ({ page }) => {
        const errors = await open(page, "your-file");
        const report = page.locator(REPORT);
        const startUrl = page.url();
        const log = page.locator("#import-event-log");
        const csv = fileOf("tickets.csv", CSV, TICKETS_CSV);
        await dropFiles(page, report.getByTestId("pivot-table"), [csv]);
        await page.getByTestId("import-apply").click();
        await expect.poll(() => fieldNames(report)).toEqual(["Id", "Team", "Opened", "Hours", "Zip"]);
        // changes of the file's view (Hours into Values, rows and columns swapped): neither
        // -OnViewChange nor the address bar hear of them
        await dragField(report, "Hours", "Values");
        await expect.poll(() => chipsIn(report, "values")).toEqual(["Sum of Hours"]);
        // a click right after the drop can land while dnd-kit still settles the drop: clicked again
        // only while nothing is swapped yet
        await expect(async () => {
            if ((await chipsIn(report, "cols")).length === 0) await report.locator("[data-testid=swap]").click();
            expect(await chipsIn(report, "cols")).toEqual(["Team"]);
        }).toPass({ timeout: 10000 });
        // a click on a value of the file: its rows never go to the server (-OnCellClick); the
        // drill-down in the browser still opens
        await report.getByRole("tabpanel", { name: "Table" }).getByRole("cell", { name: "8.25" }).first().click();
        const drill = page.getByRole("dialog").filter({ has: page.getByRole("heading", { name: "Rows behind this value" }) });
        await expect(drill).toContainText("4 rows");
        await drill.getByRole("button", { name: "Close" }).click();
        await expect(drill).toHaveCount(0);
        // the reader's view of the file, saved: in the browser's store under the file's id, not to -OnSaveTemplate
        const name = `File view ${test.info().project.name} ${Date.now()}`;
        const menu = await openViews(report);
        await openSaveAs(menu);
        await menu.locator("[data-testid=saved-view-name]").fill(name);
        await menu.getByRole("button", { name: "Save", exact: true }).click();
        await expect(report.locator(".pk-toast-dock")).toContainText(`“${name}” saved`);
        // the server's event handlers had time to answer: they were never called
        await page.waitForTimeout(2500);
        await expect(log).toHaveText("No event yet.");
        expect(page.url()).toBe(startUrl);
        const stored = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("pivotkit:views:")).map((k) => JSON.parse(localStorage.getItem(k))).flat());
        expect(stored.find((v) => v.name === name)?.source?.id).toMatch(/^tickets\.csv#[0-9a-f]{16}$/);
        // Back to original data: the tickets with their view; the file's view is not offered for them
        await openDataMenu(report);
        await expect(page.getByTestId("data-name")).toHaveText("tickets.csv");
        await page.getByTestId("back-to-original").click();
        await expect.poll(() => fieldNames(report)).toContain("Lead hours");
        await expect(report.getByTestId("source-line")).toHaveCount(0);
        await expect(page.locator("#import-log")).toHaveText("OnDataLoad: original, the app's data, 5000 rows, 12 columns", { timeout: 15000 });
        await expect(report.getByRole("tabpanel", { name: "Table" })).toContainText("5,000");
        let views = await openViews(report);
        await expect(views.locator(`[data-testid='saved-view-${name}']`)).toHaveCount(0);
        await expect(views.locator("[data-testid='saved-view-Tickets per team and priority']")).toBeVisible();
        await page.keyboard.press("Escape");
        // the tickets' events work again: a change of their view reaches -OnViewChange
        await report.locator("[data-testid=swap]").click();
        await expect(log).toContainText("OnViewChange", { timeout: 15000 });
        await expect(log).toContainText('"rows":["Priority"]');
        // the same file again offers its saved view
        await dropFiles(page, report.getByTestId("pivot-table"), [csv]);
        await page.getByTestId("import-apply").click();
        await expect.poll(() => chipsIn(report, "values")).toEqual([]);
        views = await openViews(report);
        await views.locator(`[data-testid='saved-view-${name}']`).click();
        await expect.poll(() => chipsIn(report, "values")).toEqual(["Sum of Hours"]);
        await expect.poll(() => chipsIn(report, "cols")).toEqual(["Team"]);
        views = await openViews(report);
        await views.locator(`[data-testid='delete-view-${name}']`).click();
        await views.locator("[data-testid=confirm-delete]").click();
        expect(errors).toEqual([]);
    });

    test("-AllowImport: Undo and Redo between the file and the tickets; only the tickets' views reach -OnViewChange", async ({ page }) => {
        const errors = await open(page, "your-file");
        const report = page.locator(REPORT);
        const log = page.locator("#import-event-log");
        await dropFiles(page, report.getByTestId("pivot-table"), [fileOf("tickets.csv", CSV, TICKETS_CSV)]);
        await page.getByTestId("import-apply").click();
        await expect.poll(() => fieldNames(report)).toContain("Zip");
        await dragField(report, "Zip", "Rows");
        await expect.poll(() => chipsIn(report, "rows")).toEqual(["Team", "Zip"]);
        await openDataMenu(report);
        await page.getByTestId("back-to-original").click();
        await expect(page.locator("#import-log")).toHaveText("OnDataLoad: original, the app's data, 5000 rows, 12 columns", { timeout: 15000 });
        // the tickets' view is theirs again: -OnViewChange gets it, without a field of the file
        await expect(log).toContainText('"rows":["Team"]', { timeout: 15000 });
        // Undo: the file with its view again; Redo: the tickets. The file's view never reaches the server.
        await report.getByTestId("undo").click();
        await expect.poll(() => chipsIn(report, "rows")).toEqual(["Team", "Zip"]);
        await expect(page.locator("#import-log")).toHaveText("OnDataLoad: undo, tickets.csv, 4 rows, 5 columns", { timeout: 15000 });
        // the log shows the last event only: checked before Redo sends the tickets' view again
        await page.waitForTimeout(2500);
        await expect(log).not.toContainText("Zip");
        await report.getByTestId("redo").click();
        await expect.poll(() => chipsIn(report, "rows")).toEqual(["Team"]);
        await expect(page.locator("#import-log")).toHaveText("OnDataLoad: redo, the app's data, 5000 rows, 12 columns", { timeout: 15000 });
        await page.waitForTimeout(2500);
        await expect(log).not.toContainText("Zip");
        // a reload shows the tickets with their view (the address bar never held the file's)
        await page.reload();
        await expect(page.locator(REPORT)).toBeVisible({ timeout: 30000 });
        await expect.poll(() => chipsIn(page.locator(REPORT), "rows")).toEqual(["Team"]);
        await expect(page.locator(REPORT).getByTestId("source-line")).toHaveCount(0);
        expect(errors).toEqual([]);
    });

    test("-AllowImport: Back to original data after more files than Undo keeps shows the tickets' view, never the file's", async ({ page }) => {
        const errors = await open(page, "your-file");
        const report = page.locator(REPORT);
        const log = page.locator("#import-event-log");
        const csv = fileOf("tickets.csv", CSV, TICKETS_CSV);
        await dropFiles(page, report.getByTestId("pivot-table"), [csv]);
        await page.getByTestId("import-apply").click();
        await expect.poll(() => fieldNames(report)).toContain("Zip");
        await dragField(report, "Zip", "Rows");
        await expect.poll(() => chipsIn(report, "rows")).toEqual(["Team", "Zip"]);
        // three more loads: Undo keeps three data steps, so the tickets' step is let go
        for (let i = 2; i <= 4; i++) {
            await dropFiles(page, report.getByTestId("pivot-table"), [csv]);
            await page.getByTestId("import-apply").click();
            await expect(page.locator("#import-log")).toHaveText("OnDataLoad: load, tickets.csv, 4 rows, 5 columns", { timeout: 15000 });
        }
        await expect.poll(() => chipsIn(report, "rows")).toEqual(["Team", "Zip"]);
        await openDataMenu(report);
        await page.getByTestId("back-to-original").click();
        await expect(page.locator("#import-log")).toHaveText("OnDataLoad: original, the app's data, 5000 rows, 12 columns", { timeout: 15000 });
        // the tickets with their own view; the server hears that view, not the file's
        await expect.poll(() => chipsIn(report, "cols")).toEqual(["Priority"]);
        await expect.poll(() => chipsIn(report, "rows")).toEqual(["Team"]);
        await page.waitForTimeout(2500);
        await expect(log).not.toContainText("Zip");
        expect(new URL(page.url()).hash).not.toContain("Zip");
        expect(errors).toEqual([]);
    });

    // PSU's light/dark switch mounts the component again: pivotkit keeps the loaded file per report
    // (storageKey) in memory and restores it with its view (onDataLoad "restore"); the wrapper keeps the
    // file's view away from the server as after a load
    test("-AllowImport: the loaded file and its view stay over PSU's light/dark switch; nothing of it reaches the server", async ({ page }) => {
        const errors = await open(page, "your-file");
        await setTheme(page, "light");
        const report = page.locator(REPORT);
        const log = page.locator("#import-event-log");
        // a view of the tickets other than -View: the address bar and the tab keep it, and a new mount
        // reads it - the restored file's view must win over it
        await report.locator("[data-testid=swap]").click();
        await expect(log).toContainText('"rows":["Priority"]', { timeout: 15000 });
        const before = page.url();
        expect(new URL(before).hash).toContain("pivot-import-report=");
        await dropFiles(page, report.getByTestId("pivot-table"), [fileOf("tickets.csv", CSV, TICKETS_CSV)]);
        await page.getByTestId("import-apply").click();
        await expect.poll(() => fieldNames(report)).toContain("Zip");
        await expect.poll(() => chipsIn(report, "cols")).toEqual(["Team"]);
        await dragField(report, "Zip", "Rows");
        await expect.poll(() => chipsIn(report, "rows")).toEqual(["Zip"]);
        // a mark on the report's element: gone after the switch shows that it was mounted anew
        await report.evaluate((el) => el.setAttribute("data-test-mark", "before"));
        await setTheme(page, "dark");
        const again = page.locator(REPORT);
        await expect(again).toBeVisible({ timeout: 30000 });
        await expect(page.locator("[data-test-mark]")).toHaveCount(0);
        await expect.poll(() => fieldNames(again)).toEqual(["Id", "Team", "Opened", "Hours", "Zip"]);
        await expect(again.getByTestId("source-line")).toHaveText("tickets.csv, only in this browser");
        await expect.poll(() => chipsIn(again, "rows")).toEqual(["Zip"]);
        await expect.poll(() => chipsIn(again, "cols")).toEqual(["Team"]);
        await expect(page.locator("#import-log")).toHaveText("OnDataLoad: restore, tickets.csv, 4 rows, 5 columns", { timeout: 15000 });
        await page.waitForTimeout(2500);
        await expect(log).not.toContainText("Zip");
        expect(page.url()).toBe(before);
        expect(await page.evaluate(() => JSON.stringify(sessionStorage))).not.toContain("Zip");
        // still the file's mode: Back to original data brings the tickets with their view (swapped)
        await openDataMenu(again);
        await page.getByTestId("back-to-original").click();
        await expect.poll(() => chipsIn(again, "cols")).toEqual(["Team"]);
        await expect.poll(() => chipsIn(again, "rows")).toEqual(["Priority"]);
        await expect(page.locator("#import-log")).toHaveText("OnDataLoad: original, the app's data, 5000 rows, 12 columns", { timeout: 15000 });
        expect(errors).toEqual([]);
    });

    test("-AllowImport: after Back to original data, PSU's light/dark switch shows the tickets, not the file", async ({ page }) => {
        const errors = await open(page, "your-file");
        await setTheme(page, "light");
        const report = page.locator(REPORT);
        await dropFiles(page, report.getByTestId("pivot-table"), [fileOf("tickets.csv", CSV, TICKETS_CSV)]);
        await page.getByTestId("import-apply").click();
        await expect.poll(() => fieldNames(report)).toContain("Zip");
        await openDataMenu(report);
        await page.getByTestId("back-to-original").click();
        await expect.poll(() => fieldNames(report)).toContain("Lead hours");
        await setTheme(page, "dark");
        const again = page.locator(REPORT);
        await expect(again).toBeVisible({ timeout: 30000 });
        await expect.poll(() => fieldNames(again)).toContain("Lead hours");
        await expect(again.getByTestId("source-line")).toHaveCount(0);
        await expect.poll(() => chipsIn(again, "rows")).toEqual(["Team"]);
        await expect(page.locator("#import-log")).toHaveText("OnDataLoad: original, the app's data, 5000 rows, 12 columns");
        expect(errors).toEqual([]);
    });

    test("-AllowImport: a change of the tickets' view still waiting for -OnViewChange is sent before a file loads", async ({ page }) => {
        const errors = await open(page, "your-file");
        const report = page.locator(REPORT);
        const log = page.locator("#import-event-log");
        // the swap waits 0.6 seconds for -OnViewChange; the file is dropped at once
        await report.locator("[data-testid=swap]").click();
        await expect.poll(() => chipsIn(report, "rows")).toEqual(["Priority"]);
        await dropFiles(page, report.getByTestId("pivot-table"), [fileOf("tickets.csv", CSV, TICKETS_CSV)]);
        await page.getByTestId("import-apply").click();
        await expect(page.locator("#import-log")).toHaveText("OnDataLoad: load, tickets.csv, 4 rows, 5 columns", { timeout: 15000 });
        await expect(log).toContainText('"rows":["Priority"]', { timeout: 15000 });
        await page.waitForTimeout(2500);
        await expect(log).toContainText('"rows":["Priority"]');
        expect(errors).toEqual([]);
    });

    test("-AllowImport: where the worker cannot load, the file is read on the page", async ({ page }) => {
        // as under a Content-Security-Policy without worker-src for it, or a module copied without it
        await page.route(IMPORT_WORKER_URL, (route) => route.fulfill({ status: 404, body: "" }));
        const workerMessages = await watchWorkerMessages(page);
        const errors = await open(page, "your-file");
        const report = page.locator(REPORT);
        await dropFiles(page, report.getByTestId("pivot-table"), [fileOf("tickets.csv", CSV, TICKETS_CSV)]);
        const dialog = page.getByRole("dialog", { name: "Load tickets.csv" });
        expect((await preview(dialog)).columns).toEqual(["Id", "Team", "Opened", "Hours", "Zip"]);
        await dialog.getByTestId("import-apply").click();
        await expect.poll(() => fieldNames(report)).toEqual(["Id", "Team", "Opened", "Hours", "Zip"]);
        // the page tried the worker, which never answered
        expect(Object.values(await workerMessages())).toEqual([[]]);
        expect(errors).toEqual([]);
    });

    test("templates: shared views from -Templates and view files, my views in the browser without sign-in", async ({ page }) => {
        const errors = await open(page, "templates");
        const report = page.locator(REPORT);
        const name = `Playwright ${test.info().project.name} ${Date.now()}`;
        const menu = await openViews(report);
        // -Templates, then the view files of -TemplatePath
        await expect(menu).toContainText("Shared views");
        await expect(menu.locator("[data-testid='saved-view-Tickets per team and priority']")).toBeVisible();
        await expect(menu.locator("[data-testid='saved-view-Open work per team']")).toBeVisible();
        await expect(menu.locator("[data-testid='saved-view-Cost per category (donut)']")).toBeVisible();
        // the app has no sign-in: the reader's own views stay in this browser, and the menu says so
        await expect(menu.locator("[data-testid=store-note]")).toBeVisible();
        await expect(menu.locator("[data-testid^=publish-view-]")).toHaveCount(0);
        // Save current view opens its level with the name field
        await openSaveAs(menu);
        await menu.locator("[data-testid=saved-view-name]").fill(name);
        // the Save button, not Enter: the lazily loaded menu may move the focus while it renders
        await menu.getByRole("button", { name: "Save", exact: true }).click();
        await expect(report.locator(".pk-toast-dock")).toContainText(`“${name}” saved`);
        // a save closes the menu by itself
        await expect(menu).toBeHidden();
        // a view file of the folder loads its chart: a donut
        await page.reload();
        await expect(page.locator(REPORT)).toBeVisible({ timeout: 30000 });
        let again = await openViews(page.locator(REPORT));
        await again.locator("[data-testid='saved-view-Cost per category (donut)']").click();
        await expectChartType(page.locator(REPORT), "donut");
        // after the reload the saved view is still there, and it can be deleted
        again = await openViews(page.locator(REPORT));
        await again.locator(`[data-testid='delete-view-${name}']`).click();
        await again.locator("[data-testid=confirm-delete]").click();
        await expect(page.locator(`${REPORT} .pk-toast-dock`)).toContainText(`“${name}” deleted`);
        expect(errors).toEqual([]);
    });

    test("the menus load lazily from the module's one bundle", async ({ page }) => {
        const chunks = [];
        page.on("request", (r) => {
            if (/menus\.js|chunk-[A-Z0-9]+\.js|echarts\.js/.test(r.url())) chunks.push(r.url());
        });
        const errors = await open(page, "tickets");
        const report = page.locator(REPORT);
        for (const id of ["export", "table-settings", "chart-settings"]) {
            // Export stays in the toolbar; Table settings and Chart settings sit next to the tabs
            if (id === "export") await report.locator("[data-testid=export]").click();
            else {
                await report.locator(`[data-testid=show-${id === "table-settings" ? "table" : "chart"}]`).click();
                await report.locator("[data-testid=view-settings]").click();
            }
            const panel = page.locator(".pk-popover").last();
            await expect(panel).toBeVisible();
            await expect(panel).not.toContainText("could not be loaded");
            await expect(panel.locator("button").first()).toBeVisible();
            await page.keyboard.press("Escape");
        }
        // the Views menu's group Share this view, and a chip menu with its Filter level: all from the same bundle
        const views = await openViews(report);
        await openShare(views);
        await expect(views).toContainText("Copy view as JSON");
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        const chip = await chipMenu(report, "Team", "filter");
        await expect(chip.locator("[data-testid=filter-summary-head]")).toBeVisible();
        await expect(chip).not.toContainText("could not be loaded");
        // PSU serves only the registered bundle: no file is fetched next to it
        expect(chunks).toEqual([]);
        expect(errors).toEqual([]);
    });

    // pivotkit's menus in levels are part of the module's bundle: this fails here first when an update
    // of pivotkit changes the Filter level's testids or breaks its lazily loaded menus
    test("a date chip's Filter level: the summary card, the quick choices and the rules", async ({ page }) => {
        const errors = await open(page, "tickets");
        const report = page.locator(REPORT);
        // the shipped view with Created by month on Rows
        const views = await openViews(report);
        await views.locator("[data-testid='saved-view-Tickets per month and category']").click();
        await expect(views).toBeHidden();
        const rows = report.getByRole("region", { name: "Rows" });
        await expect(rows.getByRole("button", { name: "Created (Month)", exact: true })).toBeVisible();
        const menu = await chipMenu(report, "Created (Month)", "filter");
        await expect(menu.locator("[data-testid=level-title]")).toHaveText(/› Filter$/);
        // the summary card: nothing filtered yet, so every month shows and Reset filter is off
        await expect(menu.locator("[data-testid=filter-summary-head]")).toHaveText(/^All \d+ months shown$/);
        await expect(menu.locator("[data-testid=filter-summary-meta]")).toContainText("5,000 of 5,000 rows");
        await expect(menu.locator("[data-testid=filter-reset]")).toBeDisabled();
        // a date along the time line: the quick choices, Pick items and Rules
        await expect(menu.locator("[data-testid=quick-choices]")).toBeVisible();
        await expect(menu.locator("[data-testid=section-picks]")).toBeVisible();
        await expect(menu.locator("[data-testid=section-rules]")).toBeVisible();
        await page.keyboard.press("Escape");
        await page.keyboard.press("Escape");
        await expect(menu).toBeHidden();
        expect(errors).toEqual([]);
    });

    test("without -ExportData and -DrillDownExport the drill-down shows the rows but has no Export menu", async ({ page }) => {
        const errors = await open(page, "events");
        const report = page.locator(REPORT);
        await report.getByRole("tabpanel", { name: "Table" }).locator("td").filter({ hasText: /^\d/ }).first().click();
        const drill = page.locator("[data-testid=drill-panel]");
        await expect(drill.locator("[data-testid=drill-count]")).toContainText(/\d/);
        await expect(drill.locator("[data-testid=drill-enlarge]")).toBeVisible();
        await expect(drill.getByRole("button", { name: "Export" })).toHaveCount(0);
        expect(errors).toEqual([]);
    });

    // the Tickets page's report has -DrillDownExport: the drill-down's Export menu without Source data
    test("Copy table and the drill-down's Copy work over the instance's address", async ({ page }) => {
        const errors = await open(page, "tickets");
        const report = page.locator(REPORT);
        await report.locator("[data-testid=export]").click();
        await page.locator(".pk-popover").last().locator("[data-testid=export-copy-table]").click();
        // without a secure context (plain http) the Clipboard API is missing; pivotkit's fallback copies
        await expect(report.locator(".pk-toast-dock")).toContainText("Table copied");
        await page.keyboard.press("Escape");
        await report.getByRole("tabpanel", { name: "Table" }).locator("td").filter({ hasText: /^\d/ }).first().click();
        const drill = report.locator("[data-testid=drill-enlarge]").locator("xpath=ancestor::*[contains(@class,'pk-drill')][1]");
        await expect(report.locator("[data-testid=drill-enlarge]")).toBeVisible();
        await drill.getByRole("button", { name: "Export" }).click();
        await page.locator("[data-testid=drill-copy]").click();
        await expect(report.locator(".pk-toast-dock, .pk-status-notes").first()).toContainText(/[Cc]opied/);
        expect(errors).toEqual([]);
    });

    test("Enlarge lets the result fill the report; Escape brings the fields and zones back", async ({ page }) => {
        const errors = await open(page, "tickets");
        const report = page.locator(REPORT);
        const fields = report.getByRole("complementary", { name: "Field list" });
        await expect(fields).toBeVisible();
        await expect(report.locator("[data-testid=full-screen]")).toBeVisible();
        await report.locator("[data-testid=enlarge]").click();
        await expect(fields).toBeHidden();
        await expect(report.getByRole("region", { name: "Rows" })).toBeHidden();
        await expect(report.getByRole("tabpanel", { name: "Table" })).toContainText("5,000");
        await report.getByRole("tabpanel", { name: "Table" }).click({ position: { x: 5, y: 5 } });
        await page.keyboard.press("Escape");
        await expect(fields).toBeVisible();
        expect(errors).toEqual([]);
    });

    test("a card of a fixed height keeps the whole report; the field list starts as a rail", async ({ page }) => {
        const errors = await open(page, "layouts");
        const card = page.locator("#fixed-card");
        const report = card.locator(".pk-root");
        await report.scrollIntoViewIfNeeded();
        await expect(report.locator(".pk-rail")).toBeVisible();
        const box = await card.boundingBox();
        const inner = await report.boundingBox();
        expect(inner.y + inner.height).toBeLessThanOrEqual(box.y + box.height + 1);
        // the table scrolls inside the report instead of growing it
        await expect(report.getByRole("tabpanel", { name: "Table" })).toBeVisible();
        expect(Math.round(inner.height)).toBe(440);
        expect(errors).toEqual([]);
    });

    test("follows PSU's light and dark theme with PSU's colours", async ({ page }) => {
        await open(page, "tickets");
        const report = page.locator(REPORT);
        await setTheme(page, "dark");
        await expect(report).toHaveAttribute("data-pk-theme", "dark");
        await expect(report).toHaveCSS("background-color", "rgb(31, 31, 31)");
        await setTheme(page, "light");
        await expect(report).toHaveAttribute("data-pk-theme", "light");
        await expect(report).toHaveCSS("background-color", "rgb(255, 255, 255)");
    });

    test("a corporate stylesheet on :root themes the report and its chart, per PSU mode", async ({ page }) => {
        await open(page, "tickets");
        // what an app's stylesheet sets: the ECharts module's properties, one value per mode
        await page.addStyleTag({
            content: ':root { --psu-chart-1: #003b6f; --psu-chart-accent: #b35c00; } :root[data-theme="dark"] { --psu-chart-1: #6fa8dc; --psu-chart-accent: #f6b26b; }'
        });
        const report = page.locator(REPORT);
        await report.locator("[data-testid=show-chart]").click();
        const canvas = report.locator("[data-testid=pivot-chart] canvas");
        await expect(canvas).toBeVisible({ timeout: 15000 });
        const token = (name) => report.evaluate((e, n) => getComputedStyle(e).getPropertyValue(n).trim(), name);
        for (const [mode, accent, series] of [["light", "#b35c00", "#003b6f"], ["dark", "#f6b26b", "#6fa8dc"]]) {
            // switched by PSU's toggle, without a reload
            await setTheme(page, mode);
            await expect(report).toHaveAttribute("data-pk-theme", mode);
            await expect.poll(() => token("--pk-accent")).toBe(accent);
            await expect.poll(() => token("--pk-chart-1")).toBe(series);
            await expect.poll(() => chartPixels(canvas, series), { timeout: 10000 }).toBeGreaterThan(100);
        }
    });

    test("a stylesheet added after the chart is drawn recolours it without a theme switch (pivotkit#1000)", async ({ page }) => {
        await open(page, "tickets");
        const report = page.locator(REPORT);
        await setTheme(page, "light");
        await report.locator("[data-testid=show-chart]").click();
        const canvas = report.locator("[data-testid=pivot-chart] canvas");
        await expect(canvas).toBeVisible({ timeout: 15000 });
        // first drawn in PSU's first series colour, then the app's stylesheet arrives late
        await expect.poll(() => chartPixels(canvas, "#1771be"), { timeout: 10000 }).toBeGreaterThan(100);
        await page.addStyleTag({ content: ':root, .ud-pivot-report [data-pk-theme="light"] { --psu-chart-1: #003b6f; }' });
        // the drawn canvas, not the DOM: the bars change colour while the page stays light
        await expect.poll(() => chartPixels(canvas, "#003b6f"), { timeout: 10000 }).toBeGreaterThan(100);
        expect(await chartPixels(canvas, "#1771be")).toBe(0);
        await expect(report).toHaveAttribute("data-pk-theme", "light");
    });

    test("--psu-pivot-type-* and --psu-pivot-tab-* from the app's stylesheet colour the field type icons and the shown tab, per PSU mode (#137)", async ({ page }) => {
        await open(page, "tickets");
        const report = page.locator(REPORT);
        const icon = report.locator(".pk-type-string").first();
        const tab = report.locator('.pk-tab[aria-selected="true"]').first();
        await expect(icon).toBeVisible();
        await expect(tab).toBeVisible();
        // without the app's values: the muted text, pivotkit's neutral type icons, and the shown tab in the accent (PSU's blue)
        await setTheme(page, "light");
        await expect(icon).toHaveCSS("color", "rgba(0, 0, 0, 0.62)");
        await expect(tab).toHaveCSS("color", "rgb(23, 107, 196)");
        await page.addStyleTag({
            content: ':root, .ud-pivot-report [data-pk-theme="light"] { --psu-pivot-type-string: #8a1538; --psu-pivot-tab-selected-text: #005500; } ' +
                ':root[data-theme="dark"], .ud-pivot-report [data-pk-theme="dark"] { --psu-pivot-type-string: #f4a3b8; --psu-pivot-tab-selected-text: #8fd18f; }'
        });
        for (const [mode, type, selected] of [["light", "rgb(138, 21, 56)", "rgb(0, 85, 0)"], ["dark", "rgb(244, 163, 184)", "rgb(143, 209, 143)"]]) {
            await setTheme(page, mode);
            await expect(report).toHaveAttribute("data-pk-theme", mode);
            await expect(icon).toHaveCSS("color", type);
            await expect(tab).toHaveCSS("color", selected);
        }
    });

    test("--psu-pivot-zone-* and the chip controls from the app's stylesheet reach pivotkit's zone tokens, per PSU mode (pivotkit#920)", async ({ page }) => {
        await open(page, "tickets");
        const report = page.locator(REPORT);
        const token = (name) => report.evaluate((e, n) => getComputedStyle(e).getPropertyValue(n).trim(), name);
        // without the app's values: pivotkit's zone colours, as docs/pivot/theme-properties.md lists them
        const defaults = { light: ["#1771be", "#9a5700", "#0b785c", "16%"], dark: ["#71b7ff", "#ffbc82", "#2fb08c", "16%"] };
        const names = ["--pk-zone-rows", "--pk-zone-columns", "--pk-zone-values", "--pk-zone-tint"];
        for (const mode of ["light", "dark"]) {
            await setTheme(page, mode);
            await expect(report).toHaveAttribute("data-pk-theme", mode);
            for (const [k, name] of names.entries()) await expect.poll(() => token(name)).toBe(defaults[mode][k]);
            await expect.poll(() => token("--pk-control-icon")).toBe(await token("--pk-muted"));
        }
        await page.addStyleTag({
            content: ':root, .ud-pivot-report [data-pk-theme="light"] { --psu-pivot-zone-rows: #003b6f; --psu-pivot-control-icon: #4a5263; } ' +
                ':root[data-theme="dark"], .ud-pivot-report [data-pk-theme="dark"] { --psu-pivot-zone-rows: #6fa8dc; --psu-pivot-control-icon: #a9b1bf; }'
        });
        for (const [mode, rows, control] of [["light", "#003b6f", "#4a5263"], ["dark", "#6fa8dc", "#a9b1bf"]]) {
            await setTheme(page, mode);
            await expect(report).toHaveAttribute("data-pk-theme", mode);
            await expect.poll(() => token("--pk-zone-rows")).toBe(rows);
            await expect.poll(() => token("--pk-control-icon")).toBe(control);
        }
    });

    test("a colour scale without colours is blue in PSU's light and dark mode; a dark app exports the light colours of the documented stylesheet", async ({ page }) => {
        // the start view with a colour scale on the count, as a reader adds it (no colours of its own), as a link
        const view = { rows: ["Team"], cols: ["Priority"], values: [{ field: "Ticket", agg: "count", conditional: { type: "colorScale" } }] };
        const errors = await open(page, `tickets${writeLinkView("", "tickets", view)}`);
        const report = page.locator(REPORT);
        const table = report.getByRole("tabpanel", { name: "Table" });
        await expect(table).toContainText("5,000");
        const token = (name) => report.evaluate((e, n) => getComputedStyle(e).getPropertyValue(n).trim(), name);
        for (const mode of ["light", "dark"]) {
            await setTheme(page, mode);
            await expect(report).toHaveAttribute("data-pk-theme", mode);
            const cells = await colorScaleCells(table);
            expect(cells.count).toBeGreaterThan(4);
            expect(cells.painted).toBe(true);
            expect(await resolvedColor(report, cells.high), `${mode}: the highest count`).toBe(await resolvedColor(report, await token("--pk-heat-high")));
            expect(await resolvedColor(report, cells.low), `${mode}: the lowest count`).toBe(await resolvedColor(report, await token("--pk-heat-low")));
        }
        const exportScale = async () => {
            await report.locator("[data-testid=export]").click();
            const [download] = await Promise.all([page.waitForEvent("download"), page.locator("[data-testid=export-xlsx]").click()]);
            return workbookScaleColors(download);
        };
        // dark: the workbook gets the light theme's colours, PSU's heat colours
        expect(await exportScale()).toEqual(["#e6eff8", "#1771be"].map(onWhite));
        // the stylesheet as docs/pivot/themes.md writes it, one stylesheet of the app
        await page.addStyleTag({
            content: ':root, .ud-pivot-report [data-pk-theme="light"] { --psu-pivot-heat-low: #e6eef7; --psu-pivot-heat-high: #003b6f; } :root[data-theme="dark"], .ud-pivot-report [data-pk-theme="dark"] { --psu-pivot-heat-low: #1a2533; --psu-pivot-heat-high: #6fa8dc; }'
        });
        await expect.poll(async () => resolvedColor(report, (await colorScaleCells(table)).high)).toBe(await resolvedColor(report, "#6fa8dc"));
        expect(await exportScale()).toEqual(["#e6eef7", "#003b6f"].map(onWhite));
        expect(errors).toEqual([]);
    });

    // Inside New-UDDynamic with -LoadingComponent (the Tickets page) PSU keeps the report over the switch
    // (measured on PSU 2026.3.4); a report placed straight into the page is mounted anew, which the test
    // of the reports without -Id covers. The view must survive either way.
    test("the reader's view survives PSU's light/dark switch", async ({ page }) => {
        await open(page, "tickets");
        const report = page.locator(REPORT);
        await report.locator("[data-testid=show-chart]").click();
        await report.locator("[data-testid=view-settings]").click();
        await page.locator("[data-testid=chart-line]").click();
        await expectChartType(report, "line");
        const stored = () => page.evaluate(() => JSON.parse(sessionStorage.getItem("psu-pivot-views") || "{}")[`${location.pathname}#tickets`]?.v);
        await expect.poll(stored).toMatchObject({ display: "chart", chart: { type: "line" } });
        const before = await stored();
        for (const mode of ["dark", "light"]) {
            await setTheme(page, mode);
            await expect(report).toHaveAttribute("data-pk-theme", mode);
            await expectChartType(report, "line");
            await expect(report.locator("[data-testid=pivot-chart] canvas")).toBeVisible({ timeout: 15000 });
        }
        expect(await stored()).toEqual(before);
    });

    test("two reports without -Id keep their own views over theme switches and a reload; Reset goes to -View", async ({ page }) => {
        await open(page, "without-id");
        const first = page.locator(REPORT).nth(0);
        const second = page.locator(REPORT).nth(1);
        const pressed = (report, id) => expect(report.locator(`[data-testid=${id}]`)).toHaveAttribute("aria-selected", "true");
        const entries = () => page.evaluate(() => JSON.parse(sessionStorage.getItem("psu-pivot-views") || "{}"));
        // the first one shows a chart, the second one swaps rows and columns and stays a table
        await first.locator("[data-testid=show-chart]").click();
        await second.locator("[data-testid=swap]").click();
        await expect.poll(async () => Object.keys(await entries()).filter((k) => k.includes("#auto-")).length).toBe(2);
        const check = async () => {
            await pressed(first, "show-chart");
            await pressed(second, "show-table");
            await expect(second.getByRole("region", { name: "Columns" })).toContainText("Category");
            await expect(first.getByRole("region", { name: "Columns" })).toContainText("Priority");
        };
        const before = await entries();
        const mounted = await first.elementHandle();
        for (const mode of ["dark", "light"]) {
            await setTheme(page, mode);
            await expect(first).toHaveAttribute("data-pk-theme", mode);
            await check();
        }
        // PSU did mount the reports anew (new elements), and the views are the same as before
        expect(await mounted.evaluate((e) => e.isConnected)).toBe(false);
        expect(await entries()).toEqual(before);
        await page.reload();
        await expect(first).toBeVisible({ timeout: 30000 });
        await check();
        // Reset goes back to the server's -View, and that is what the tab keeps from now on
        await reset(first);
        await pressed(first, "show-table");
        await page.reload();
        await expect(first).toBeVisible({ timeout: 30000 });
        await pressed(first, "show-table");
        await expectAtStart(first);
        await expect(second.getByRole("region", { name: "Columns" })).toContainText("Category");
    });

    // PSU's $Session belongs to the browser (one cookie for all tabs); the Tickets page stores the last
    // view there and passes it as -SavedView, which must only start a new tab, never replace another's
    test("two tabs of one browser keep their own views over reloads, theme and language switches", async ({ page, browser }) => {
        const viewSaved = (p) => p.waitForResponse((r) => /tickets-onViewChange/.test(r.url()) && r.request().method() === "POST", { timeout: 15000 });
        const shows = async (p, { chart, columns }) => {
            const report = p.locator(REPORT);
            await expect(report.locator(`[data-testid=${chart ? "show-chart" : "show-table"}]`)).toHaveAttribute("aria-selected", "true");
            await expect(report.getByRole("region", { name: /^(Columns|Spalten)$/ })).toContainText(columns);
        };
        const reload = async (p) => {
            await p.reload();
            await expect(p.locator(REPORT)).toBeVisible({ timeout: 30000 });
        };
        const a = page;
        const b = await page.context().newPage();
        await open(a, "tickets");
        await open(b, "tickets");
        // tab A: a chart; tab B: rows and columns swapped, a table; both reach the server's $Session
        let saved = viewSaved(a);
        await a.locator(`${REPORT} [data-testid=show-chart]`).click();
        await saved;
        saved = viewSaved(b);
        await b.locator(`${REPORT} [data-testid=swap]`).click();
        await saved;
        await reload(a);
        await shows(a, { chart: true, columns: "Priority" });
        await reload(b);
        await shows(b, { chart: false, columns: "Team" });
        for (const mode of ["dark", "light"]) {
            await setTheme(a, mode);
            await shows(a, { chart: true, columns: "Priority" });
        }
        // the language select rebuilds the report on the server (Sync-UDElement)
        await a.getByRole("combobox", { name: "Language" }).click();
        await a.getByRole("option", { name: "Deutsch" }).click();
        await expect(a.locator(REPORT).getByRole("region", { name: "Spalten" })).toBeVisible({ timeout: 30000 });
        await shows(a, { chart: true, columns: "Priority" });
        await a.getByRole("combobox", { name: "Language" }).click();
        await a.getByRole("option", { name: "English" }).click();
        await expect(a.locator(REPORT).getByRole("region", { name: "Columns" })).toBeVisible({ timeout: 30000 });
        await reload(b);
        await shows(b, { chart: false, columns: "Team" });
        // a new tab starts with the last view of the session (B's), and Reset there goes to -View
        const c = await page.context().newPage();
        await open(c, "tickets");
        await shows(c, { chart: false, columns: "Team" });
        await reset(c.locator(REPORT));
        await shows(c, { chart: false, columns: "Priority" });
        await expect(c.locator(REPORT).getByRole("region", { name: "Rows" })).toContainText("Team");
        // another browser (another PSU session) knows nothing of these views
        const other = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        try {
            const d = await other.newPage();
            await open(d, "tickets");
            await shows(d, { chart: false, columns: "Priority" });
            await expectAtStart(d.locator(REPORT));
        } finally {
            await other.close();
        }
        await reload(a);
        await shows(a, { chart: true, columns: "Priority" });
    });

    test("the address bar carries the view: a copied link opens it elsewhere, no history entries", async ({ page, browser }) => {
        await page.goto(`${base}/events`);
        await expect(page.locator(REPORT)).toBeVisible({ timeout: 30000 });
        await open(page, "without-id");
        const historyBefore = await page.evaluate(() => history.length);
        const first = page.locator(REPORT).nth(0);
        const second = page.locator(REPORT).nth(1);
        const mounted = await first.elementHandle();
        await first.locator("[data-testid=show-chart]").click();
        await second.locator("[data-testid=swap]").click();
        // one entry per report, written without a navigation or a new history entry
        await expect.poll(() => page.evaluate(() => location.hash.slice(1).split("&").filter((p) => p.startsWith("pivot-auto-")).length)).toBe(2);
        expect(await page.evaluate(() => history.length)).toBe(historyBefore);
        expect(await mounted.evaluate((e) => e.isConnected)).toBe(true);
        const link = page.url();
        // another browser (no sessionStorage, another PSU session) opens the same views from the link
        const other = await browser.newContext({ viewport: { width: 1440, height: 900 } });
        try {
            const p = await other.newPage();
            await p.goto(link);
            await expect(p.locator(REPORT).nth(0).locator("[data-testid=show-chart]")).toHaveAttribute("aria-selected", "true", { timeout: 30000 });
            await expect(p.locator(REPORT).nth(1).getByRole("region", { name: "Columns" })).toContainText("Category");
            expect(p.url()).toBe(link);
        } finally {
            await other.close();
        }
        // the light/dark switch mounts the reports anew and keeps the address bar
        await setTheme(page, "dark");
        await expect(first).toHaveAttribute("data-pk-theme", "dark");
        expect(page.url()).toBe(link);
        await setTheme(page, "light");
        // Reset: -View, also in the address bar, at once (a reload right after it keeps -View)
        await reset(first);
        await expect(first.locator("[data-testid=show-table]")).toHaveAttribute("aria-selected", "true");
        await page.reload();
        await expect(first).toBeVisible({ timeout: 30000 });
        await expect(first.locator("[data-testid=show-table]")).toHaveAttribute("aria-selected", "true");
        await expectAtStart(first);
        await expect(second.getByRole("region", { name: "Columns" })).toContainText("Category");
        // one step back leaves the page: the changes made no history entries
        await page.goBack();
        await expect(page).toHaveURL(new RegExp(`${base}/events$`));
    });

    test("-NoAddressBar: the view stays out of the address and a link's view is ignored; the tab still keeps it", async ({ page }) => {
        await open(page, "layouts");
        const card = page.locator("#layout-card .pk-root");
        await card.scrollIntoViewIfNeeded();
        const zones = () => Promise.all(["Rows", "Columns"].map((name) => card.getByRole("region", { name }).innerText()));
        const before = await zones();
        await card.locator("[data-testid=swap]").click();
        await expect.poll(() => page.evaluate(() => Boolean(JSON.parse(sessionStorage.getItem("psu-pivot-views") || "{}")[`${location.pathname}#layout-card`]))).toBe(true);
        const swapped = await zones();
        expect(swapped).not.toEqual(before);
        expect(await page.evaluate(() => location.hash)).not.toContain("pivot-layout-card");
        // a reload keeps it from sessionStorage
        await page.reload();
        await expect(card).toBeVisible({ timeout: 30000 });
        await expect.poll(zones).toEqual(swapped);
        // a view in a link is not read either
        const view = Buffer.from(JSON.stringify({ rows: ["Status"], values: [{ field: "Ticket", agg: "count" }] })).toString("base64url");
        const other = await page.context().newPage();
        await other.goto(`${base}/layouts#pivot-layout-card=${view}`);
        const otherCard = other.locator("#layout-card .pk-root");
        await expect(otherCard).toBeVisible({ timeout: 30000 });
        await expect(otherCard.getByRole("region", { name: "Rows" })).not.toContainText("Status");
    });

    test("without -Height the report is one screen: on screen whole when the page loads, its zones open", async ({ page }) => {
        // a desktop window; the Tickets page has a title line with a language select above the report
        await page.setViewportSize({ width: 1440, height: 900 });
        await open(page, "tickets");
        const box = await page.locator(REPORT).evaluate((e) => {
            const r = e.getBoundingClientRect();
            return { top: r.top, bottom: r.bottom, height: r.height, folded: e.hasAttribute("data-pk-layout") };
        });
        // the default: 900 - 180 pixels (prepare.js DEFAULT_HEIGHT)
        expect(Math.round(box.height)).toBe(720);
        expect(box.bottom, "the report's bottom on screen").toBeLessThanOrEqual(900);
        expect(box.folded, "the zones are open").toBe(false);
    });

    test("fits a phone-sized window without a horizontal page scroll", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await open(page, "tickets");
        await expect(page.locator(`${REPORT} [data-testid=show-fields]`)).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
        const height = await page.locator(REPORT).evaluate((e) => e.getBoundingClientRect().height);
        expect(height).toBeGreaterThan(700);
    });

    // ---- the help "How do I…?" (-Help, -HelpTopics, -HelpQuestions, -HelpDocs, #283; #319) ----------

    test("How do I…?: the app's own questions first, no question about sharing a link, the docs of -HelpDocs; Show me rings the page's button", async ({ page }) => {
        const errors = await open(page, "help");
        const panel = await openHelp(page);
        const questions = await panel.getByRole("option").allTextContents();
        expect(questions.slice(0, 2)).toEqual(["Who keeps this data?", "How do I see the tickets of another team?"]);
        // the -HelpDocs hashtable points the questions to own pages: no Documentation link to pivotkit's docs (#319)
        await expect(panel.locator("[data-testid=help-link]")).toHaveCount(0);
        await panel.locator("[data-testid=help-all]").click();
        const all = await panel.getByRole("option").allTextContents();
        expect(all.length).toBeGreaterThan(25);
        // the module offers no Copy link: "save or share a view" would end at one (-HelpTopics leaves it out)
        expect(all.filter((q) => /share/i.test(q))).toEqual([]);
        // -HelpDocs names the top 10's page; built-in questions it does not name have no link
        await panel.getByRole("option", { name: "How do I show only the top 10?" }).click();
        await expect(panel.locator("[data-testid=help-docs]")).toHaveAttribute("href", "https://pivotkit.eize.dev/use/filters/#top-n");
        await panel.locator("[data-testid=help-back]").click();
        await panel.getByRole("option", { name: "How do I filter?" }).click();
        await expect(panel.locator("[data-testid=help-steps]")).toBeVisible();
        await expect(panel.locator("[data-testid=help-docs]")).toHaveCount(0);
        // Escape goes back a level, then closes the help
        await expect(async () => {
            await page.keyboard.press("Escape");
            await expect(panel).toHaveCount(0, { timeout: 500 });
        }).toPass({ timeout: 5000 });
        // an own question's Show me scrolls to the element of -HelpQuestions' Show, rings it and gives it the focus
        const help = await openHelp(page);
        await help.getByRole("option", { name: "How do I see the tickets of another team?" }).click();
        await help.locator("[data-testid=help-show]").click();
        const button = page.locator("#request-access-button");
        await expect(button).toBeFocused();
        await expect(page.locator("[data-testid=help-card]")).toHaveText(/Click Request access\./);
        const [ring, target] = await Promise.all([page.locator(".pk-guide-ring").boundingBox(), button.boundingBox()]);
        expect(ring.x).toBeLessThanOrEqual(target.x);
        expect(ring.x + ring.width).toBeGreaterThanOrEqual(target.x + target.width);
        expect(ring.y + ring.height).toBeGreaterThanOrEqual(target.y + target.height);
        await page.keyboard.press("Escape");
        await expect(page.locator("[data-testid=help-card]")).toHaveCount(0);
        expect(errors).toEqual([]);
    });

    // the origin's ring stays pivotkit's: dashed and paler than the marked control's ring (pivotkit#1426)
    const rgbOf = (value) => {
        const srgb = /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)/.exec(value);
        if (srgb) return srgb.slice(1, 4).map((v) => Math.round(Number(v) * 255));
        return value.match(/[\d.]+/g).slice(0, 3).map(Number);
    };
    for (const [mode, ring, surface, share] of [["light", [181, 74, 0], [255, 255, 255], 0.8], ["dark", [255, 166, 92], [31, 31, 31], 0.6]]) {
        test(`Show me: the ring of the control a menu opened from is pale and dashed, the marked control's strong (${mode}) (#485)`, async ({ page }) => {
            const errors = await open(page, "help");
            await setTheme(page, mode);
            const panel = await openHelp(page);
            await panel.getByRole("option", { name: "How do I filter?" }).click();
            await panel.locator("[data-testid=help-show]").click();
            await expect(page.locator("[data-testid=help-card-count]")).toHaveText(/^Step 1 of \d+$/);
            await page.locator("[data-pk-guided]").click();
            await expect(page.locator("[data-testid=help-card-count]")).toHaveText(/^Step 2 of \d+$/);
            const origin = page.locator(".pk-guide-origin");
            await expect(origin).toBeVisible();
            const style = await origin.evaluate((el) => ({ outline: getComputedStyle(el).outlineStyle, width: getComputedStyle(el).outlineWidth, color: getComputedStyle(el).outlineColor }));
            expect(style.outline).toBe("dashed");
            expect(style.width).toBe("2px");
            // the guide's ring mixed into the report's surface, as pivotkit mixes it
            const expected = ring.map((v, i) => v * share + surface[i] * (1 - share));
            rgbOf(style.color).forEach((v, i) => expect(Math.abs(v - expected[i]), `${style.color} channel ${i}`).toBeLessThanOrEqual(2));
            await page.keyboard.press("Escape");
            await setTheme(page, "light");
            expect(errors).toEqual([]);
        });
    }

    // -LoadingIndicator (#482): the page's own spinner in the skeleton's place while the browser reads
    // the 15000 tickets, hidden from screen readers beside pivotkit's status message, and drawn as the
    // page's spinner of New-UDDynamic -LoadingComponent is, in either PSU theme
    for (const mode of ["light", "dark"]) {
        test(`-LoadingIndicator: the app's spinner, not the grey skeleton, while 15000 rows are read (${mode}) (#482)`, async ({ page }) => {
            // the skeleton shows for a moment only: its first appearance is recorded as the page builds it,
            // and the colour of the page's own spinner while the server builds the rows
            await page.addInitScript(() => {
                new MutationObserver((_, observer) => {
                    const pageSpinner = document.querySelector(".MuiCircularProgress-root:not(.ud-pivot-report *)");
                    if (pageSpinner && !window.__pageSpinner) window.__pageSpinner = getComputedStyle(pageSpinner).color;
                    const skeleton = document.querySelector(".ud-pivot-report:not(.ud-pivot-placeholder) [data-testid=skeleton]");
                    if (!skeleton) return;
                    const own = skeleton.querySelector(".ud-pivot-loading");
                    const spinner = own && own.querySelector(".MuiCircularProgress-root");
                    window.__pivotLoading = { own: Boolean(own), hidden: own && own.getAttribute("aria-hidden"), spinner: Boolean(spinner), color: spinner && getComputedStyle(spinner).color, shapes: skeleton.querySelectorAll(".pk-skel").length, status: skeleton.querySelector("[role=status]")?.textContent };
                    observer.disconnect();
                }).observe(document, { childList: true, subtree: true });
            });
            const errors = await open(page, "loading");
            await setTheme(page, mode);
            await page.reload();
            await expect(page.locator(REPORT).getByRole("tabpanel", { name: "Table" })).toContainText("15,000", { timeout: 30000 });
            expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(mode);
            const { loading, pageSpinner } = await page.evaluate(() => ({ loading: window.__pivotLoading, pageSpinner: window.__pageSpinner }));
            expect(pageSpinner, "the page's own spinner was seen").toBeTruthy();
            expect(loading).toEqual({ own: true, hidden: "true", spinner: true, color: pageSpinner, shapes: 0, status: "Loading the report…" });
            await setTheme(page, "light");
            expect(errors).toEqual([]);
        });
    }

    test("How do I…? in German and PSU's dark mode: the own questions' German texts, Show me's ring and card in psu.css's dark values", async ({ page }) => {
        await inGerman(page, async () => {
            const errors = await open(page, "help");
            await setTheme(page, "dark");
            const panel = await openHelp(page);
            expect((await panel.getByRole("option").allTextContents()).slice(0, 2)).toEqual(["Wer pflegt diese Daten?", "Wie sehe ich die Tickets eines anderen Teams?"]);
            await panel.getByRole("option", { name: "Wie filtere ich?" }).click();
            await panel.locator("[data-testid=help-show]").click();
            // the first step rings a chip of the zones; the card says the step
            await expect(page.locator("[data-testid=help-card-count]")).toHaveText(/Schritt 1 von \d/);
            const colours = await page.locator("[data-testid=help-card]").evaluate((card) => {
                const style = getComputedStyle(card);
                const marked = document.querySelector("[data-pk-guided]");
                return { card: style.backgroundColor, frame: style.borderTopColor, ring: getComputedStyle(marked).getPropertyValue("--pk-guide-ring").trim(), dim: getComputedStyle(marked).getPropertyValue("--pk-guide-dim").trim() };
            });
            // psu.css's dark values: PSU's raised surface, pivotkit's orange of the dark theme, PSU's black dim
            expect(colours).toEqual({ card: "rgb(38, 38, 38)", frame: "rgb(255, 166, 92)", ring: "#ffa65c", dim: "rgba(0, 0, 0, 0.5)" });
            await page.locator("[data-pk-guided]").click();
            await expect(page.locator("[data-testid=help-card-count]")).toHaveText(/Schritt 2 von \d/);
            await page.keyboard.press("Escape");
            await setTheme(page, "light");
            expect(errors).toEqual([]);
        });
    });

    // PSU mounts the report with the legacy ReactDOM.render. There a click on Show me's ringed control
    // ended the guide with pivotkit-react 0.13.0, while Enter and "Do it for me" went on (pivotkit#1190).
    // So each step is taken here by the mouse, to the last one and its Done.
    const SHOW_ME = {
        en: { stepOf: "Step {n} of {m}", done: "Done", filter: "How do I filter?", "group-dates": "How do I group dates by month or year?" },
        de: { stepOf: "Schritt {n} von {m}", done: "Fertig", filter: "Wie filtere ich?", "group-dates": "Wie gruppiere ich Daten nach Monat oder Jahr?" }
    };
    for (const lang of ["en", "de"]) {
        for (const id of ["filter", "group-dates"]) {
            test(`Show me by pointer: a click on each ringed control takes the step, to the last one, ${id}, ${lang} (#309)`, async ({ page }) => {
                const texts = SHOW_ME[lang];
                const stepOf = (n, m) => texts.stepOf.replace("{n}", String(n)).replace("{m}", String(m));
                const walk = async () => {
                    const errors = await open(page, "help");
                    const panel = await openHelp(page);
                    await panel.locator("[data-testid=help-search]").fill(texts[id]);
                    await panel.locator(`[data-testid=help-${id}]`).click();
                    await panel.locator("[data-testid=help-show]").click();
                    const count = page.locator("[data-testid=help-card-count]");
                    await expect(count).toHaveText(new RegExp(`^${stepOf(1, "\\d+")}$`));
                    const steps = Number((await count.innerText()).match(/(\d+)$/)[1]);
                    expect(steps, "more than one step").toBeGreaterThan(1);
                    for (let n = 1; n <= steps; n++) {
                        await expect(count, `step ${n}`).toHaveText(stepOf(n, steps));
                        if (n < steps) await page.locator("[data-pk-guided]").click();
                    }
                    const done = page.locator("[data-testid=help-done]");
                    await expect(done).toHaveText(texts.done);
                    await done.click();
                    await expect(page.locator("[data-testid=help-card]")).toHaveCount(0);
                    expect(errors).toEqual([]);
                };
                if (lang === "de") await inGerman(page, walk);
                else await walk();
            });
        }
    }

    test("-Help More keeps the help in More, -Help Off with -Tips Off leaves More its Help", async ({ page }) => {
        await open(page, "layouts");
        const half = page.locator(".ud-pivot-report", { has: page.getByRole("region", { name: "Tickets per category" }) });
        await expect(half.getByRole("button", { name: "How do I…?" })).toHaveCount(0);
        await half.getByRole("button", { name: "More", exact: true }).click();
        const more = page.getByRole("menu").last();
        await expect(more.getByRole("menuitem", { name: "How do I…?" })).toBeVisible();
        // no button, so no switch for it
        await expect(more.getByRole("menuitemcheckbox", { name: "Help button in the toolbar" })).toHaveCount(0);
        await more.getByRole("menuitem", { name: "How do I…?" }).click();
        await expect(page.locator("[data-testid=help-list]")).toBeVisible();
        await page.keyboard.press("Escape");
        await page.getByRole("tab", { name: /Second tab/ }).click();
        const off = page.locator(".ud-pivot-report", { has: page.getByRole("region", { name: "Lead time per customer" }) });
        await expect(off.getByRole("button", { name: "More", exact: true })).toBeVisible();
        await expect(off.getByRole("button", { name: "How do I…?" })).toHaveCount(0);
        await off.getByRole("button", { name: "More", exact: true }).click();
        expect(await page.getByRole("menu").last().getByRole("menuitem").allTextContents()).toEqual(["Help and keyboard shortcuts"]);
    });

    test("How do I…? on a phone: the button shows its ? alone, Show me reaches the page's button below the report", async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await open(page, "help");
        const button = page.locator(REPORT).getByRole("button", { name: "How do I…?" });
        await expect(button).toBeVisible();
        expect((await button.innerText()).trim()).toBe("");
        const panel = await openHelp(page);
        await panel.getByRole("option", { name: "How do I see the tickets of another team?" }).click();
        await panel.locator("[data-testid=help-show]").click();
        const target = page.locator("#request-access-button");
        await expect(target).toBeFocused();
        await expect(target).toBeInViewport();
        await expect(page.locator("[data-testid=help-card]")).toBeInViewport();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    });
});

// Optional: examples/templates.ps1 as an app with sign-in (PSU_PIVOT_AUTH_URL), with two local
// identities: a reader (no role of -AdminRole) and an admin (Operator or Administrator), given as
// PSU_PIVOT_READER_USER/_PASSWORD and PSU_PIVOT_ADMIN_USER/_PASSWORD. The tests save, publish and
// delete views of their own names (the browser project and a time stamp in each).
const auth = {
    url: (process.env.PSU_PIVOT_AUTH_URL || "").replace(/\/$/, ""),
    reader: { user: process.env.PSU_PIVOT_READER_USER, password: process.env.PSU_PIVOT_READER_PASSWORD },
    admin: { user: process.env.PSU_PIVOT_ADMIN_USER, password: process.env.PSU_PIVOT_ADMIN_PASSWORD }
};

// goes to the report with "go" and waits until it is shown and has the views of the store, which it asks
// for afterwards (the answer of a busy store has none yet, and it asks again)
async function openReport(page, go) {
    const listed = page.waitForResponse(async (r) => /onListTemplates/.test(r.url()) && (await r.text()).includes("templates"), { timeout: 60000 });
    await go();
    const report = page.locator(REPORT);
    await expect(report).toBeVisible({ timeout: 30000 });
    await listed;
    return report;
}

async function signIn(browser, who) {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = collectPageErrors(page, test.info());
    await page.goto(`${auth.url}/requests`);
    if (page.url().includes("/login")) {
        await page.locator("input[type=text]:visible, input:not([type]):visible").first().fill(who.user);
        const password = page.locator("input[type=password]:visible").first();
        await password.fill(who.password);
        // Enter sends the form wherever its button is: a click in Firefox once left the page as it was, with the
        // form filled in. A form that is not sent fails here, and a sign-in PSU refuses in the lines after it
        await Promise.all([
            page.waitForResponse((r) => r.request().method() === "POST" && new URL(r.url()).pathname.includes("/signin/"), { timeout: 30000 }),
            password.press("Enter")
        ]);
        await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
    }
    const report = await openReport(page, () => page.goto(`${auth.url}/requests`));
    return { context, page, report, errors };
}

// Save over a view (#69): pivotkit's Save and Save as send a name that exists, the server replaces
// that view. These helpers wait for the server's answer, not for a toast (another may still show).
const answer = (page, event) => page.waitForResponse((r) => new RegExp(event).test(r.url()) && r.request().method() === "POST", { timeout: 15000 });

// the views of one name in the menu (shared views come before my views)
const entries = (menu, name) => menu.locator(`[data-testid='saved-view-${name}']`);

// Save as (or Save before a view is loaded) under a name; with replace, confirms "... exists. Replace it?"
async function saveAs(signedIn, name, { replace = false } = {}) {
    const menu = await openViews(signedIn.report);
    await openSaveAs(menu);
    await menu.locator("[data-testid=saved-view-name]").fill(name);
    const answered = answer(signedIn.page, "onSaveTemplate");
    // the button, not Enter: the lazily loaded menu may move the focus while it renders
    await menu.getByRole("button", { name: /^Save( as)?$/ }).click();
    if (replace) {
        await expect(menu.locator("[data-testid=replace-confirm]")).toBeVisible();
        await menu.locator("[data-testid=confirm-replace]").click();
    }
    expect((await answered).ok()).toBe(true);
    await signedIn.page.keyboard.press("Escape");
}

// loads a view of the menu: the first entry of the name (a shared one before an own one)
async function load(signedIn, name) {
    const menu = await openViews(signedIn.report);
    await entries(menu, name).first().click();
    // a click on an entry closes the menu (the name shows next to Views, or in More on a narrow toolbar)
    await expect(menu).toBeHidden();
}

async function reloadReport(signedIn) {
    signedIn.report = await openReport(signedIn.page, () => signedIn.page.reload());
}

// deletes every view of these names the signed-in user may delete; for the end of a test, also after
// a failure, so it never throws
async function removeViews(signedIn, names) {
    for (const name of names) {
        for (let i = 0; i < 4; i++) {
            try {
                await reloadReport(signedIn);
                const menu = await openViews(signedIn.report);
                const button = menu.locator(`[data-testid='delete-view-${name}']`).first();
                if (!(await button.count())) break;
                await button.click();
                const answered = answer(signedIn.page, "onDeleteTemplate");
                await menu.locator("[data-testid=confirm-delete]").click();
                await answered;
            } catch {
                break;
            }
        }
    }
}

test.describe("pivot templates with sign-in on PSU", () => {
    test.skip(!auth.url || !auth.reader.user || !auth.admin.user, "set PSU_PIVOT_AUTH_URL and the two identities to run these");
    test.describe.configure({ mode: "serial" });

    test("own views on the server, publishing for -AdminRole only, refused on the server for a reader, the admin panel for admins", async ({ browser }) => {
        const stamp = `${test.info().project.name} ${Date.now()}`;
        const own = `Reader view ${stamp}`;
        const shared = `Admin view ${stamp}`;

        // the admin saves a view and publishes it
        const admin = await signIn(browser, auth.admin);
        await expect(admin.page.locator("[data-testid=pivot-admin]")).toBeVisible();
        let menu = await openViews(admin.report);
        await openSaveAs(menu);
        await menu.locator("[data-testid=saved-view-name]").fill(shared);
        // the Save button, not Enter: the lazily loaded menu may move the focus while it renders
        await menu.getByRole("button", { name: "Save", exact: true }).click();
        await expect(admin.report.locator(".pk-toast-dock")).toContainText(`“${shared}” saved`, { timeout: 15000 });
        // a save closes the menu by itself; Publish next to the entry asks in a level of the menu
        await expect(menu).toBeHidden();
        menu = await openViews(admin.report);
        await menu.locator(`[data-testid='publish-view-${shared}']`).click();
        await menu.locator("[data-testid=confirm-publish]").click();
        await expect(admin.report.locator(".pk-toast-dock")).toContainText(`“${shared}” published`, { timeout: 15000 });
        // the admin panel: the columns as pivotkit reads them, and the view
        await admin.page.locator("[data-testid=pivot-admin] summary").click();
        await expect(admin.page.locator("[data-testid=pivot-admin-columns]")).toContainText("Opened");
        await expect(admin.page.locator("[data-testid=pivot-admin-columns]")).toContainText("date");
        await expect(admin.page.locator("[data-testid=pivot-admin-view]")).toContainText('"rows"');
        await expect(admin.page.locator("[data-testid=pivot-admin-server]")).toContainText("ms");

        // the reader: the shared view read-only, no publish, no admin panel; own views saved on the server
        const reader = await signIn(browser, auth.reader);
        await expect(reader.page.locator("[data-testid=pivot-admin]")).toHaveCount(0);
        menu = await openViews(reader.report);
        await expect(menu.locator(`[data-testid='saved-view-${shared}']`)).toBeVisible();
        await expect(menu.locator(`[data-testid='delete-view-${shared}']`)).toHaveCount(0);
        await expect(menu.locator("[data-testid^=publish-view-]")).toHaveCount(0);
        await expect(menu.locator("[data-testid=store-note]")).toHaveCount(0);
        await openSaveAs(menu);
        await menu.locator("[data-testid=saved-view-name]").fill(own);
        // the Save button, not Enter: the lazily loaded menu may move the focus while it renders
        await menu.getByRole("button", { name: "Save", exact: true }).click();
        await expect(reader.report.locator(".pk-toast-dock")).toContainText(`“${own}” saved`, { timeout: 15000 });
        await expect(menu).toBeHidden();
        // a forged request: the reader's delete sent for the shared view; the server refuses it
        await reader.page.route(/onDeleteTemplate/, (route) => route.continue({ postData: JSON.stringify({ name: shared, scope: "shared" }) }));
        menu = await openViews(reader.report);
        await menu.locator(`[data-testid='delete-view-${own}']`).click();
        await menu.locator("[data-testid=confirm-delete]").click();
        await expect(reader.report.locator(".pk-toast-dock")).toContainText("Only admins can change shared views.", { timeout: 15000 });
        await reader.page.unroute(/onDeleteTemplate/);
        // after a reload both are still there: the own view from the server, the shared one untouched
        await reloadReport(reader);
        menu = await openViews(reader.page.locator(REPORT));
        await expect(menu.locator(`[data-testid='saved-view-${shared}']`)).toBeVisible();
        await menu.locator(`[data-testid='delete-view-${own}']`).click();
        await menu.locator("[data-testid=confirm-delete]").click();
        await expect(reader.page.locator(`${REPORT} .pk-toast-dock`)).toContainText(`“${own}” deleted`, { timeout: 15000 });

        // the admin deletes the shared view and the own one
        await reloadReport(admin);
        // the shared view and the admin's own one have the same name: one after the other
        for (const left of [1, 0]) {
            menu = await openViews(admin.page.locator(REPORT));
            await menu.locator(`[data-testid='delete-view-${shared}']`).first().click();
            // the server's answer, not the toast: the first delete's toast may still be shown
            const answered = admin.page.waitForResponse((r) => /onDeleteTemplate/.test(r.url()), { timeout: 15000 });
            await menu.locator("[data-testid=confirm-delete]").click();
            expect((await answered).ok()).toBe(true);
            await expect(menu.locator(`[data-testid='saved-view-${shared}']`)).toHaveCount(left);
            await admin.page.keyboard.press("Escape");
        }
        // gone on the server too
        await reloadReport(admin);
        menu = await openViews(admin.page.locator(REPORT));
        await expect(menu.locator(`[data-testid='saved-view-${shared}']`)).toHaveCount(0);
        expect(admin.errors).toEqual([]);
        expect(reader.errors).toEqual([]);
        await admin.context.close();
        await reader.context.close();
    });
    test("Save and a confirmed Save as replace the reader's own view: one entry, the change kept", async ({ browser }) => {
        const name = `Saved over ${test.info().project.name} ${Date.now()}`;
        const reader = await signIn(browser, auth.reader);
        try {
            await saveAs(reader, name);
            await load(reader, name);
            // a change, then Save "..." of the loaded view
            await reader.report.locator("[data-testid=show-chart]").click();
            let menu = await openViews(reader.report);
            const saved = answer(reader.page, "onSaveTemplate");
            await menu.locator("[data-testid=save-loaded]").click();
            expect((await saved).ok()).toBe(true);
            await reloadReport(reader);
            menu = await openViews(reader.report);
            await expect(entries(menu, name)).toHaveCount(1);
            await reader.page.keyboard.press("Escape");
            await load(reader, name);
            await expect(reader.report.locator("[data-testid=show-chart]")).toHaveAttribute("aria-selected", "true");

            // Save as with the same name asks first; Replace keeps one entry, with the new view
            await reader.report.locator("[data-testid=show-table]").click();
            await saveAs(reader, name, { replace: true });
            await reloadReport(reader);
            menu = await openViews(reader.report);
            await expect(entries(menu, name)).toHaveCount(1);
            await reader.page.keyboard.press("Escape");
            await load(reader, name);
            await expect(reader.report.locator("[data-testid=show-table]")).toHaveAttribute("aria-selected", "true");
            expect(reader.errors).toEqual([]);
        } finally {
            await removeViews(reader, [name]);
            await reader.context.close();
        }
    });

    test("an admin's Save on a shared view asks, then replaces it for everyone: one shared entry, changed", async ({ browser }) => {
        const name = `Shared saved over ${test.info().project.name} ${Date.now()}`;
        const admin = await signIn(browser, auth.admin);
        try {
            await saveAs(admin, name);
            let menu = await openViews(admin.report);
            const published = answer(admin.page, "onPublishTemplate");
            await menu.locator(`[data-testid='publish-view-${name}']`).click();
            await menu.locator("[data-testid=confirm-publish]").click();
            expect((await published).ok()).toBe(true);
            await reloadReport(admin);
            // the shared view (listed first), changed, then Save "..." with the question for everyone
            await load(admin, name);
            await admin.report.locator("[data-testid=show-chart]").click();
            menu = await openViews(admin.report);
            await menu.locator("[data-testid=save-loaded]").click();
            await expect(menu.locator("[data-testid=replace-shared-confirm]")).toBeVisible();
            const replaced = answer(admin.page, "onPublishTemplate");
            await menu.locator("[data-testid=confirm-replace-shared]").click();
            expect((await replaced).ok()).toBe(true);

            // a reader sees one shared view of the name, with the change
            const reader = await signIn(browser, auth.reader);
            try {
                menu = await openViews(reader.report);
                await expect(entries(menu, name)).toHaveCount(1);
                await reader.page.keyboard.press("Escape");
                await load(reader, name);
                await expect(reader.report.locator("[data-testid=show-chart]")).toHaveAttribute("aria-selected", "true");
                expect(reader.errors).toEqual([]);
            } finally {
                await reader.context.close();
            }
            // the admin: the shared view and the own one of the same name, no third
            await reloadReport(admin);
            menu = await openViews(admin.report);
            await expect(entries(menu, name)).toHaveCount(2);
            expect(admin.errors).toEqual([]);
        } finally {
            await removeViews(admin, [name]);
            await admin.context.close();
        }
    });

    test("the report is usable while its saved views load and when they cannot be loaded; Try again gets them", async ({ browser }) => {
        const name = `Loaded later ${test.info().project.name} ${Date.now()}`;
        const reader = await signIn(browser, auth.reader);
        const notice = reader.page.getByTestId("pivot-store-notice");
        try {
            await saveAs(reader, name);
            // the store answers late, then with an error
            let answerNow;
            const asked = new Promise((resolve) => (answerNow = resolve));
            await reader.page.route(/onListTemplates/, async (route) => {
                await asked;
                await route.fulfill({ contentType: "application/json", body: JSON.stringify([{ templates: "[]", failed: true }]) });
            });
            await reader.page.reload();
            await expect(reader.report).toBeVisible({ timeout: 30000 });
            let menu = await openViews(reader.report);
            await expect(menu).toContainText("Loading saved views");
            // without the list a view of the same name would be replaced unasked
            await expect(menu.locator("[data-testid=save-as]")).toHaveCount(0);
            await expect(notice).toHaveCount(0);
            await reader.page.keyboard.press("Escape");
            answerNow();
            await expect(notice).toContainText("Saved views could not be loaded. You can keep working with the report.");
            await reader.report.locator("[data-testid=show-chart]").click();
            await expect(reader.report.locator("[data-testid=show-chart]")).toHaveAttribute("aria-selected", "true");
            menu = await openViews(reader.report);
            await expect(menu).toContainText("Saved views could not be loaded.");
            await expect(menu.locator("[data-testid=save-as]")).toHaveCount(0);
            await reader.page.keyboard.press("Escape");
            // the store works again; the reader's own view of the report stays as it is
            await reader.page.unroute(/onListTemplates/);
            await notice.getByRole("button", { name: "Try again" }).click();
            await expect(notice).toHaveCount(0, { timeout: 30000 });
            await expect(reader.report.locator("[data-testid=show-chart]")).toHaveAttribute("aria-selected", "true");
            menu = await openViews(reader.report);
            await expect(entries(menu, name)).toHaveCount(1);
            await expect(menu.locator("[data-testid=save-as]")).toBeVisible();
            expect(reader.errors).toEqual([]);
        } finally {
            await reader.page.unroute(/onListTemplates/);
            await removeViews(reader, [name]);
            await reader.context.close();
        }
    });

    test("names that differ only in case are two views", async ({ browser }) => {
        const stamp = `${test.info().project.name} ${Date.now()}`;
        const upper = `Case View ${stamp}`;
        const lower = `case view ${stamp}`;
        const reader = await signIn(browser, auth.reader);
        try {
            await saveAs(reader, upper);
            // no question: pivotkit compares names in their case, and so does the server
            await saveAs(reader, lower);
            await reloadReport(reader);
            const menu = await openViews(reader.report);
            await expect(entries(menu, upper)).toHaveCount(1);
            await expect(entries(menu, lower)).toHaveCount(1);
            expect(reader.errors).toEqual([]);
        } finally {
            await removeViews(reader, [upper, lower]);
            await reader.context.close();
        }
    });
});
