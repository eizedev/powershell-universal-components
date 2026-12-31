// The documentation site in a real browser: every live example on every page must render, size itself
// to its container and draw values, follow the site's light/dark switch, turn a real mouse click into
// the payload PowerShell would get, and export its rows. Build first: docs/site/Build-Site.ps1, then
// zensical build (see docs/development/index.md).
import { test, expect } from "@playwright/test";
import { focusRingProblems, decodePng } from "./focus-ring.mjs";
import { collectPageErrors, ofTheTestBrowser } from "./page-errors.mjs";
import { remounted } from "./remount.mjs";
import { readFileSync } from "node:fs";
import { expectChartType, openSaveAs, openViews } from "./pivot-menus.mjs";
import { CSV, dropFiles, fileOf, openDataMenu, pickFile } from "./pivot-import.mjs";
import { colorScaleCells, resolvedColor, workbookScaleColors } from "./pivot-colors.mjs";
// the component's own link and storage format, so the tests write views exactly as the report does
// (prepare.js is no public API; a change there changes these tests with it)
import { parseView, readLinkView, writeLinkView, writeStoredView } from "../../modules/PowerShellUniversal.Component.Pivot/Components/prepare.js";

// the pages of the built site, as paths ("/echarts/bars/")
const pages = [...readFileSync(new URL("../../site/sitemap.xml", import.meta.url), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);

// every example placeholder with what the tests compare (the ECharts instance hangs on its element)
function examplesState(page) {
    return page.evaluate(() => [...document.querySelectorAll(".psu-example")].map((el) => {
        const id = el.getAttribute("data-example");
        if (el.querySelector("perspective-viewer")) {
            return { id, perspective: true };
        }
        // the pivot report and its placeholder are drawn into a shadow root of the example
        const pivot = el.shadowRoot;
        // the pivot report's placeholder: the report's frame, busy
        if (pivot && pivot.querySelector(".ud-pivot-placeholder .pk-skeleton")) {
            return { id, placeholder: true };
        }
        // the pivot report: rendered once its table, or its chart with the chart's canvas, is there
        // (a start view that opens the chart loads ECharts after the result region shows)
        if (pivot && pivot.querySelector(".pk-root .pk-result [data-testid=pivot-chart]") && !pivot.querySelector(".pk-result canvas")) {
            return { id, pending: true };
        }
        if (pivot && pivot.querySelector(".pk-root .pk-result")) {
            return { id, pivot: true, cells: pivot.querySelectorAll(".pk-result td").length, chart: Boolean(pivot.querySelector(".pk-result canvas")), firstSteps: Boolean(pivot.querySelector(".pk-result .pk-empty")) };
        }
        // the event calendar: drawn once its events are there
        if (el.querySelector(".udec")) {
            const events = el.querySelectorAll(".udec .udec-event").length;
            return events ? { id, calendar: true, events } : { id, pending: true };
        }
        // the survey form: drawn once its first field is there
        if (el.querySelector(".udsv")) {
            return el.querySelector(".udsv .sd-question") ? { id, survey: true } : { id, pending: true };
        }
        // the media components: drawn at once
        if (el.querySelector(".udmd")) return { id, media: true };
        // the Gantt chart: drawn once its first bar is there
        if (el.querySelector(".udgt")) return el.querySelector(".udgt .wx-bar") ? { id, gantt: true } : { id, pending: true };
        // a barcode: drawn at once
        if (el.querySelector(".udbarcode")) {
            const picture = el.querySelector(".udbarcode-picture");
            return { id, barcode: true, drawn: Boolean(picture?.querySelector("path") && picture.getBoundingClientRect().height) };
        }
        // the small page an example of the tour module explains
        if (el.querySelector(".psu-parts")) {
            return { id, tour: true, parts: el.querySelectorAll(".psu-parts > *").length };
        }
        const d = [...el.querySelectorAll("div")].find((x) => x.echarts);
        if (!d) {
            return { id, error: el.querySelector(".psu-example-error") ? el.textContent : null, pending: true };
        }
        const c = d.echarts;
        const o = c.getOption();
        return {
            id,
            width: d.clientWidth,
            canvasWidth: c.getWidth(),
            series: (o.series || []).length,
            // values the series draw: their own data, or the rows of a dataset they read
            points: (o.series || []).reduce((n, s) => n + [].concat(s.data || []).length, 0) + [].concat(o.dataset || []).reduce((n, x) => n + [].concat(x.source || []).length, 0),
            colors: (o.color || []).length,
            textColor: o.textStyle && o.textStyle.color,
            // the text an empty chart shows in place of series (-EmptyText)
            empty: [].concat(o.graphic || []).flatMap((g) => [].concat(g.elements || g)).map((g) => g.style && g.style.text).find(Boolean) || null
        };
    }));
}

// errors of the page itself; the repository facts in the header come from api.github.com, which may
// answer 404 or rate-limit (403 or 429) without anything being wrong with the site. The browser's
// "Failed to load resource" message names the address only in its location, not in its text.
function collectErrors(page) {
    const errors = collectPageErrors(page, test.info());
    page.on("console", (m) => {
        if (m.type() === "error" && !ofTheTestBrowser(m.text()) && !/api\.github\.com/.test(`${m.text()} ${m.location().url}`)) errors.push(m.text());
    });
    page.on("response", (r) => {
        if (r.status() >= 400 && !r.url().includes("api.github.com")) errors.push(`${r.status()} ${r.url()}`);
    });
    return errors;
}

// charts and reports are created after charts.js, examples.json and their lazy chunks are loaded, all
// on the page's main thread (six reports on /pivot/); under load that can take longer than an
// assertion's 5 s. After a goto or a reload, wait until every example has drawn (the loading skeleton
// of /pivot/data/ counts as drawn).
async function examplesRendered(page) {
    const count = await page.locator(".psu-example").count();
    await expect.poll(async () => (await examplesState(page)).filter((e) => !e.pending).length, { timeout: 30000 }).toBe(count);
    return count;
}

async function openPage(page, path) {
    await page.goto(path);
    return examplesRendered(page);
}

test("the site has its pages", () => {
    expect(pages.length).toBeGreaterThan(20);
    expect(pages).toContain("/echarts/");
    expect(pages).toContain("/perspective/");
    expect(pages).toContain("/pivot/");
});

// saves the report's view under a name through the Views menu's Save as level (pivot-menus.mjs)
async function saveView(report, name) {
    const menu = await openViews(report);
    await openSaveAs(menu);
    await menu.locator("[data-testid=saved-view-name]").fill(name);
    await menu.locator("[data-testid=saved-view-name]").press("Enter");
}

test("every live example is labelled as live, and the start page and each module overview lead to Try it live", async ({ page }) => {
    for (const [path, section] of [["/echarts/", "echarts"], ["/pivot/", "pivot"], ["/eventcalendar/", "event-calendar"], ["/perspective/", "perspective"], ["/survey/", "survey"], ["/media/", "media"], ["/gantt/", "gantt"], ["/tour/", "tour"], ["/barcode/", "barcode"]]) {
        const count = await openPage(page, path);
        expect(count, path).toBeGreaterThan(0);
        await expect(page.locator(".psu-example-label + .psu-example"), path).toHaveCount(count);
        await expect(page.locator(".psu-example-label").first()).toHaveText("Live example: the real component, running in your browser. Try it.");
        const button = page.locator(".md-content a.md-button", { hasText: "Try it live" });
        expect(new URL(await button.evaluate((a) => a.href)).hash, path).toBe(`#${section}`);
    }
    await page.goto("/");
    await expect(page.locator(".md-content a.md-button", { hasText: "Try it live" })).toBeVisible();
    // the second item of the navigation, after Overview
    const nav = await page.locator(".md-nav--primary > .md-nav__list > .md-nav__item > a.md-nav__link").evaluateAll((links) => [...new Set(links.map((a) => new URL(a.href).pathname))]);
    expect(nav.slice(0, 2)).toEqual(["/", "/try/"]);
});

test("Try it live: one live example per module, in module order, the calendar with a job and its run history open", async ({ page }) => {
    const count = await openPage(page, "/try/");
    expect(count).toBe(9);
    expect(await page.locator(".md-content h2[id]").evaluateAll((hs) => hs.map((h) => h.id))).toEqual(["echarts", "pivot", "event-calendar", "perspective", "survey", "media", "gantt", "tour", "barcode"]);
    await expect(page.locator(".psu-example-label + .psu-example")).toHaveCount(9);
    const calendar = page.locator(".psu-example[data-select] .udec");
    await expect(calendar.locator(".udec-panel-title")).toHaveText("Backup databases");
    // the run history inside the panel's visible part, not below its fold
    const hidden = await calendar.evaluate((root) => {
        const body = root.querySelector(".udec-panel-body").getBoundingClientRect();
        return root.querySelector(".udec-history").getBoundingClientRect().bottom - body.bottom;
    });
    expect(hidden).toBeLessThanOrEqual(0);
});

test("Try it live: a link to a module ends at its heading once every example is drawn, and lets the reader scroll away", async ({ page }) => {
    for (const id of ["pivot", "survey", "barcode"]) {
        await page.goto("about:blank");
        await page.goto(`/try/#${id}`);
        await expect.poll(() => page.locator(".psu-example").evaluateAll((all) => all.filter((e) => e.offsetHeight < 50).length), { timeout: 30000 }).toBe(0);
        await page.waitForLoadState("networkidle");
        const heading = page.locator(`h2#${id}`);
        await expect(heading).toBeInViewport();
        // below the site's header, or as far down as the page goes
        const place = () => heading.evaluate((h) => ({ top: h.getBoundingClientRect().top, end: window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2 }));
        await expect.poll(async () => { const { top, end } = await place(); return top >= 0 && (top < 150 || end); }).toBe(true);
    }
    // without a heading in the address the page stays at its top, though a task of the Gantt chart is selected
    await page.goto("about:blank");
    await page.goto("/try/");
    await expect(page.locator(".psu-example .udgt .wx-table .wx-selected").first()).toBeAttached({ timeout: 30000 });
    await page.waitForLoadState("networkidle");
    // the chart takes the page along for a moment, until the page puts it back
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await page.goto("about:blank");
    await openPage(page, "/try/#pivot");
    await page.waitForLoadState("networkidle");
    await page.mouse.move(20, 400);
    // a busy WebKit moves the page first and tells it of the wheel later. Until then the page still holds its heading,
    // and can take a turn back once, also a moment after the top was in view: wait until it knows and stands still,
    // and turn again when that happened
    await page.evaluate(() => { window.turned = new Promise((done) => window.addEventListener("wheel", () => done(true), { once: true, passive: true })); });
    await expect(async () => {
        await page.mouse.wheel(0, -10000);
        await page.evaluate(() => window.turned);
        await page.waitForTimeout(500);
        await expect(page.locator("h2#echarts")).toBeInViewport({ timeout: 2000 });
    }).toPass({ timeout: 20000 });
    await page.locator(".psu-example").last().evaluate((el) => { el.style.minHeight = "3000px"; });
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await expect(page.locator("h2#echarts")).toBeInViewport();
});

test("Try it live: a link to a module holds its heading while an example takes long to load, and an odd address stops no example", async ({ page }) => {
    await page.route("**/assets/charts/*.js", async (route) => {
        if (!route.request().url().endsWith("/charts.js")) await new Promise((done) => setTimeout(done, 5000));
        await route.continue();
    });
    await page.goto("/try/#survey", { waitUntil: "domcontentloaded" });
    // without the browser's own scroll anchoring, which hides the problem where it exists
    await page.addStyleTag({ content: "* { overflow-anchor: none !important; }" });
    await expect(page.locator(".psu-example")).toHaveCount(9);
    await examplesRendered(page);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h2#survey")).toBeInViewport();
    await page.unroute("**/assets/charts/*.js");
    await page.goto("about:blank");
    expect(await openPage(page, "/try/#100%")).toBe(9);
});

test("Try it live: the examples show the same English texts in a German browser", async ({ browser }) => {
    // every text and name of the components' own controls, inside their shadow roots too
    const texts = async (locale) => {
        const context = await browser.newContext({ locale });
        const page = await context.newPage();
        await page.goto("/try/");
        const found = [];
        // Perspective has no -Locale and no texts in another language; its toolbar comes late in Firefox
        for (const example of await page.locator(".psu-example[data-example]:not([data-example='how-warm-is-a-sunny-day'])").all()) {
            await example.scrollIntoViewIfNeeded();
            await expect(example.locator("button, canvas, svg").filter({ visible: true }).first()).toBeVisible({ timeout: 30000 });
            found.push(await example.evaluate((el) => {
                const names = (node) => [...node.querySelectorAll("*")].flatMap((e) => [
                    e.getAttribute("aria-label"), e.getAttribute("title"), e.getAttribute("placeholder"),
                    e.tagName === "BUTTON" ? e.textContent.trim() : null, ...(e.shadowRoot ? names(e.shadowRoot) : []),
                ]).filter(Boolean);
                return `${el.dataset.example}: ${[...new Set(names(el))].sort().join(" | ")}`;
            }));
        }
        // the buttons of a tour's window show once it runs, on the page's body
        await page.getByRole("button", { name: "Show me around" }).click();
        await expect(page.locator(".driver-popover button").first()).toBeVisible();
        found.push(...await page.locator(".driver-popover button").allInnerTexts());
        await context.close();
        return found;
    };
    expect(await texts("de-DE")).toEqual(await texts("en-GB"));
});

test("Try it live: More to try leads to every example of the site, each heading once", async ({ page }) => {
    await page.goto("/try/");
    const links = await page.locator(".md-content h2 ~ ul a").evaluateAll((as) => as.map((a) => new URL(a.href)));
    const all = await page.evaluate(() => fetch("/assets/charts/examples.json").then((r) => r.json()));
    // examples under one heading share its entry
    expect(new Set(links.map(String)).size).toBe(links.length);
    const found = new Set();
    // one load per page; the placeholders are in the page's HTML before any component draws
    for (const [path, hashes] of Map.groupBy(links, (url) => url.pathname)) {
        await page.goto(path, { waitUntil: "domcontentloaded" });
        for (const { hash } of hashes) {
            // the examples between the link's heading (or the page title) and the next heading of its level or higher
            const ids = await page.evaluate((hash) => {
                const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : document.querySelector(".md-content h1");
                if (!target) return null;
                const level = Number(target.tagName.slice(1));
                const out = [];
                for (let n = target.nextElementSibling; n && !(/^H[1-6]$/.test(n.tagName) && Number(n.tagName.slice(1)) <= level); n = n.nextElementSibling) {
                    out.push(...[...(n.matches(".psu-example") ? [n] : n.querySelectorAll(".psu-example"))].map((e) => e.dataset.example));
                }
                return out;
            }, hash);
            expect(ids?.length, `${path}${hash}`).toBeGreaterThan(0);
            ids.forEach((id) => found.add(id));
        }
    }
    expect([...found].sort()).toEqual(Object.keys(all).sort());
});

// scrolls an element to the middle of the window and waits until it stops moving (examples above it
// still drawing push it down), so a click by position lands on it
async function centredAtRest(locator) {
    await locator.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect.poll(() => locator.evaluate((el) => new Promise((done) => {
        const top = el.getBoundingClientRect().top;
        requestAnimationFrame(() => requestAnimationFrame(() => done(el.getBoundingClientRect().top === top)));
    }))).toBe(true);
}

test("Try it live: a link to a page of the app shows where it goes instead of opening it", async ({ page }) => {
    await openPage(page, "/try/");
    const example = page.locator(".psu-example[data-select]:has(.udec)");
    await centredAtRest(example);
    await example.locator(".udec-panel a", { hasText: "CHG0041872" }).click();
    // still on the page; the hash follows the heading in view (navigation.tracking)
    await expect(page).toHaveURL(/\/try\/(#[\w-]*)?$/);
    await expect(page.locator(".psu-example[data-select] + .psu-event")).toHaveText(/In your app this link opens \/ops\/changes\/CHG0041872\./);
});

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

    // the dark page exports the light theme's colours: pivotkit's heat colours, not red, not the dark ones
    const exportScale = async () => {
        await report.locator("[data-testid=export]").click();
        const [download] = await Promise.all([page.waitForEvent("download"), page.locator("[data-testid=export-xlsx]").click()]);
        return workbookScaleColors(download);
    };
    expect(await exportScale()).toEqual(["EAF1FB", "2A78D6"]);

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
    expect(await exportScale()).toEqual(["E6EEF7", "003B6F"]);
    await removeStyle();
    await addStyle(corporate({ light: ":root", dark: ':root[data-theme="dark"]' }));
    expect(await exportScale(), "the page's attribute alone: the dark colours land in the file").toEqual(["1A2533", "6FA8DC"]);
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

test("every example on every page renders and draws values, without errors", async ({ page }) => {
    test.setTimeout(240000);
    const errors = collectErrors(page);
    // an example shown twice (on its page and on Try it live) counts once
    const shown = new Set();
    for (const path of pages) {
        await openPage(page, path);
        for (const e of await examplesState(page)) {
            shown.add(e.id);
            if (e.perspective || e.placeholder || e.calendar || e.survey || e.media || e.gantt || e.tour) continue;
            if (e.barcode) {
                expect(e.drawn, `${path} ${e.id} draws a code`).toBe(true);
                continue;
            }
            if (e.pivot) {
                // the one-line example has no start view: the report shows its first steps instead of values
                if (e.id === "pivot-report-from-a-web-api") expect(e.firstSteps, `${path} ${e.id} shows its first steps`).toBe(true);
                else expect(e.cells + (e.chart ? 1 : 0), `${path} ${e.id} draws values`).toBeGreaterThan(0);
                continue;
            }
            // an example without rows shows its -EmptyText instead of series
            if (e.id === "when-there-is-nothing-to-show") expect(e.empty, e.id).toBe("No failed jobs today");
            else {
                expect(e.series, `${path} ${e.id}`).toBeGreaterThan(0);
                expect(e.points, `${path} ${e.id} draws values`).toBeGreaterThan(0);
            }
            expect(Math.abs(e.width - e.canvasWidth), `${e.id} canvas follows its container`).toBeLessThanOrEqual(2);
        }
        // the survey form keeps an empty message box ready, so a screen reader announces its first message
        await expect(page.locator(".psu-example [role=alert]:not(.udsv-sr:empty), .psu-example-error")).toHaveCount(0);
    }
    // every example of examples.json is on a page (Build-Site.ps1 fails otherwise; this checks the built site)
    const all = await page.evaluate(() => fetch("/assets/charts/examples.json").then((r) => r.json()));
    expect(shown.size).toBe(Object.keys(all).length);
    expect(errors).toEqual([]);
});

test("Event calendar: a click opens the panel and shows the $EventData of -OnEventClick; the calendar follows the switch", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"]');
    const patch = example.locator(".udec-event", { hasText: "Patch window Ring 0" });
    await patch.click();
    await expect(example.locator(".udec-panel")).toContainText("Team Windows");
    await expect(page.locator(".psu-event")).toContainText("-OnEventClick");
    await expect(page.locator(".psu-event pre")).toContainText('"title": "Patch window Ring 0"');
    const color = () => example.locator(".udec").evaluate((el) => getComputedStyle(el).color);
    const before = await color();
    await page.locator("[data-md-component=palette] label:visible").first().click();
    await expect.poll(color).not.toBe(before);
    expect(errors).toEqual([]);
});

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

/** An example of the tour module and the window of its tour or highlight. */
function tourExample(page, id) {
    const example = page.locator(`[data-example="${id}"]`);
    const window = page.locator(".driver-popover:not(.driver-hint-popover)");
    return { example, window, press: (name) => example.getByRole("button", { name, exact: true }).click() };
}

test("Tour: the keyboard leads through a tour, Escape ends it, and the focus comes back", async ({ page }) => {
    const errors = collectErrors(page);
    // driver.js takes no key while the light moves from step to step
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openPage(page, "/tour/");
    const { example, window } = tourExample(page, "how-does-a-new-colleague-find-their-way-around");
    const start = example.getByRole("button", { name: "Show me around" });
    // the keyboard's way: a click in WebKit gives a button no focus
    await start.focus();
    await page.keyboard.press("Enter");
    const hasFocus = () => window.evaluate((el) => el.contains(document.activeElement));
    await expect(window).toContainText("1 of 4");
    await expect.poll(hasFocus).toBe(true);
    // driver.js takes no key in the first frames after a window opened, and on a busy machine those take long
    const go = (key, from, to) => expect(async () => {
        if ((await window.textContent()).includes(from)) await page.keyboard.press(key);
        await expect(window).toContainText(to, { timeout: 500 });
    }).toPass();
    await go("ArrowRight", "1 of 4", "Finds a machine");
    await expect.poll(hasFocus).toBe(true);
    await go("ArrowLeft", "2 of 4", "1 of 4");
    await page.keyboard.press("Escape");
    await expect(window).toHaveCount(0);
    await expect(start).toBeFocused();
    expect(errors).toEqual([]);
});

test("Tour: an action step waits for the right value and says what is wrong", async ({ page }) => {
    await openPage(page, "/tour/steps/");
    const { example, window, press } = tourExample(page, "how-does-someone-learn-a-form-by-using-it");
    await press("Show me how");
    await expect(window).toContainText("Choose Lab.");
    await example.locator("select").selectOption("paris");
    await expect(window).toContainText("Please choose Lab for this first order.");
    await example.locator("select").selectOption("lab");
    await expect(window).toContainText("Type srv- and two digits.");
    // back at a step that is done already, the reader is not held
    await window.getByRole("button", { name: "Back" }).click();
    await expect(window).toContainText("1 of 4");
    await expect(window).not.toContainText("Choose Lab.");
    await window.getByRole("button", { name: "Next" }).click();
    await expect(window).toContainText("Type srv- and two digits.");
    await example.locator("#machine").pressSequentially("srv-0");
    await expect(window).toContainText("2 of 4");
    await example.locator("#machine").pressSequentially("7");
    await expect(window).toContainText("3 of 4");
    await press("Order");
    await expect(window).toContainText("That was it");
    await window.getByRole("button", { name: "Done" }).click();
    await expect(window).toHaveCount(0);
});

test("Tour: Got it takes a hint away, a script brings it back; a highlight ends with Escape", async ({ page }) => {
    await openPage(page, "/tour/hints/");
    const hints = tourExample(page, "what-is-new-on-this-page");
    const points = page.locator(".driver-hint");
    await expect(points).toHaveCount(2);
    // a point shows only while its component is on the screen
    await expect(points.first()).toBeHidden();
    await hints.example.scrollIntoViewIfNeeded();
    await expect(points.first()).toBeVisible();
    const hint = page.locator(".driver-hint-popover");
    await points.first().click();
    await hint.getByRole("button", { name: "Close" }).click();
    await expect(hint).toHaveCount(0);
    await expect(points).toHaveCount(2);
    await points.first().click();
    await hint.getByRole("button", { name: "Got it" }).click();
    await expect(points).toHaveCount(1);
    await hints.press("Show again");
    await expect(points).toHaveCount(2);
    const look = tourExample(page, "which-field-is-it-about");
    await look.press("What is missing?");
    await expect(look.window.getByRole("link", { name: "How changes work" })).toBeVisible();
    // the line that a dark page needs runs around the light, not around the window
    const field = await page.locator(".driver-active-element").boundingBox();
    const line = await page.locator(".udtour-ring").boundingBox();
    expect(line.x).toBeLessThan(field.x);
    expect(line.x + line.width).toBeGreaterThan(field.x + field.width);
    expect(line.width).toBeLessThan(field.width + 30);
    await page.keyboard.press("Escape");
    await expect(look.window).toHaveCount(0);
});

test("Tour: a highlight waits for a component that is not on the page yet, and the page stays usable", async ({ page }) => {
    await openPage(page, "/tour/hints/");
    const { example, window, press } = tourExample(page, "which-field-is-it-about");
    await expect(example.locator("#change")).toBeVisible();
    const show = (display) => example.evaluate((el, value) => el.querySelector("#change").parentElement.style.setProperty("display", value), display);
    await show("none");
    await press("What is missing?");
    await example.locator("#owner").click();
    await expect(example.locator("#owner")).toBeFocused();
    await expect(window).toHaveCount(0);
    await show("");
    await expect(window).toContainText("Production needs one");
    await expect(page.locator(".driver-active-element").locator("#change")).toBeVisible();
    // the page grows above it, and the light goes along
    const gap = async () => (await page.locator(".udtour-ring").boundingBox()).y - (await page.locator(".driver-active-element").boundingBox()).y;
    const before = await gap();
    await example.evaluate((el) => el.style.setProperty("padding-top", "60px"));
    await expect.poll(async () => Math.abs((await gap()) - before)).toBeLessThan(2);
    // gone, the window stands in the middle and nothing is lit, also after a scroll
    await show("none");
    await expect(page.locator("html")).toHaveClass(/udtour-lost/);
    await page.mouse.wheel(0, 40);
    const lights = () => page.locator(".driver-overlay path").first().evaluate((path) => path.getAttribute("d").split("M").length - 2);
    await expect.poll(lights).toBe(0);
    const { width, height } = page.viewportSize();
    await expect.poll(async () => {
        const box = await window.boundingBox();
        return Math.max(Math.abs(box.x + box.width / 2 - width / 2), Math.abs(box.y + box.height / 2 - height / 2));
    }).toBeLessThan(12);
    await show("");
    await expect.poll(lights).toBe(1);
    await expect.poll(async () => Math.abs((await gap()) - before)).toBeLessThan(2);
    await page.keyboard.press("Escape");
    await expect(window).toHaveCount(0);
    // while it waits, Escape belongs to the app
    await show("none");
    await press("What is missing?");
    await page.evaluate(() => document.addEventListener("keydown", ({ key }) => (document.body.dataset.heard = key), { once: true }));
    await page.keyboard.press("Escape");
    await expect(page.locator("body")).toHaveAttribute("data-heard", "Escape");
    await show("");
    await expect(window).toBeVisible();
});

test("Tour: a checklist item starts its tour and gets its tick at the end of it", async ({ page }) => {
    await openPage(page, "/tour/checklist/");
    const { window, press } = tourExample(page, "what-does-a-new-colleague-do-first");
    await press("Open the list");
    const list = page.locator(".driver-checklist-panel");
    await expect(list).toContainText("0 of 3");
    await list.getByRole("button", { name: /Take the tour/ }).click();
    await expect(window).toContainText("1 of 2");
    await window.getByRole("button", { name: "Next" }).click();
    await window.getByRole("button", { name: "Done" }).click();
    await expect(list).toContainText("1 of 3");
});

test("Tour: the page keeps the windows on a phone's screen, and the site's typography stays out of them", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 700 });
    await openPage(page, "/tour/themes/");
    const { window, press } = tourExample(page, "how-does-a-tour-take-my-app-s-colours");
    await press("Start");
    await expect(window).toBeVisible();
    // the light and the window move for a moment
    await expect.poll(() => window.evaluate((el) => { const box = el.getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth && box.top >= 0 && box.bottom <= innerHeight; })).toBe(true);
    const next = window.getByRole("button", { name: "Next" });
    expect(await next.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(27, 122, 53)");
    expect(await next.evaluate((el) => getComputedStyle(el).borderRadius)).toBe("16px");
});

test("Reference: a placeholder of the help, such as <Name>, is text and no HTML tag", async ({ page }) => {
    for (const path of pages.filter((p) => p.endsWith("/reference/"))) {
        await page.goto(path);
        const tags = await page.locator("article *").evaluateAll((all) => all.filter((el) => el instanceof HTMLUnknownElement).map((el) => el.outerHTML.slice(0, 80)));
        expect(tags, path).toEqual([]);
    }
    await page.goto("/survey/reference/");
    await expect(page.locator("article")).toContainText("$EventData.Context.<Name>");
});

// Zensical's instant navigation swaps the page without a reload and removes the <style> elements a
// script added to <head>; the components' chunks are loaded only once
async function switchPage(page, href) {
    const old = await page.locator(".psu-example").first().elementHandle();
    await page.locator(`nav.md-nav a[href$="${href}"]`).first().click();
    await page.waitForURL(`**/${href}`);
    // the address can change before the content: wait until the old page's examples are gone
    await page.waitForFunction((el) => !el.isConnected, old);
    return examplesRendered(page);
}

test("Event calendar, Perspective and Survey keep their styles when the site switches pages without a reload", async ({ page }) => {
    const errors = collectErrors(page);
    // the library's sheet makes .ec a flex box; the module's sheet gives .udec its tokens
    const calendarsStyled = () => page.evaluate(() => [...document.querySelectorAll(".udec")].map((u) => {
        const ec = u.querySelector(".ec");
        return Boolean(ec) && getComputedStyle(ec).display === "flex" && getComputedStyle(u).getPropertyValue("--udec-background").trim() !== "";
    }));
    await openPage(page, "/eventcalendar/");
    expect(await calendarsStyled()).not.toContain(false);
    // two switches: the first page's calendars leave, the next pages' draw with the chunk already loaded
    for (const href of ["eventcalendar/data/", "eventcalendar/panel/"]) {
        await switchPage(page, href);
        const styled = await calendarsStyled();
        expect(styled.length).toBeGreaterThan(0);
        expect(styled).not.toContain(false);
    }
    await openPage(page, "/survey/");
    await switchPage(page, "survey/fields/");
    expect(await page.locator(".udsv").first().evaluate((form) => getComputedStyle(form).getPropertyValue("--udsv-accent").trim())).not.toBe("");
    // Perspective's themes name the viewer's theme in a property of their own
    await openPage(page, "/perspective/");
    await switchPage(page, "perspective/view/");
    const themeName = page.locator("perspective-viewer").first().evaluate((v) => getComputedStyle(v).getPropertyValue("--psp-theme-name"));
    expect(await themeName).not.toBe("");
    expect(errors).toEqual([]);
});

test("a content image opens alone in a dialog; the button, Escape, a click beside it and back close it, also after an in-site switch", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/eventcalendar/");
    // the theme hides one image of each light and dark pair
    const images = page.locator("article img.image-zoom");
    const shown = page.locator("article img.image-zoom:visible");
    await expect(images).toHaveCount(4);
    await expect(shown).toHaveCount(2);
    await expect(shown.first()).toHaveAttribute("src", /#only-light$/);
    const dialog = page.locator("dialog.image-zoom");
    const big = dialog.locator("img");
    await page.evaluate(() => (document.querySelector("article h1").dataset.kept = "yes"));
    // by keyboard: Enter opens, the focus is on Close, Escape closes and the focus returns
    await shown.first().focus();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
    await expect(big).toHaveAttribute("alt", await shown.first().getAttribute("alt"));
    await expect(dialog.getByRole("button", { name: "Close" })).toBeFocused();
    const box = await big.boundingBox();
    expect(box.width).toBeGreaterThan(1300);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(shown.first()).toBeFocused();
    // a click beside the image, the Close button, and the browser's back, which keeps the page
    await shown.first().click();
    await page.mouse.click(5, 5);
    await expect(dialog).toBeHidden();
    await shown.last().click();
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
    await shown.first().click();
    await page.goBack();
    await expect(dialog).toBeHidden();
    expect(new URL(page.url()).pathname).toBe("/eventcalendar/");
    expect(await page.evaluate(() => document.querySelector("article h1").dataset.kept)).toBe("yes");
    // the dark theme shows the dark image; after an in-site switch away and back the images open again
    await page.locator("[data-md-component=palette] label:visible").first().click();
    await expect(shown.first()).toHaveAttribute("src", /#only-dark$/);
    await switchPage(page, "eventcalendar/data/");
    await switchPage(page, "eventcalendar/");
    await expect(shown).toHaveCount(2);
    await shown.first().click();
    await expect(dialog).toBeVisible();
    await expect(big).toHaveAttribute("src", /eventcalendar-month-dark\.png$/);
    await page.keyboard.press("Escape");
    expect(errors).toEqual([]);
});

test("a picture of a live example keeps its click: the site's picture view leaves it alone", async ({ page }) => {
    for (const path of ["/try/", "/media/carousel/", "/media/pictures/"]) {
        await openPage(page, path);
        const pictures = page.locator(".psu-example img[alt]:not([alt=''])");
        await expect(pictures.first()).toBeAttached();
        // image-zoom.js marks new pictures in the next frame
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
        await expect(page.locator(".psu-example img.image-zoom"), path).toHaveCount(0);
    }
});

test("Event calendar: every control shows its whole focus ring, light and dark, wide and narrow; the calendar does not overflow", async ({ page }) => {
    for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await openPage(page, "/eventcalendar/");
        // the site's "Back to top" button floats over the page while it scrolls up: not the calendar's. The
        // line of the current time crosses an event only at some hours of the day
        await page.addStyleTag({ content: ".md-top, .udec-ec-now { display: none !important; }" });
        const calendar = '[data-example="which-maintenance-windows-overlap-this-week"] .udec';
        await page.locator(`${calendar} .udec-event`).first().click();
        for (const mode of ["light", "dark"]) {
            if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== mode) {
                await page.locator("[data-md-component=palette] label:visible").first().click();
                await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe(mode);
            }
            const { problems, checked } = await focusRingProblems(page, calendar);
            expect(problems, `${width}px ${mode}`).toEqual([]);
            expect(checked).toBeGreaterThan(8);
        }
    }
    // the month's links sit flush in its scrolling box
    const { frame, show } = await openMonth(page);
    await page.addStyleTag({ content: ".md-top { display: none !important; }" });
    await frame({ "--psu-calendar-height": "680px" });
    await show(["2026-08-03", "2026-08-31"], 25);
    const month = await focusRingProblems(page, '[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    expect(month.problems, "month").toEqual([]);
});

test("Event calendar: Tab follows the toolbar's visual order, a view and Today work, and narrow buttons show their name as a tip", async ({ page, browserName }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-search input").focus();
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    const names = [];
    for (let i = 0; i < 13; i++) {
        names.push(await page.evaluate(() => { const e = document.activeElement; return e.getAttribute("aria-label") || e.innerText.trim() || e.tagName; }));
        await page.keyboard.press(tab);
    }
    const title = example.locator(".udec-title");
    const view = (name) => example.locator(".udec-views").getByRole("button", { name, exact: true });
    const week = await title.innerText();
    // Today is off while the shown week holds today (the site's pages show the current week)
    await expect(example.getByRole("button", { name: "Today" })).toBeDisabled();
    expect(names).toEqual(["INPUT", "Patch window", "Maintenance", "Backup", "Export", "Enlarge", "Full screen", "Previous week", "Next week", "Timeline", "Week", "Month", "List"]);
    // the views: the active one pressed; back and Today move the period and return to it
    await view("Month").click();
    await expect(view("Month")).toHaveAttribute("aria-pressed", "true");
    await expect(view("Week")).toHaveAttribute("aria-pressed", "false");
    await view("Week").click();
    await expect(title).toHaveText(week);
    await example.getByRole("button", { name: "Previous week" }).click();
    await expect(title).not.toHaveText(week);
    await expect(example.getByRole("button", { name: "Today" })).toBeEnabled();
    await example.getByRole("button", { name: "Today" }).click();
    await expect(title).toHaveText(week);
    // enlarged, the whole toolbar stays
    await example.getByRole("button", { name: "Enlarge" }).click();
    await expect(example.getByRole("group", { name: "Filter by type" })).toBeVisible();
    await expect(example.getByRole("button", { name: "Export" })).toBeVisible();
    await example.getByRole("button", { name: "Reduce" }).click();
    // narrow: only icons, the name as a tip on focus; Today keeps its text
    await page.setViewportSize({ width: 400, height: 900 });
    await expect(example.locator(".udec-today .udec-label")).not.toHaveCSS("position", "absolute");
    const month = view("Month");
    await expect(month.locator(".udec-label")).toHaveCSS("position", "absolute");
    await month.focus();
    await page.keyboard.press(tab);
    await page.keyboard.press(`Shift+${tab}`);
    await expect.poll(() => month.evaluate((e) => getComputedStyle(e, "::after").display)).toBe("block");
    expect(await month.evaluate((e) => getComputedStyle(e, "::after").content)).toMatch(/^"Month"/);
    // the tip is not read as part of the name
    await expect(view("Month")).toHaveAccessibleName("Month");
    // nothing covers the tip shown by the keyboard: it looks as the one shown by the mouse
    const box = await month.boundingBox();
    const below = { x: Math.max(0, box.x - 60), y: box.y + box.height + 4, width: box.width + 60, height: 28 };
    const focused = await page.screenshot({ clip: below, animations: "disabled" });
    await page.evaluate(() => document.activeElement.blur());
    await month.hover();
    await expect.poll(() => month.evaluate((e) => getComputedStyle(e, "::after").display)).toBe("block");
    expect((await page.screenshot({ clip: below, animations: "disabled" })).equals(focused)).toBe(true);
});

test("Event calendar: no toolbar button is narrower than its content, from 1024 to 2560 pixels, with the panel open and closed", async ({ page }) => {
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    // the buttons that cut their texts in WebKit: each smaller than what it holds, or past its row's
    // end; a visible label wider than its box (a compact row's labels are visually hidden)
    const cut = () => example.evaluate((root) => [...root.querySelectorAll(".udec-bar")].flatMap((bar) => {
        const end = bar.getBoundingClientRect().right;
        const label = (b) => b.querySelector(".udec-label");
        const clipped = (l) => l && getComputedStyle(l).position !== "absolute" && l.scrollWidth > l.clientWidth;
        return [...bar.querySelectorAll("button")]
            .filter((b) => b.checkVisibility() && (b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > end + 1 || clipped(label(b))))
            .map((b) => b.getAttribute("aria-label") || b.innerText.trim());
    }));
    // 1440: WebKit and Firefox cut the views there without the fix; 1700 and above: the rows show texts
    for (const width of [1024, 1440, 1700, 1920, 2560]) {
        await page.setViewportSize({ width, height: 900 });
        await openPage(page, "/eventcalendar/");
        expect(await cut(), `${width}px, panel open`).toEqual([]);
        await example.getByRole("button", { name: "Hide details" }).click();
        expect(await cut(), `${width}px, panel closed`).toEqual([]);
    }
});

test("Event calendar: a type of -ColorMap has its colour on its events, in the type filter and in the list, light and dark", async ({ page }) => {
    await page.goto("eventcalendar/themes/");
    const example = page.locator('[data-example="how-does-a-type-keep-its-colour-in-every-calendar"]');
    const backup = example.locator(".udec-event", { hasText: "Mail backup" });
    await expect(backup).toBeVisible();
    const colour = (locator) => locator.evaluate((el) => {
        const probe = el.appendChild(Object.assign(document.createElement("i"), { style: "color: var(--udec-type)" }));
        const { color } = getComputedStyle(probe);
        probe.remove();
        return { color, border: getComputedStyle(el).boxShadow };
    });
    for (const [theme, expected] of [["light", "rgb(23, 113, 190)"], ["dark", "rgb(113, 183, 255)"]]) {
        await page.evaluate((mode) => document.documentElement.setAttribute("data-theme", mode), theme);
        await expect.poll(async () => (await colour(backup)).color).toBe(expected);
        expect((await colour(backup)).border).toContain(expected);
        // Backup is the second type: without the map it had the second colour
        await expect(example.getByRole("button", { name: "Backup" }).locator(".udec-swatch")).toHaveCSS("background-color", expected);
    }
});

test("Event calendar: a colour name of -ColorMap the browser does not know leaves the type its position's colour", async ({ page }) => {
    await page.route("**/examples.json*", async (route) => {
        const examples = await (await route.fetch()).json();
        examples["how-does-a-type-keep-its-colour-in-every-calendar"].props.colorMap = [{ name: "Backup", light: "redd", dark: "redd" }];
        await route.fulfill({ json: examples });
    });
    await page.goto("eventcalendar/themes/");
    const swatch = page.locator('[data-example="how-does-a-type-keep-its-colour-in-every-calendar"]').getByRole("button", { name: "Backup" }).locator(".udec-swatch");
    await expect(swatch).toHaveCSS("background-color", "rgb(217, 125, 0)");
});

test("Event calendar: the ring of a selected event and the dashed line of a focused one lie over its texts in the week, on all four sides", async ({ page, browserName }) => {
    await page.goto("eventcalendar/themes/");
    const example = page.locator('[data-example="how-does-a-type-keep-its-colour-in-every-calendar"]');
    const event = example.locator(".udec-event", { hasText: "Mail backup" });
    // a gap wide enough to have a whole pixel of its own colour, where the event lies between pixels
    await page.evaluate(() => document.documentElement.style.setProperty("--psu-calendar-event-gap", "2px"));
    await event.scrollIntoViewIfNeeded();
    const colours = await example.locator(".udec").evaluate((root) => {
        const canvas = document.createElement("canvas").getContext("2d");
        return Object.fromEntries(["background", "selected", "text"].map((name) => {
            const probe = root.appendChild(Object.assign(document.createElement("i"), { style: `color: var(--udec-${name})` }));
            // a colour with alpha, as it looks on the calendar's background
            for (const fill of [getComputedStyle(root).backgroundColor, getComputedStyle(probe).color]) { canvas.fillStyle = fill; canvas.fillRect(0, 0, 1, 1); }
            probe.remove();
            return [name, [...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)]];
        }));
    });
    const near = (a, b) => a.every((c, i) => Math.abs(c - b[i]) < 40);
    /** What each side shows `d` px inside its edge, as the names of the colours along its middle. */
    const sides = async (d) => {
        const png = decodePng(await event.screenshot({ scale: "css" }));
        const [w, h] = [png.width, png.height];
        const along = (size, at) => Array.from({ length: size - 24 }, (_, i) => at(i + 12)).map((c) => Object.keys(colours).find((name) => near(c, colours[name])));
        const lines = [along(w, (i) => png.pixel(i, d)), along(w, (i) => png.pixel(i, h - 1 - d)), along(h, (i) => png.pixel(d, i)), along(h, (i) => png.pixel(w - 1 - d, i))];
        // the pixels where a dash ends are a mix
        return lines.map((line) => [...new Set(line.filter(Boolean))].sort().join(" and "));
    };
    // the event lies between whole pixels, so a line two wide can show whole in only one of its two
    const expectSides = async (depths, name) => expect.poll(async () => {
        const seen = await Promise.all(depths.map(sides));
        return seen[0].map((_, side) => (seen.some((lines) => lines[side] === name) ? name : seen.map((lines) => lines[side])));
    }).toEqual([name, name, name, name]);
    await event.focus();
    // the keyboard's focus, not the script's
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    await page.keyboard.press(tab.replace("Tab", "Shift+Tab"));
    await page.keyboard.press(tab);
    await expect(event).toBeFocused();
    const dashed = "background and text";
    await expectSides([0, 1], dashed);
    await expectSides([2, 3], "background");
    await event.evaluate((el) => el.classList.add("udec-selected"));
    await expectSides([1, 2], "background and selected");
    // forced colours drop the shadows: the ring is an outline there
    const line = () => event.evaluate((el) => getComputedStyle(el, "::after").outlineStyle);
    await page.emulateMedia({ forcedColors: "active" });
    const forced = await page.evaluate(() => matchMedia("(forced-colors: active)").matches);
    if (forced) expect(await line()).toBe("dashed");
    await event.evaluate((el) => el.blur());
    if (forced) expect(await line()).toBe("solid");
    await page.emulateMedia({ forcedColors: "none" });
    await expectSides([1], "selected");
    await expectSides([3, 4], "background");
});

test("Event calendar: no view draws an event without visible text", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    for (const example of await page.locator("[data-example] .udec").all()) {
        const views = example.locator(".udec-views button");
        for (let i = 0; i < await views.count(); i++) {
            await views.nth(i).click();
            const empty = await example.evaluate((root) => [...root.querySelectorAll(".udec-event")]
                .filter((e) => e.checkVisibility({ visibilityProperty: true }) && e.innerText.trim() === "").map((e) => e.title));
            expect(empty, `${await views.nth(i).innerText()}`).toEqual([]);
        }
    }
});

test("Event calendar: the event the panel shows is marked in every view, as aria-current, until the panel is cleared", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-event", { hasText: "Patch window Ring 0" }).first().click();
    for (const name of ["Week", "Month", "List", "Timeline"]) {
        await example.locator(".udec-views").getByRole("button", { name, exact: true }).click();
        const marked = example.locator(".udec-event.udec-selected");
        // in the month it may sit behind "+n more"
        await expect.poll(() => marked.count(), name).toBeGreaterThan(0);
        expect(await marked.evaluateAll((els) => els.every((e) => e.getAttribute("aria-current") === "true" && e.textContent.includes("Patch window Ring 0"))), name).toBe(true);
        await expect(example.locator('.udec-event[aria-current="true"]:not(.udec-selected)')).toHaveCount(0);
        // a ring, not only a colour
        expect(await marked.first().evaluate((e) => getComputedStyle(e).boxShadow), name).toContain("inset");
    }
    await example.getByRole("button", { name: "Close" }).click();
    await expect(example.locator(".udec-event.udec-selected")).toHaveCount(0);
    await expect(example.locator('.udec-event[aria-current]')).toHaveCount(0);
});

test("Event calendar: a list row brought into view, by Tab or a script, scrolls clear of the sticky day head", async ({ page, browserName }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-views").getByRole("button", { name: "List", exact: true }).click();
    const row = example.locator(".udec-event").nth(3);
    // the row's top under the day head; scrollIntoView is what focusing it does in Chromium and WebKit
    await row.evaluate((r) => {
        const main = r.closest(".udec-ec-main");
        main.scrollTop += r.getBoundingClientRect().top - main.getBoundingClientRect().top - 5;
        r.scrollIntoView({ block: "nearest" });
    });
    const covered = () => row.evaluate((r) => { const b = r.getBoundingClientRect(); return !r.contains(document.elementFromPoint(b.left + 30, b.top + 3)); });
    await expect.poll(covered, browserName).toBe(false);
});

test("Event calendar: a run history is one Tab stop; the arrow keys, Home and End move its tip", async ({ page }) => {
    await openPage(page, "/eventcalendar/panel/");
    const example = page.locator('[data-example="what-does-a-backup-job-cover-and-how-long-did-its-last-runs-take"] .udec');
    await example.locator(".udec-event", { hasText: "Backup databases" }).first().click();
    const runs = example.locator(".udec-history-run");
    await expect(runs).toHaveCount(5);
    const count = await runs.count();
    // one stop, on the newest run
    await expect(example.locator('.udec-history-run[tabindex="0"]')).toHaveCount(1);
    await runs.nth(count - 1).focus();
    const tip = example.locator(".udec-history").getByRole("tooltip");
    const last = await tip.textContent();
    await page.keyboard.press("ArrowLeft");
    await expect(runs.nth(count - 2)).toBeFocused();
    await expect(tip).not.toHaveText(last);
    await page.keyboard.press("Home");
    await expect(runs.first()).toBeFocused();
    await expect(example.locator('.udec-history-run[tabindex="0"]')).toHaveCount(1);
    await page.keyboard.press("End");
    await expect(runs.nth(count - 1)).toBeFocused();
    await expect(tip).toHaveText(last);
    await page.keyboard.press("Escape");
    await expect(tip).toHaveCount(0);
});

test("Event calendar: a search or type filter that hides every event says so in a status line", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    const status = example.getByRole("status").first();
    await expect(status).toHaveText("");
    await example.locator(".udec-search input").fill("no such event anywhere");
    await expect(status).toHaveText(/^No events match the search or the type filter \(\d+ hidden\)\.$/);
    await example.locator(".udec-search input").fill("");
    await expect(status).toHaveText("");
    const chips = example.getByRole("group", { name: "Filter by type" }).getByRole("button");
    for (let i = 0; i < await chips.count(); i++) await chips.nth(i).click();
    await expect(status).toHaveText(/\(\d+ hidden\)/);
});

test("Event calendar: every view draws an event without an end that starts at the first shown hour", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const calendar = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec-calendar');
    const event = calendar.locator(".udec-event", { hasText: "Certificate expires" });
    // midnight of the shown week's first day: the hours start at 00:00
    const day = await calendar.evaluateHandle((el) => {
        const start = el.calendar.getView().currentStart;
        el.calendar.addEvent({ id: "no-end", title: "Certificate expires", start, resourceIds: ["ring0"], classNames: ["udec-event"] });
        return start;
    });
    for (const view of ["timeGridWeek", "timeGridDay", "resourceTimelineWeek", "resourceTimelineDay", "dayGridMonth", "listWeek"]) {
        await calendar.evaluate((el, [name, date]) => {
            el.calendar.setOption("view", name);
            el.calendar.setOption("date", date);
        }, [view, day]);
        await expect(event, view).toHaveCount(1);
        await event.scrollIntoViewIfNeeded();
        await expect(event, view).toBeInViewport();
    }
});

test.describe("on a touch screen", () => {
    test.use({ hasTouch: true });

    test("Event calendar: a held event becomes the selected one; a move reports -OnChange, holding alone does not", async ({ page, browserName }) => {
        test.skip(browserName !== "chromium", "only Chromium's protocol can hold and move a finger");
        await openPage(page, "/eventcalendar/events/");
        const example = page.locator('[data-example="which-room-is-free-when-today"]');
        const event = (title) => example.locator(".udec-event:not(.ec-preview)", { hasText: title });
        const selected = example.locator(".udec-event.udec-selected");
        const held = example.locator(".udec-event.ec-selected");
        const touch = await page.context().newCDPSession(page);
        // holds an event longer than EventCalendar's delay, then moves the finger by dx and lifts it
        const hold = async (title, dx) => {
            const box = await event(title).boundingBox();
            const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
            await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
            // while the finger is down EventCalendar draws the event twice: in its old place and under the finger
            await expect(held.first()).toContainText(title);
            for (let step = 1; dx && step <= 4; step++) {
                await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (dx * step) / 4, y }] });
            }
            await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        };
        await event("Interview").scrollIntoViewIfNeeded();
        await event("Interview").tap();
        await expect(selected).toContainText("Interview");

        await hold("Planning", 0);
        await expect(selected).toHaveCount(1);
        await expect(selected).toContainText("Planning");
        await expect(page.locator(".psu-event")).toHaveCount(0);
        // the handles lie over the ring of the selected event
        const layers = await selected.evaluate((el) => [getComputedStyle(el.querySelector(".udec-ec-resizer")).zIndex, getComputedStyle(el, "::after").zIndex].map(Number));
        expect(layers[0]).toBeGreaterThan(layers[1]);

        const hour = await example.locator(".udec").evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue("--udec-slot-width")));
        await hold("Change board", hour);
        await expect(selected).toHaveCount(1);
        await expect(selected).toContainText("Change board");
        await expect(held).toContainText("Change board");
        const report = page.locator(".psu-event pre");
        await expect(report).toContainText('"kind": "move"');
        await expect(report).toContainText(/"start": "[^"]+T11:00:00"/);
        await expect(report).toContainText(/"oldStart": "[^"]+T10:00:00"/);
    });

    test("Event calendar: holding an event while the message of a failed delete stands selects that event", async ({ page, browserName }) => {
        test.skip(browserName !== "chromium", "only Chromium's protocol can hold a finger");
        const { example, event, status, title, remove, finish, send } = await openWithDelete(page);
        await example.locator(".udec-views").getByRole("button", { name: "Timeline", exact: true }).click();
        // -OnChange switches holding on; six events at the same time stand under each other in one row
        await remounted(example, () => page.evaluate(() => window.deletes.editable()));
        await send(`["A", "B", "C", "D", "E", "F"].map((id) => ({ ...events[0], id, title: "Job " + id }))`);
        await event("Job A").tap();
        await remove.tap();
        await finish("A", true);
        await expect(status).toContainText("Job A");
        await event("Job D").scrollIntoViewIfNeeded();
        const box = await event("Job D").boundingBox();
        const touch = await page.context().newCDPSession(page);
        await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
        await expect(example.locator(".udec-event.ec-selected").first()).toContainText("Job D");
        await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await expect(title).toHaveText("Job D");
        // also after a click the browser sends for the touch
        await page.evaluate(() => new Promise((done) => { setTimeout(done, 400); }));
        await expect(title).toHaveText("Job D");
    });
});

// the upgrade guard's DOM side (tests/js/eventcalendar-upstream.test.js has the options): every class the
// module adds through EventCalendar's theme option (theme.js) is on an element in each kind of view, and
// EventCalendar still sets the size variables the stylesheet uses for the scroll padding
test("Event calendar: EventCalendar puts the module's theme classes and its size variables where the module uses them", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    const common = [".udec-ec", ".udec-ec-toolbar", ".udec-ec-main", ".udec-event", ".udec-ec-event-body"];
    const kinds = {
        Timeline: ["timeline", ".udec-ec-header", ".udec-ec-sidebar", ".udec-ec-now", ".udec-ec-expander .udec-ec-button", ".udec-ec-today"],
        Week: ["time-grid", ".udec-ec-header", ".udec-ec-sidebar", ".udec-ec-now", ".udec-ec-all-day", ".udec-ec-today"],
        Month: ["day-grid", ".udec-ec-header", ".udec-ec-day-head", ".udec-ec-today"],
        List: ["list", ".udec-ec-day-head", ".udec-ec-event-tag"]
    };
    for (const [name, [kind, ...hooks]] of Object.entries(kinds)) {
        await example.locator(".udec-views").getByRole("button", { name, exact: true }).click();
        await expect(example.locator(`.udec-ec.udec-view-${kind}`)).toHaveCount(1);
        const gone = await example.evaluate((root, selectors) => selectors.filter((s) => !root.querySelector(s)), [...common, ...hooks]);
        expect(gone, `${name}: classes EventCalendar no longer puts where theme.js adds them`).toEqual([]);
        if (kind === "day-grid") {
            // the days before and after the month, where the month view shows any
            const spills = await example.locator(".udec-calendar").evaluate((el) => el.calendar.getView().activeStart < el.calendar.getView().currentStart);
            if (spills) {
                // their numbers in the muted colour, not EventCalendar's 30 % opacity
                const day = example.locator(".udec-ec-other-month .udec-ec-day-head time").first();
                await expect(day).toHaveCSS("opacity", "1");
                expect(await day.evaluate((t) => getComputedStyle(t).color)).toBe(await example.evaluate((r) => { const p = document.createElement("span"); p.style.color = "var(--udec-muted)"; r.append(p); const c = getComputedStyle(p).color; p.remove(); return c; }));
            }
        }
        if (kind === "timeline" || kind === "time-grid") {
            const sizes = await example.locator(".udec-ec-main").evaluate((el) => ["--ec-header-height", "--ec-sidebar-width"].map((v) => el.style.getPropertyValue(v)));
            for (const size of sizes) expect(size, `${name}: EventCalendar no longer sets --ec-header-height or --ec-sidebar-width (eventcalendar.css scroll padding)`).toMatch(/^\d+(\.\d+)?px$/);
        }
    }
});

// a chip is as high as its event is long: what does not fit is left out line by line, never cut in half,
// and a time that does not fit in width is not cut either
test("Event calendar: events in the week show whole lines, the title first, and never half a time", async ({ page }) => {
    // wide enough for a range such as "18:00 – 19:00" on one line in every browser
    await page.setViewportSize({ width: 1800, height: 900 });
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-views").getByRole("button", { name: "Week", exact: true }).click();
    await expect(example.locator(".udec-ec.udec-view-time-grid")).toHaveCount(1);
    await example.locator(".udec-calendar").evaluate((el) => {
        const first = el.calendar.getView().currentStart;
        const at = (day, minutes) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + day, 18, minutes);
        const event = (id, day, minutes, title = "Job") => ({
            id, title, start: at(day, 0), end: at(day, minutes), classNames: ["udec-event", "udec-type-1"], extendedProps: { subtitle: "Team" }
        });
        el.calendar.setOption("events", [
            event("quarter", 0, 15), event("half", 1, 30), event("hour", 2, 60), event("two", 3, 180),
            event("long", 4, 60, "A title that needs far more lines than an hour has room for"),
            ...["a", "b", "c", "d"].map((id) => event(id, 5, 120, "Firewall"))
        ]);
    });
    await expect(example.locator(".udec-event")).toHaveCount(9);
    const chips = await example.locator(".udec-event").evaluateAll((events) => events.map((el) => {
        const body = el.querySelector(".udec-ec-event-body");
        const box = body.getBoundingClientRect();
        const lines = box.height / parseFloat(getComputedStyle(body).lineHeight);
        // a part is shown when it starts inside the body's box, and out of sight otherwise
        const shown = [...body.children].filter((c) => {
            const r = c.getBoundingClientRect();
            return r.width > 1 && r.top < box.bottom - 1 && r.left < box.right - 1;
        });
        const time = shown.find((c) => c.matches(".udec-event-time"));
        return {
            text: shown.map((c) => (c === time ? "time" : c.textContent)).join("|"),
            time: time ? [...time.children].filter((c) => c.getBoundingClientRect().width > 1).map((c) => c.textContent).join("|") : "",
            timeCut: Boolean(time) && (time.scrollWidth > time.clientWidth || time.getBoundingClientRect().right > box.right + 1),
            wholeLines: Math.abs(lines - Math.round(lines)) < 0.05 && box.bottom <= el.getBoundingClientRect().bottom + 0.5,
            titleLines: Math.round(body.firstElementChild.getBoundingClientRect().height / parseFloat(getComputedStyle(body).lineHeight)),
            sizes: new Set([...body.children].map((c) => getComputedStyle(c).fontSize)).size
        };
    }));
    for (const chip of chips) expect({ ...chip, first: /^(Job|A title|Firewall)/.test(chip.text) }, JSON.stringify(chip)).toMatchObject({ timeCut: false, wholeLines: true, sizes: 1, first: true });
    const [quarter, half, hour, two, long, ...beside] = chips;
    // one line: the start beside the title, not the range
    for (const chip of [quarter, half]) {
        expect(chip.text).toMatch(/^Job\|time/);
        expect(chip.time).toMatch(/^\d{1,2}:00(\s[AP]M)?$/);
    }
    expect(hour.text).toBe("Job|time");
    expect(two.text).toBe("Job|time|Team");
    expect(long.text).toMatch(/^A title that/);
    // four side by side: one line each, not a column of letters
    for (const chip of beside) expect(chip.titleLines, JSON.stringify(chip)).toBe(1);
    // what a chip leaves out stays in its accessible name
    await expect(example.getByRole("button", { name: /^Firewall 18:00\s?\u2013\s?20:00 Team$/ })).toHaveCount(4);
    await expect(example.getByRole("button", { name: /^Job 18:00\s?\u2013\s?18:15 Team$/ })).toHaveCount(1);
});

test("Event calendar: an event over midnight shows no start of the day before; a long event's lines pass behind its title", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-views").getByRole("button", { name: "Week", exact: true }).click();
    await example.locator(".udec-calendar").evaluate((el) => {
        const first = el.calendar.getView().currentStart;
        const at = (day, hour, minutes = 0) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + day, hour, minutes);
        const event = (id, title, start, end) => ({ id, title, start, end, classNames: ["udec-event", "udec-type-1"], extendedProps: { subtitle: "Team" } });
        el.calendar.setOption("events", [event("night", "Night", at(1, 23), at(2, 0, 15)), event("late", "Late", at(4, 23, 30), at(5, 0)), event("day", "Day", at(3, 1), at(3, 22))]);
    });
    // the part after midnight starts at 0:00, not at the event's 23:00
    await expect(example.locator(".udec-event", { hasText: "Night" })).toHaveCount(2);
    for (const text of await example.locator(".udec-event", { hasText: "Night" }).last().locator(".udec-event-time").allTextContents()) expect(text).not.toContain("23:00");
    // an event that ends at midnight lies within its day
    await expect(example.locator(".udec-event", { hasText: "Late" }).locator(".udec-event-start")).toHaveText("23:30");
    // scrolled until the title sticks under the header and covers the subtitle
    const long = example.locator(".udec-event", { hasText: "Day" });
    const covered = await long.evaluate((el) => {
        const [title, subtitle] = [".udec-event-title", ".udec-subtitle"].map((s) => el.querySelector(s));
        const scroller = el.closest(".udec-ec-main");
        for (scroller.scrollTop = 0; title.getBoundingClientRect().top < subtitle.getBoundingClientRect().top - 2; scroller.scrollTop += 2) if (scroller.scrollTop > 900) return "never";
        const r = title.getBoundingClientRect();
        return document.elementFromPoint(r.left + 4, r.top + r.height / 2) === title && getComputedStyle(title).backgroundColor === getComputedStyle(el).backgroundColor;
    });
    expect(covered).toBe(true);
    // sideways in the timeline the title and the time stay side by side beside the row names, up to the
    // event's end; the subtitle stays with them while there is room for it, then goes as a whole
    await example.locator(".udec-views").getByRole("button", { name: "Timeline", exact: true }).click();
    for (const subtitle of ["Team", "A team with a name far too long for this event"]) {
        await example.locator(".udec-calendar").evaluate((el, subtitle) => {
            const ec = el.calendar;
            const first = ec.getView().currentStart;
            const at = (minute) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + 3, 0, minute);
            const minutes = (300 / ec.getOption("slotWidth")) * (ec.getOption("slotDuration").seconds / 60);
            const [{ children, id }] = ec.getOption("resources");
            ec.setOption("events", [{ id: "long", title: "Day", start: at(60), end: at(60 + minutes), resourceIds: [children?.[0]?.id ?? id], classNames: ["udec-event", "udec-type-1"], extendedProps: { subtitle } }]);
        }, subtitle);
        await expect(long.locator(".udec-subtitle")).toHaveText(subtitle);
        const scrolled = (by) => long.evaluate(async (el, by) => {
            const main = el.closest(".udec-ec-main");
            const names = main.querySelector(".udec-ec-sidebar").getBoundingClientRect().right;
            main.scrollLeft += el.getBoundingClientRect().left - names + by;
            // the scroll event, and with it the subtitle, comes with the next frame
            await new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
            const [title, time, subtitle] = [".udec-event-title", ".udec-event-time", ".udec-subtitle"].map((s) => el.querySelector(s));
            const [a, b, c] = [title, time, subtitle].map((e) => e.getBoundingClientRect());
            const y = a.top + a.height / 2;
            const seen = (x) => document.elementFromPoint(x, y);
            return { chip: Math.round(el.getBoundingClientRect().left - names), title: Math.round(a.left - names), gap: Math.round(b.left - a.right), row: Math.round(b.top - a.top),
                onTop: seen(a.left + 3) === title && seen(b.left + 3) === time && seen(b.right - 3) === time, beside: seen(names + 1).closest(".udec-subtitle") !== null,
                subtitle: getComputedStyle(subtitle).opacity === "1" && c.left >= b.right && seen(c.left + 2) === subtitle && seen(c.right - 2) === subtitle,
                gone: getComputedStyle(subtitle).opacity === "0" };
        }, by);
        const { gap, row, subtitle: fits } = await scrolled(-50);
        expect(gap).toBeGreaterThan(1);
        expect(fits).toBe(subtitle === "Team");
        // 220 leaves 80 pixels of the event: little more than the line needs
        for (const by of [30, 60, 120, 220]) {
            const at = await scrolled(by);
            expect(at.chip, `${by}`).toBeLessThan(5 - by);
            expect(at, `${by}`).toMatchObject({ gap, row, onTop: true, beside: false, subtitle: fits && by < 220, gone: !fits || by >= 220 });
            expect(at.title, `${by}`).toBeGreaterThanOrEqual(0);
            expect(at.title, `${by}`).toBeLessThan(12);
        }
    }
    // texts wider than a narrow timeline: the subtitle would never show whole there, so it goes too
    const shown = () => long.locator(".udec-subtitle").evaluate((el) => getComputedStyle(el).opacity);
    await example.locator(".udec-calendar").evaluate((el) => {
        const [event] = el.calendar.getEvents().filter((e) => e.id === "long");
        el.calendar.setOption("events", [{ ...event, end: new Date(event.start.getTime() + 20 * 3600000), extendedProps: { subtitle: "A team with a name far too long for this event" } }]);
    });
    await expect.poll(shown).toBe("1");
    const resize = (width) => example.locator(".udec-calendar").evaluate((el, width) => { Object.assign(el.style, { width, flex: width && "none" }); }, width);
    await resize("360px");
    await expect.poll(shown).toBe("0");
    await resize("");
    await expect.poll(shown).toBe("1");
    // an all-day event has no time, and its title stays too
    await example.locator(".udec-calendar").evaluate((el) => {
        const [event] = el.calendar.getEvents().filter((e) => e.id === "long");
        el.calendar.setOption("events", [{ ...event, allDay: true }]);
    });
    await expect(long.locator(".udec-event-time")).toHaveCount(0);
    expect(await long.evaluate((el) => {
        const main = el.closest(".udec-ec-main");
        const names = main.querySelector(".udec-ec-sidebar").getBoundingClientRect().right;
        main.scrollLeft += el.getBoundingClientRect().left - names + 200;
        return Math.round(el.querySelector(".udec-event-title").getBoundingClientRect().left - names);
    })).toBe(4);
});

test("Event calendar: in the timeline a short event covers no other one, and its spacer is counted, exported and reached nowhere", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    const calendar = example.locator(".udec-calendar");
    await example.locator(".udec-views").getByRole("button", { name: "Timeline", exact: true }).click();
    await calendar.evaluate((el) => {
        const ec = el.calendar;
        const first = ec.getView().currentStart;
        const at = (minutes) => new Date(first.getFullYear(), first.getMonth(), first.getDate(), 9, minutes);
        const [{ children, id }] = ec.getOption("resources");
        const event = (n, title, start, end) => ({ id: title, layoutGroup: n, title, start: at(start), end: at(end), resourceIds: [children?.[0]?.id ?? id], classNames: ["udec-event", "udec-type-1"], extendedProps: { type: "Backup", subtitle: "", search: title.toLowerCase() } });
        el.updates = 0;
        const updated = ec.getOption("eventAllUpdated");
        ec.setOption("eventAllUpdated", (info) => { el.updates++; updated(info); });
        ec.setOption("events", [event("0", "Restart", 0, 5), event("1", "Check", 5, 10), event("2", "Backup", 10, 400), event("3", "Report", 700, 705)]);
    });
    const chips = example.locator(".udec-event");
    await expect(chips).toHaveCount(4);
    // pairs of chips drawn over each other, and the lines they stand on
    const drawn = () => chips.evaluateAll((els) => {
        const boxes = els.map((e) => ({ title: e.querySelector(".udec-event-title").textContent, box: e.getBoundingClientRect() }));
        const over = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.box.left < b.box.right - 3 && b.box.left < a.box.right - 3 && a.box.top < b.box.bottom - 1 && b.box.top < a.box.bottom - 1).map((b) => `${a.title}+${b.title}`));
        return { over, lines: new Set(boxes.map((b) => Math.round(b.box.top))).size };
    });
    await expect.poll(drawn).toEqual({ over: [], lines: 3 });
    // the calendar settles: a spacer that stays does not make it draw again and again
    const updates = await calendar.evaluate((el) => new Promise((done) => { setTimeout(() => done(el.updates), 500); }));
    expect(updates).toBeLessThan(6);
    await expect(example.locator(".udec-spacer").first()).toBeHidden();
    // moved away, the short event needs no room
    await calendar.evaluate((el) => {
        const event = el.calendar.getEventById("Check");
        const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, d.getHours(), d.getMinutes());
        el.calendar.updateEvent({ ...event, start: day(event.start), end: day(event.end) });
    });
    await expect.poll(drawn).toEqual({ over: [], lines: 2 });
    // the count of hidden events names the reader's events only
    await example.getByRole("searchbox").fill("nothing like this");
    await expect(example.locator(".udec-status")).toContainText("4");
    await example.getByRole("searchbox").fill("");
    // events before the shown range take no room in it; two without a length at one time stand apart
    await calendar.evaluate((el) => {
        const ec = el.calendar;
        const first = ec.getView().currentStart;
        const at = (day, minutes) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + day, 9, minutes);
        const [{ children, id }] = ec.getOption("resources");
        const event = (n, title, start, end) => ({ id: title, layoutGroup: String(n), title, start, end, resourceIds: [children?.[0]?.id ?? id], classNames: ["udec-event", "udec-type-1"], extendedProps: { type: "Backup", subtitle: "", search: "" } });
        const old = Array.from({ length: 30 }, (_, i) => event(i, `Old ${i}`, at(-1 - i, 0), at(-1 - i, 5)));
        ec.setOption("events", [...old, event(30, "Long", at(0, 0), at(0, 300)), event(31, "Note", at(0, 0), at(0, 0)), event(32, "Mark", at(0, 0), at(0, 0)), event(33, "Next", at(1, 0), at(1, 60))]);
    });
    await expect(chips).toHaveCount(4);
    await expect.poll(drawn).toEqual({ over: [], lines: 3 });
    // other views have no spacers
    await example.locator(".udec-views").getByRole("button", { name: "List", exact: true }).click();
    await expect(example.locator(".udec-spacer")).toHaveCount(0);
    await expect(chips).toHaveCount(4);
});

// the month of the first example, with `count` events on each of `days` and the font size of a PSU app
async function openMonth(page) {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-views").getByRole("button", { name: "Month", exact: true }).click();
    const frame = (style) => example.evaluate((el, s) => Object.entries(s).forEach(([k, v]) => el.style.setProperty(k, v)), style);
    await frame({ "--psu-calendar-font-size": "14px" });
    const show = (days, count) => example.locator(".udec-calendar").evaluate((el, [dates, n]) => {
        const event = (day, i) => ({ id: `${day}-${i}`, title: `Backup ${i}`, start: `${day}T08:${String(i).padStart(2, "0")}`, end: `${day}T09:30`, resourceIds: [], classNames: ["udec-event", "udec-type-1"], extendedProps: { type: "Backup", subtitle: "", search: "" } });
        el.calendar.setOption("date", dates[0]);
        el.calendar.setOption("events", dates.flatMap((day) => Array.from({ length: n }, (_, i) => event(day, i))));
    }, [days, count]);
    const more = (n) => example.getByRole("button", { name: `+${n} more`, exact: true });
    const scrolls = () => example.locator(".udec-ec-main").evaluate((e) => e.scrollHeight - e.clientHeight > 1);
    // the events drawn whole between the day's number and its link
    const drawn = (date) => example.evaluate((el, day) => {
        const cell = el.querySelector(`time[datetime="${day}"]`).closest(".udec-ec-day");
        const top = cell.querySelector(".udec-ec-day-head").getBoundingClientRect().bottom;
        const bottom = cell.querySelector(".udec-ec-day-foot").getBoundingClientRect().top;
        return [...el.querySelectorAll(".udec-event")].filter((e) => getComputedStyle(e).visibility !== "hidden").map((e) => e.getBoundingClientRect())
            .filter((r) => r.top >= top - 1 && r.bottom <= bottom + 1).length;
    }, date);
    return { example, frame, show, more, scrolls, drawn };
}

test("Event calendar: a full day of the month shows three events above its link, two in a month of six weeks and in a narrow calendar", async ({ page }) => {
    const { example, frame, show, more, scrolls, drawn } = await openMonth(page);
    await frame({ "--psu-calendar-height": "680px" });
    await show(["2026-12-09"], 25);
    await expect.poll(() => drawn("2026-12-09"), "five weeks").toBe(3);
    await expect(more(22)).toBeVisible();
    expect(await scrolls()).toBe(false);
    await more(22).click();
    await expect(example.getByRole("dialog").locator(".udec-event")).toHaveCount(25);
    await page.keyboard.press("Escape");

    await show(["2026-08-12"], 25);
    await expect.poll(() => drawn("2026-08-12"), "six weeks").toBe(2);
    await expect(more(23)).toBeVisible();
    expect(await scrolls()).toBe(false);
    await show(["2026-08-12"], 3);
    await expect.poll(() => drawn("2026-08-12"), "three events need no link").toBe(3);

    await show(["2026-08-12"], 25);
    await frame({ width: "340px" });
    await expect.poll(() => drawn("2026-08-12"), "a narrow calendar").toBe(2);
    // the word is out of sight, the name keeps it
    await expect(more(23)).toHaveText("+23 more");
    const word = more(23).locator(".udec-more-word");
    expect(await word.evaluate((e) => e.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
    // the calendar is narrow beside a wide panel, in a frame that is not
    await frame({ width: "780px", "--psu-calendar-panel-width": "380px" });
    await expect.poll(() => example.locator(".udec-calendar").evaluate((e) => e.clientWidth)).toBeLessThan(420);
    expect(await word.evaluate((e) => e.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
});

test("Event calendar: a height that follows the content (-Height auto) shows the whole month", async ({ page }) => {
    const { example, frame, show, scrolls, drawn } = await openMonth(page);
    await frame({ "--psu-calendar-height": "auto" });
    await show(["2026-08-12"], 25);
    await expect.poll(() => drawn("2026-08-12")).toBeGreaterThanOrEqual(2);
    expect(await scrolls()).toBe(false);
    await expect(example.locator('time[datetime="2026-08-31"]')).toBeVisible();
});

test("Event calendar: a low month scrolls and keeps two events a day; the day's list and what the keyboard reaches stay in sight", async ({ page, browserName }) => {
    const { example, frame, show, more, scrolls, drawn } = await openMonth(page);
    await frame({ "--psu-calendar-height": "360px" });
    await show(["2026-08-12", "2026-08-31"], 25);
    await expect.poll(() => drawn("2026-08-12")).toBe(2);
    expect(await scrolls()).toBe(true);
    const inSight = (locator) => locator.evaluate((e) => {
        const main = e.closest(".udec-ec-main");
        const r = e.getBoundingClientRect();
        return r.top >= main.querySelector(".udec-ec-header").getBoundingClientRect().bottom - 1 && r.bottom <= main.getBoundingClientRect().bottom + 1;
    });
    // the first and the last week: the list opens above and below what is in sight
    for (const link of [more(23).first(), more(23).last()]) {
        await link.click();
        await expect.poll(() => inSight(example.getByRole("dialog"))).toBe(true);
        const last = example.getByRole("dialog").locator(".udec-event").last();
        await last.scrollIntoViewIfNeeded();
        expect(await inSight(last), "the list scrolls to its last event").toBe(true);
        await page.keyboard.press("Escape");
        await expect(example.getByRole("dialog")).toHaveCount(0);
    }
    // back from the last link to the one above; Firefox leaves out the scroll padding when it moves the focus
    await more(23).last().focus();
    await page.keyboard.press(browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab");
    await expect(more(23).first()).toBeFocused();
    if (browserName !== "firefox") expect(await inSight(more(23).first())).toBe(true);
});

test.describe("in a time zone with daylight-saving time", () => {
    test.use({ timezoneId: "Europe/Berlin" });
    test("Event calendar: a short event beside the repeated hour does not make the timeline draw without end", async ({ page }) => {
        await openPage(page, "/eventcalendar/");
        const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
        await example.locator(".udec-views").getByRole("button", { name: "Timeline", exact: true }).click();
        const updates = await example.locator(".udec-calendar").evaluate((el) => new Promise((done) => {
            const ec = el.calendar;
            const [{ children, id }] = ec.getOption("resources");
            const event = (n, start, end) => ({ id: n, layoutGroup: n, title: n, start: `2027-10-31T${start}`, end: `2027-10-31T${end}`, resourceIds: [children?.[0]?.id ?? id], classNames: ["udec-event"], extendedProps: { type: "", subtitle: "", search: "" } });
            ec.setOption("date", "2027-10-31");
            ec.setOption("events", [event("0", "01:40", "01:50"), event("1", "01:50", "05:00")]);
            let count = 0;
            const updated = ec.getOption("eventAllUpdated");
            ec.setOption("eventAllUpdated", (info) => { count++; updated(info); });
            setTimeout(() => done(count), 1000);
        }));
        await expect(example.locator(".udec-spacer")).toHaveCount(1);
        expect(updates).toBeLessThan(6);
    });
});

test("Event calendar: the divider moves with the arrow keys, Home, End and a drag, and is gone while the panel is collapsed", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    const divider = example.getByRole("separator");
    // its value is the panel's share, the pane it controls
    const share = async () => Number(await divider.getAttribute("aria-valuenow"));
    await expect(example.locator(`#${await divider.getAttribute("aria-controls")}`)).toHaveClass(/udec-panel/);
    const calendarWidth = () => example.locator(".udec-calendar").evaluate((e) => e.getBoundingClientRect().width);
    await divider.focus();
    const start = await share();
    const before = await calendarWidth();
    await page.keyboard.press("ArrowLeft");
    await expect.poll(share).toBe(start + 2);
    await expect.poll(calendarWidth).toBeLessThan(before);
    const panelWidth = () => example.locator(".udec-panel").evaluate((e) => e.getBoundingClientRect().width);
    await page.keyboard.press("Home");
    await expect.poll(share).toBe(Number(await divider.getAttribute("aria-valuemin")));
    const least = await panelWidth();
    await page.keyboard.press("End");
    await expect.poll(share).toBe(Number(await divider.getAttribute("aria-valuemax")));
    await expect.poll(panelWidth).toBeGreaterThan(least);
    // a drag to the middle of the frame, near the divider's top, which is in the window
    await divider.scrollIntoViewIfNeeded();
    const box = await divider.boundingBox();
    const frame = await example.locator(".udec-body").boundingBox();
    const y = box.y + 40;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(frame.x + frame.width / 2, y, { steps: 6 });
    await page.mouse.up();
    await expect.poll(share).toBeGreaterThanOrEqual(48);
    await expect.poll(share).toBeLessThanOrEqual(52);
    const dragged = await share();
    await example.getByRole("button", { name: "Hide details" }).click();
    await expect(example.getByRole("separator")).toHaveCount(0);
    await example.getByRole("button", { name: "Show details" }).click();
    await expect.poll(share).toBe(dragged);
    // collapsed again, a click on an event opens the panel with it, the divider where it was
    await example.getByRole("button", { name: "Hide details" }).click();
    await example.locator(".udec-event", { hasText: "Patch window Ring 0" }).click();
    await expect(example.locator(".udec-panel-title")).toHaveText("Patch window Ring 0");
    await expect(page.locator(".psu-event pre")).toContainText('"title": "Patch window Ring 0"');
    await expect.poll(share).toBe(dragged);
    // and Enter on a focused event does the same
    await example.getByRole("button", { name: "Hide details" }).click();
    await example.locator(".udec-event", { hasText: "Patch window Ring 1" }).focus();
    await page.keyboard.press("Enter");
    await expect(example.locator(".udec-panel-title")).toHaveText("Patch window Ring 1");
});

// opens the calendar with an -OnDelete whose script answers when the test says so: `finish(id, failed)`
// answers as PSU does. The page passes setState back as props, as PSU does (charts.jsx WithState):
// `send(change)` is Set-UDEventCalendarData with the changed rows, `remount` a mount with the same props.
async function openWithDelete(page) {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.evaluate((root) => {
        const calls = {};
        const failed = '[{"errorRecords":[{"location":""}],"type":"error","refreshInterval":0}]';
        let fiber = root[Object.keys(root).find((k) => k.startsWith("__reactFiber$"))];
        while (!fiber.memoizedProps?.setState) fiber = fiber.return;
        const { setState, events } = fiber.memoizedProps;
        const outer = fiber.return.memoizedProps;
        window.deletes = {
            finish: (id, fails) => calls[id](fails ? failed : "[]"),
            // -OnChange, which switches moving on
            editable: () => {
                setState({ onChange: () => {} });
                window.deletes.remount();
            },
            // -LoadEvents, used from a mount on; `loadFails` makes its script fail
            load: () => {
                setState({ loadEvents: async () => window.deletes.loadFails ? failed : JSON.stringify(events) });
                window.deletes.remount();
            },
            send: (change) => setState({ events: new Function("events", `return ${change}`)(events) }),
            remount: () => {
                const { Component } = outer;
                outer.Component = (props) => Component(props);
                setState({});
            }
        };
        setState({ onDelete: ({ id }) => new Promise((resolve) => { calls[id] = resolve; }) });
    });
    const event = (name) => example.locator(".udec-event", { hasText: name });
    return {
        example,
        event,
        status: example.locator(".udec-status"),
        title: example.locator(".udec-panel-title"),
        remove: example.getByRole("button", { name: "Delete" }),
        finish: (id, fails) => page.evaluate(([id, fails]) => window.deletes.finish(id, fails), [id, fails]),
        send: (change) => page.evaluate((change) => window.deletes.send(change), change),
        // all the calendar knows, in its order: what the grid draws and an export writes
        events: () => example.locator(".udec-calendar").evaluate((e) => JSON.stringify(e.calendar.getEvents()))
    };
}

test("Event calendar: an event comes back to its place when the -OnDelete script fails, and the status line names it", async ({ page }) => {
    const errors = collectErrors(page);
    const { example, event, status, title, remove, finish, events } = await openWithDelete(page);
    const [first, second] = ["Patch window Ring 0", "Patch window Ring 1"];
    await event(first).click();
    // in the grid, which the status line moves down
    const box = () => event(first).evaluate((e) => {
        const grid = e.closest(".udec-calendar").getBoundingClientRect();
        const { left, top, width } = e.getBoundingClientRect();
        return [left - grid.left, top - grid.top, width].map(Math.round).concat(e.className);
    });
    await expect(event(first)).toHaveClass(/udec-selected/);
    const before = { box: await box(), events: await events() };
    await remove.click();
    await expect(event(first)).toHaveCount(0);
    await expect(example.locator(".udec-panel")).toContainText("Deleted.");
    await finish("p0", true);
    await expect(status).toContainText(first);
    await expect(status).toBeInViewport();
    await expect(title).toHaveText(first);
    await expect(example.locator(".udec-panel")).toContainText("Team Windows");
    await expect.poll(box).toEqual(before.box);
    expect(await events()).toBe(before.events);
    // the focus is back in the panel, on the title: a Space to scroll does not delete the event again
    await expect(title).toBeFocused();
    await page.keyboard.press("Space");
    await expect(event(first)).toHaveCount(1);
    await remove.click();
    await expect(event(first)).toHaveCount(0);
    await expect(status).toBeEmpty();
    // another event opened before the script fails stays open; its selection takes "Deleted." away
    await event(second).click();
    await finish("p0", true);
    await expect(event(first)).toHaveCount(1);
    await expect(status).toContainText(first);
    await expect(title).toHaveText(second);
    // the next selection clears the line; a script that ran leaves the event out, without a message
    await event(first).click();
    await expect(status).toBeEmpty();
    await remove.click();
    await finish("p0", false);
    await expect(event(first)).toHaveCount(0);
    await expect(status).toBeEmpty();
    await expect(example.locator(".udec-panel")).toContainText("Deleted.");
    expect(errors).toEqual([]);
});

test("Event calendar: two deletes that fail are both named, both events are back in their order", async ({ page }) => {
    const { event, status, title, remove, finish, events } = await openWithDelete(page);
    const [first, second] = ["Patch window Ring 0", "Patch window Ring 1"];
    const before = await events();
    await event(first).click();
    await remove.click();
    await event(second).click();
    await remove.click();
    // the one the panel does not speak of comes back without a selection
    await finish("p0", true);
    await expect(status).toContainText(first);
    await expect(title).toHaveCount(0);
    await finish("p1", true);
    await expect(status).toContainText(first);
    await expect(status).toContainText(second);
    await expect(title).toHaveText(second);
    expect(await events()).toBe(before);
    // the later event deleted first, and its script fails first
    await remove.click();
    await event(first).click();
    await remove.click();
    await finish("p1", true);
    await finish("p0", true);
    await expect(status).toContainText(second);
    await expect(title).toHaveText(first);
    expect(await events()).toBe(before);
});

test("Event calendar: a failed delete does not hide that a search matches nothing or that the events could not be loaded", async ({ page }) => {
    const { example, event, status, remove, finish } = await openWithDelete(page);
    const name = "Patch window Ring 0";
    await event(name).click();
    await remove.click();
    await finish("p0", true);
    await expect(status).toContainText(name);
    const search = example.getByRole("searchbox");
    await search.fill("no such event");
    await expect(status).toHaveText(/^No events match.*Patch window Ring 0.*deleted\.$/);
    await search.fill("");
    await expect(status).toHaveText(/^"Patch window Ring 0/);
    // with -LoadEvents, in a range whose load fails
    await remounted(example, () => page.evaluate(() => window.deletes.load()));
    await event(name).click();
    await remove.click();
    await finish("p0", true);
    await expect(status).toHaveText(/^"Patch window Ring 0/);
    await page.evaluate(() => { window.deletes.loadFails = true; });
    await example.getByRole("button", { name: /^Next/ }).click();
    await expect(status).toHaveText(/^The events could not be loaded\..*Patch window Ring 0.*deleted\.$/);
});

test("Event calendar: a failed delete shows with the panel collapsed, and at phone width with long details", async ({ page }) => {
    const { example, event, status, title, remove, finish, send } = await openWithDelete(page);
    const name = "Patch window Ring 0";
    await event(name).click();
    await remove.click();
    await example.getByRole("button", { name: "Hide details" }).click();
    await finish("p0", true);
    await expect(status).toContainText(name);
    await expect(status).toBeInViewport();
    await page.setViewportSize({ width: 390, height: 700 });
    await send('events.map((e) => ({ ...e, details: [{ label: "Plan", kind: "list", items: Array.from({ length: 80 }, (_, i) => `Step ${i}`) }] }))');
    await expect(status).toBeEmpty();
    await event(name).click();
    await remove.click();
    await finish("p0", true);
    await expect(title).toHaveText(name);
    await expect(status).toContainText(name);
    await expect(status).toBeInViewport();
});

test("Event calendar: rows PowerShell sends while -OnDelete runs win over the event put back", async ({ page }) => {
    const { example, event, status, title, remove, finish, send } = await openWithDelete(page);
    const name = "Patch window Ring 0";
    const panel = example.locator(".udec-panel");
    // refused without an error: the stored rows bring the event back, and "Deleted." goes
    await event(name).click();
    await remove.click();
    await expect(panel).toContainText("Deleted.");
    await send("[...events]");
    await expect(event(name)).toHaveCount(1);
    await expect(panel).not.toContainText("Deleted.");
    await finish("p0", false);
    await expect(event(name)).toHaveCount(1);
    // the rows leave it out, then the script fails at something else: it is deleted
    await event(name).click();
    await remove.click();
    await send('events.filter((e) => e.id !== "p0")');
    await finish("p0", true);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await expect(event(name)).toHaveCount(0);
    await expect(status).toBeEmpty();
    await expect(title).toHaveCount(0);
});

test("Event calendar: in the timeline a deleted short event takes its spacer away, and gets it back when the script fails", async ({ page }) => {
    const { example, event, status, remove, finish, send } = await openWithDelete(page);
    const calendar = example.locator(".udec-calendar");
    await example.locator(".udec-views").getByRole("button", { name: "Timeline", exact: true }).click();
    // three events after each other in one row, the first two shorter than their chips
    await send(`[["Restart", "09:00", "09:05"], ["Check", "09:05", "09:10"], ["Backup", "09:10", "15:00"]].map(([title, from, to]) => {
        const day = events[0].start.slice(0, 10);
        return { ...events[0], id: title, title, start: day + "T" + from + ":00", end: day + "T" + to + ":00" };
    })`);
    const listed = () => calendar.evaluate((e) => e.calendar.getEvents().map((x) => (x.id.startsWith("udec-spacer:") ? "spacer" : x.id)).join(" "));
    // the lines the chips stand on: one that covers no other needs none of its own
    const lines = () => example.locator(".udec-event").evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
    await expect.poll(listed).toBe("Restart Check Backup spacer spacer");
    await expect.poll(lines).toBe(3);
    await event("Restart").click();
    await remove.click();
    await expect.poll(listed).toBe("Check Backup spacer");
    await expect.poll(lines).toBe(2);
    // the first delete still runs when the second fails: only the second is back
    await event("Check").click();
    await remove.click();
    await expect.poll(listed).toBe("Backup");
    await finish("Check", true);
    await expect.poll(listed).toBe("Check Backup spacer");
    await finish("Restart", true);
    await expect.poll(listed).toBe("Restart Check Backup spacer spacer");
    await expect.poll(lines).toBe(3);
    // the message and the count name the reader's events only
    await expect(status).toHaveText('"Check" could not be deleted. "Restart" could not be deleted.');
    await example.getByRole("searchbox").fill("nothing like this");
    await expect(status).toContainText("3");
});

test("Event calendar: a remount while -OnDelete runs, as PSU does on a theme switch, keeps the message", async ({ page }) => {
    const { example, event, status, remove, finish } = await openWithDelete(page);
    const name = "Patch window Ring 0";
    await event(name).click();
    await remove.click();
    await remounted(example, () => page.evaluate(() => window.deletes.remount()));
    await finish("p0", true);
    await expect(event(name)).toHaveCount(1);
    await expect(status).toContainText(name);
    // and a remount after the failure
    await remounted(example, () => page.evaluate(() => window.deletes.remount()));
    await expect(status).toContainText(name);
});

test("Event calendar: the first move of the divider starts at the panel's width, and the divider gets back to it", async ({ page }) => {
    // enlarged on a wide window, the panel's 340 px are less than 20 % of the width
    await page.setViewportSize({ width: 3000, height: 900 });
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    const divider = example.getByRole("separator");
    const panelWidth = () => example.locator(".udec-panel").evaluate((e) => e.getBoundingClientRect().width);
    const near = (width) => expect.poll(async () => Math.abs(await panelWidth() - width)).toBeLessThan(1.5);
    await example.getByRole("button", { name: "Enlarge" }).click();
    const first = await panelWidth();
    expect(first / 3000).toBeLessThan(0.2);
    // from the divider's edge, not its middle: it does not jump to the pointer either
    const box = await divider.boundingBox();
    const x = box.x + 1;
    const y = box.y + 40;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 5, y);
    await near(first + 5);
    await page.mouse.move(x - 400, y, { steps: 4 });
    await near(first + 400);
    await page.mouse.move(x + 200, y, { steps: 4 });
    await near(first);
    await page.mouse.up();
    // the keys: a step of 2 %, and Home is the first width
    await divider.focus();
    await page.keyboard.press("ArrowLeft");
    await near(first + 60);
    await page.keyboard.press("Home");
    await near(first);
    expect(await divider.getAttribute("aria-valuenow")).toBe(await divider.getAttribute("aria-valuemin"));
    // back at the first width the panel follows its token again, also in a smaller window
    await page.setViewportSize({ width: 1200, height: 900 });
    await near(first);
    // a panel that stays moved keeps its least share when the window gets smaller
    await page.setViewportSize({ width: 3000, height: 900 });
    await page.keyboard.press("ArrowLeft");
    await near(first + 60);
    await page.setViewportSize({ width: 1200, height: 900 });
    await expect.poll(async () => await panelWidth() / await example.locator(".udec-body").evaluate((e) => e.getBoundingClientRect().width)).toBeCloseTo(0.2, 2);
    await expect(divider).toHaveAttribute("aria-valuenow", "20");
});

// the panel's width token as an app may set it, and a right-to-left page; each in the enlarged calendar
for (const { name, token, dir, width } of [
    { name: "a token over 60 % of the frame", token: "900px", width: 1300 },
    { name: "a token that is a track size", token: "minmax(300px, 25%)", width: 1400 },
    { name: "a flexible token", token: "1fr", width: 1400 },
    { name: "a right-to-left page", dir: "rtl", width: 1400 }
]) {
    test(`Event calendar: the divider starts at the panel's width and gets back to it: ${name}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await openPage(page, "/eventcalendar/");
        const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
        await example.evaluate((e, { token, dir }) => {
            if (token) e.style.setProperty("--psu-calendar-panel-width", token);
            if (dir) e.dir = dir;
        }, { token, dir });
        await example.getByRole("button", { name: "Enlarge" }).click();
        const divider = example.getByRole("separator");
        const widthOf = (part) => example.locator(part).evaluate((e) => e.getBoundingClientRect().width);
        const near = (px) => expect.poll(async () => Math.abs(await widthOf(".udec-panel") - px)).toBeLessThan(1.5);
        const announced = async () => expect.poll(async () => Number(await divider.getAttribute("aria-valuenow"))).toBe(Math.round(await widthOf(".udec-panel") / await widthOf(".udec-body") * 100));
        const first = await widthOf(".udec-panel");
        await announced();
        // towards the calendar: right on a right-to-left page, where the panel is on the left. The wide
        // panel is at its limit, so it goes the other way
        const box = await divider.boundingBox();
        const y = box.y + 40;
        const change = first / await widthOf(".udec-body") > 0.6 ? -50 : 50;
        const dx = dir === "rtl" ? change : -change;
        await page.mouse.move(box.x + 2, y);
        await page.mouse.down();
        await page.mouse.move(box.x + 2 + dx / 10, y);
        await near(first + change / 10);
        await page.mouse.move(box.x + 2 + dx, y);
        await near(first + change);
        await announced();
        // still beside the calendar, which fills the rest
        expect(await widthOf(".udec-main") + await widthOf(".udec-divider") + await widthOf(".udec-panel")).toBeCloseTo(await widthOf(".udec-body"), 0);
        await page.mouse.move(box.x + 2, y);
        await near(first);
        await page.mouse.up();
        await expect(example.locator(".udec-body")).not.toHaveAttribute("data-split");
        // an arrow key moves the divider where it points
        const x = async () => (await divider.boundingBox()).x;
        const from = await x();
        await divider.focus();
        await page.keyboard.press("ArrowRight");
        await expect.poll(x).toBeGreaterThan(from + 5);
        await page.keyboard.press("ArrowLeft");
        await near(first);
        await announced();
    });
}

test("Event calendar: after a resize the divider gets back to the width a relative token gives now, by a drag and by the arrow keys", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.evaluate((e) => e.style.setProperty("--psu-calendar-panel-width", "30%"));
    await example.getByRole("button", { name: "Enlarge" }).click();
    const divider = example.getByRole("separator");
    const body = example.locator(".udec-body");
    const share = () => example.locator(".udec-panel").evaluate((e) => e.getBoundingClientRect().width / e.parentElement.getBoundingClientRect().width * 100);
    await divider.focus();
    await page.keyboard.press("End");
    await page.setViewportSize({ width: 2000, height: 900 });
    await expect.poll(share).toBeCloseTo(60, 0);
    // the limits follow the token's width: 70 % of a frame that was half as wide
    await example.evaluate((e) => e.style.setProperty("--psu-calendar-panel-width", "70%"));
    await page.setViewportSize({ width: 1900, height: 900 });
    await expect(divider).toHaveAttribute("aria-valuemax", "70");
    await example.evaluate((e) => e.style.setProperty("--psu-calendar-panel-width", "30%"));
    await page.setViewportSize({ width: 2000, height: 900 });
    await expect(divider).toHaveAttribute("aria-valuemax", "60");
    // the token's width at the size before the resize is nothing special now
    const drag = async (to) => {
        const box = await divider.boundingBox();
        const frame = await body.boundingBox();
        await page.mouse.move(box.x + 1, box.y + 40);
        await page.mouse.down();
        await page.mouse.move(box.x + 1 - (to - await share()) / 100 * frame.width, box.y + 40, { steps: 4 });
        await page.mouse.up();
    };
    await drag(22);
    await expect.poll(share).toBeCloseTo(22, 0);
    await expect(body).toHaveAttribute("data-split");
    // a drag to a few pixels beside the token's width lands on it
    await drag(30.1);
    await expect(body).not.toHaveAttribute("data-split");
    await expect.poll(share).toBeCloseTo(30, 1);
    // from the least width the steps would pass it: 20, 22 ... 28, 30 at 30 %, so use an odd one
    await example.evaluate((e) => e.style.setProperty("--psu-calendar-panel-width", "24.7%"));
    await page.keyboard.press("Home");
    await expect.poll(share).toBeCloseTo(20, 1);
    for (const step of [22, 24, 24.7]) {
        await page.keyboard.press("ArrowLeft");
        await expect.poll(share).toBeCloseTo(step, 1);
    }
    await expect(body).not.toHaveAttribute("data-split");
    await page.keyboard.press("ArrowLeft");
    await expect.poll(share).toBeCloseTo(26.7, 1);
});

test("Event calendar: moving the divider leaves the panel's content and what is scrolled as they are, and other keys do nothing", async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-event", { hasText: "Patch window Ring 0" }).click();
    // a form and a frame as -DetailContent can return them, long enough to scroll
    await example.locator(".udec-panel-body").evaluate((e) => {
        const content = document.createElement("div");
        content.innerHTML = '<input type="radio" name="when" value="a"><input type="radio" name="when" value="b"><iframe srcdoc="x"></iframe><div style="height: 1500px"></div>' + "Long text that wraps. ".repeat(80);
        window.loads = 0;
        content.querySelector("iframe").addEventListener("load", () => { window.loads += 1; });
        e.append(content);
        window.added = 0;
        new MutationObserver((records) => { window.added += records.flatMap((r) => [...r.addedNodes]).filter((n) => n.nodeType === 1).length; }).observe(e.closest(".udec"), { childList: true, subtree: true });
    });
    const divider = example.getByRole("separator");
    await expect.poll(() => page.evaluate(() => window.loads)).toBe(1);
    // a token as wide as the frame allows, and the calendar scrolled to its end: measuring the token's
    // width gives the calendar another width for a moment
    await example.evaluate((e) => e.style.setProperty("--psu-calendar-panel-width", "300px"));
    await divider.focus();
    await page.keyboard.press("End");
    await example.locator('input[value="b"]').check();
    const state = () => example.evaluate((e) => {
        const [panel, calendar] = [e.querySelector(".udec-panel-body"), e.querySelector(".udec-ec-main")];
        return { radio: e.querySelector("input[name=when]:checked")?.value, panel: Math.round(panel.scrollTop), calendar: Math.round(calendar.scrollLeft), loads: window.loads, added: window.added };
    });
    await example.evaluate((e) => {
        e.querySelector(".udec-panel-body").scrollTop = 1e6;
        e.querySelector(".udec-ec-main").scrollLeft = 1e6;
        window.added = 0;
    });
    await divider.focus();
    const before = await state();
    expect(before.panel).toBeGreaterThan(100);
    expect(before.calendar).toBeGreaterThan(100);
    // End at the end: measured, but nothing moves
    await page.keyboard.press("End");
    expect(await state()).toEqual(before);
    // the same for a press on the divider that moves by nothing
    const box = await divider.boundingBox();
    const y = Math.max(box.y, 0) + 40;
    await page.mouse.move(box.x + 1, y);
    await page.mouse.down();
    await page.mouse.up();
    expect(await state()).toEqual(before);
    // a step and a drag that do move: the content stays the same, and the calendar's place too, which has more room to scroll
    await example.evaluate((e) => { e.querySelector(".udec-panel-body").scrollTop = 200; e.querySelector(".udec-ec-main").scrollLeft = 300; });
    await page.keyboard.press("ArrowRight");
    await page.mouse.move(box.x + 30, y);
    await page.mouse.down();
    await page.mouse.move(box.x + 60, y, { steps: 3 });
    await page.mouse.up();
    expect(await state()).toMatchObject({ radio: "b", panel: 200, calendar: 300, loads: 1, added: 0 });
    // a key the divider does not take measures nothing
    const touched = await example.locator(".udec-body").evaluate(async (e) => {
        let count = 0;
        const observer = new MutationObserver((records) => { count += records.length; });
        observer.observe(e, { attributes: true, attributeFilter: ["data-split"] });
        e.querySelector("[role=separator]").dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
        await new Promise((done) => setTimeout(done, 50));
        observer.disconnect();
        return count;
    });
    expect(touched).toBe(0);
});

test("Event calendar: a panel token wider than the frame leaves the calendar 20 % once the divider moves", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.evaluate((e) => e.style.setProperty("--psu-calendar-panel-width", "1500px"));
    await example.getByRole("button", { name: "Enlarge" }).click();
    // announced as the whole width, not more
    await expect(example.getByRole("separator")).toHaveAttribute("aria-valuenow", "100");
    await example.getByRole("separator").focus();
    await page.keyboard.press("End");
    const share = () => example.locator(".udec-main").evaluate((e) => e.getBoundingClientRect().width / e.parentElement.getBoundingClientRect().width);
    await expect.poll(share).toBeCloseTo(0.2, 2);
});

test("the charts follow the site's light/dark switch", async ({ page }) => {
    await openPage(page, "/echarts/");
    const before = await page.evaluate(() => document.documentElement.dataset.theme);
    const textBefore = (await examplesState(page))[0].textColor;
    await page.locator("[data-md-component=palette] label:visible").first().click();
    await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).not.toBe(before);
    await expect.poll(async () => (await examplesState(page))[0].textColor).not.toBe(textBefore);
    for (const e of await examplesState(page)) expect(e.colors, `${e.id} keeps a palette`).toBeGreaterThan(0);
});

test("charts take --psu-chart-* from a stylesheet added, rewritten or removed after the first draw (#257)", async ({ page }) => {
    await openPage(page, "/echarts/");
    const example = page.locator('[data-example="a-bar-chart-from-any-powershell-objects"]');
    // the colour ECharts gives the first series, as drawn now
    const first = () => example.evaluate((el) => [...el.querySelectorAll("div")].find((n) => n.echarts).echarts.getModel().getSeriesByIndex(0).getData().getVisual("style").fill.toLowerCase());
    await expect.poll(first).not.toBe("");
    const before = await first();
    // a <style> inside a wrapper, as New-UDHtml adds one
    await page.evaluate(() => {
        const holder = document.createElement("div");
        holder.id = "late-style";
        holder.innerHTML = "<div><style>:root { --psu-chart-1: #e53935; }</style></div>";
        document.body.appendChild(holder);
    });
    await expect.poll(first).toBe("#e53935");
    // its text rewritten
    await page.evaluate(() => { document.querySelector("#late-style style").textContent = ":root { --psu-chart-1: #43a047; }"; });
    await expect.poll(first).toBe("#43a047");
    // removed: the colour from before comes back
    await page.evaluate(() => document.querySelector("#late-style").remove());
    await expect.poll(first).toBe(before);
    // a stylesheet <link> applies once it has loaded
    await page.evaluate(() => {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "data:text/css," + encodeURIComponent(":root { --psu-chart-1: #fb8c00; }");
        document.head.appendChild(link);
    });
    await expect.poll(first).toBe("#fb8c00");
    // tokens for a class on <html>: the chart follows the class
    await page.evaluate(() => {
        const style = document.createElement("style");
        style.textContent = "html.brand { --psu-chart-1: #8e24aa; }";
        document.head.appendChild(style);
    });
    await page.evaluate(() => document.documentElement.classList.add("brand"));
    await expect.poll(first).toBe("#8e24aa");
    await page.evaluate(() => document.documentElement.classList.remove("brand"));
    await expect.poll(first).toBe("#fb8c00");
});

test("a chart takes the --psu-chart-* values of its own class, style or part of the page, and no other chart does (#716)", async ({ page }) => {
    await openPage(page, "/echarts/lines-and-time/");
    // two charts with a trend line, as drawn: the first series' colour, the text's and the trend line's
    const looks = () => page.evaluate(() => ["weekly-rhythm-smoothed-a-7-point-average", "moving-averages-in-a-style-of-their-own"].map((id) => {
        const chart = [...document.querySelector(`[data-example="${id}"]`).querySelectorAll("div")].find((n) => n.echarts)?.echarts;
        if (!chart) return null;
        const series = chart.getModel().getSeries();
        const trend = chart.getOption().series.findIndex((s) => s.trendOf);
        return [series[0].getData().getVisual("style").stroke ?? series[0].getData().getVisual("style").fill, chart.getModel().get("textStyle.color"), series[trend].get("lineStyle.color") ?? "none"].map((c) => String(c).toLowerCase());
    }));
    await expect.poll(async () => (await looks()).every(Boolean)).toBe(true);
    const [, other] = await looks();
    const chart = page.locator('[data-example="weekly-rhythm-smoothed-a-7-point-average"]');
    await page.evaluate(() => {
        const style = document.createElement("style");
        style.textContent = `.own-look { --psu-chart-1: #7b1fa2; --psu-chart-text: #455a64; --psu-chart-trend-color: #e3000f; }
            [data-theme=dark] .own-look { --psu-chart-1: #ce93d8; --psu-chart-text: #cfd8dc; --psu-chart-trend-color: #ff6b6b; }`;
        document.head.appendChild(style);
        document.documentElement.setAttribute("data-theme", "light");
    });
    const own = chart.locator("> div").first();
    await own.evaluate((el) => el.classList.add("own-look"));
    await expect.poll(async () => (await looks())[0]).toEqual(["#7b1fa2", "#455a64", "#e3000f"]);
    expect((await looks())[1]).toEqual(other);
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await expect.poll(async () => (await looks())[0]).toEqual(["#ce93d8", "#cfd8dc", "#ff6b6b"]);
    // the element's own style wins over the class, and a part of the page reaches the chart in it
    await own.evaluate((el) => el.style.setProperty("--psu-chart-1", "#00897b"));
    await expect.poll(async () => (await looks())[0][0]).toBe("#00897b");
    await own.evaluate((el) => { el.classList.remove("own-look"); el.style.removeProperty("--psu-chart-1"); });
    await chart.evaluate((el) => el.style.setProperty("--psu-chart-1", "#fb8c00"));
    await expect.poll(async () => (await looks())[0][0]).toBe("#fb8c00");
});

test("pages opened without a reload get their charts", async ({ page }) => {
    await openPage(page, "/echarts/");
    await page.evaluate(() => {
        window.__samePage = true;
    });
    await page.locator("nav a[href$='shares/']").first().click();
    await expect(page).toHaveURL(/\/echarts\/shares\/$/);
    await expect.poll(async () => (await examplesState(page)).filter((e) => !e.pending).length, { timeout: 15000 }).toBe(5);
    // Zensical's instant navigation: the document stayed, only the content changed
    expect(await page.evaluate(() => window.__samePage)).toBe(true);
});

test("a mouse click on a bar gives the row, as $EventData would", async ({ page }) => {
    await openPage(page, "/echarts/interaction/");
    const example = page.locator('[data-example="click-and-range-selection"]');
    await example.scrollIntoViewIfNeeded();
    // pixel of the fourth bar's middle, from the chart itself
    const point = await example.evaluate((el) => {
        const d = [...el.querySelectorAll("div")].find((x) => x.echarts);
        const c = d.echarts;
        const item = c.getOption().series[0].data[3];
        const value = Array.isArray(item) ? item : item.value;
        const [x, y] = c.convertToPixel({ seriesIndex: 0 }, [value[0], value[1] / 2]);
        const box = d.getBoundingClientRect();
        return { x: box.left + x, y: box.top + y };
    });
    await page.mouse.click(point.x, point.y);
    // the payload shows right below the clicked example, not somewhere else on the page
    const panel = page.locator('[data-example="click-and-range-selection"] + .psu-event');
    await expect(panel).toContainText("-OnClick");
    await expect(panel).toContainText('"Opened": 42');
    await panel.getByRole("button", { name: "Close" }).click();
    await expect(panel).toHaveCount(0);
});

// the page passes setState back as props, as PSU does (charts.jsx WithState): the reader's zoom must
// not replace -Zoom, or the next draw has no slider and puts the axis labels under it (#399)
test("after a wheel zoom and a resize the slider keeps its room below the axis labels and the zoomed window", async ({ page }) => {
    await openPage(page, "/echarts/lines-and-time/");
    const example = page.locator('[data-example="time-axis-with-zoom-and-a-reference-line"]');
    await example.scrollIntoViewIfNeeded();
    // the plot's bottom edge (the axis line, labels below it), the slider's top edge and the window, in pixels of the chart
    const layout = () => example.evaluate((el) => {
        const c = [...el.querySelectorAll("div")].find((x) => x.echarts).echarts;
        const plot = c.getModel().getComponent("grid", 0).coordinateSystem.getRect();
        const slider = c.getOption().dataZoom.find((z) => z && z.type === "slider");
        return { gap: slider ? c.getHeight() - slider.bottom - slider.height - (plot.y + plot.height) : null, window: slider ? [Math.round(slider.start), Math.round(slider.end)] : null };
    });
    const before = await layout();
    expect(before.window).toEqual([0, 100]);
    const box = await example.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, -400);
    await expect.poll(async () => (await layout()).window[0]).toBeGreaterThan(0);
    const zoomed = await layout();
    await page.setViewportSize({ width: 500, height: 900 });
    // the narrow layout moves the labels by a few pixels; without the room they reach into the slider (gap below 0)
    await expect.poll(async () => (await layout()).gap).toBeGreaterThan(before.gap / 2);
    expect((await layout()).window).toEqual(zoomed.window);
});

test("narrow window: charts shrink with the page", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPage(page, "/echarts/bars/");
    await expect.poll(async () => (await examplesState(page)).every((e) => e.width <= 390 && Math.abs(e.width - e.canvasWidth) <= 2), { timeout: 10000 }).toBe(true);
    // nothing makes the page scroll sideways
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});

test("phone: the start page shows Getting started on its first screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPage(page, "/");
    const start = page.locator("article").getByRole("link", { name: "Getting started" });
    await expect(start).toBeInViewport({ ratio: 1 });
    await start.click();
    await expect(page).toHaveURL(/\/getting-started\/$/);
});

test("CSV export downloads the rows", async ({ page }) => {
    await openPage(page, "/echarts/");
    const download = page.waitForEvent("download");
    await page.locator('[data-example="a-bar-chart-from-any-powershell-objects"]').evaluate((el) => {
        const d = [...el.querySelectorAll("div")].find((x) => x.echarts);
        d.echarts.getOption().toolbox[0].feature.myCsv.onclick();
    });
    const file = await download;
    expect(file.suggestedFilename()).toMatch(/\.csv$/);
    const text = await (await file.createReadStream()).toArray();
    const csv = Buffer.concat(text).toString("utf8");
    expect(csv).toContain("Month");
    expect(csv.split("\r\n").length).toBeGreaterThan(6);
});

test("Perspective: the grid holds the rows and follows the switch", async ({ page }) => {
    await openPage(page, "/perspective/");
    const viewer = page.locator('[data-example="datagrid-that-readers-rearrange"] perspective-viewer');
    // the element is defined once the lazy Perspective chunk has loaded, the table a moment later
    const rows = () => viewer.evaluate(async (v) => {
        try {
            return await (await v.getTable()).size();
        } catch {
            return -1; // not defined yet, or no table loaded yet
        }
    });
    await expect.poll(rows, { timeout: 30000 }).toBe(800);
    const theme = () => viewer.evaluate(async (v) => (await v.save()).theme);
    const before = await theme();
    await page.locator("[data-md-component=palette] label:visible").first().click();
    await expect.poll(theme).not.toBe(before);
});

// PSU sets no color-scheme on the page, unlike the site; without one, Perspective asks the operating system
test("Perspective: status bar and settings follow the app, not the operating system", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await openPage(page, "/perspective/view/");
    await page.addStyleTag({ content: "html, body, [data-md-color-scheme] { color-scheme: normal !important; }" });
    const viewer = page.locator('[data-example="which-month-is-sunny-in-which-city"] perspective-viewer');
    await expect(viewer.locator("#status_bar")).toHaveCSS("background-color", "rgb(255, 255, 255)", { timeout: 30000 });
    await page.locator("[data-md-component=palette] label:visible").first().click();
    await expect(viewer.locator("#status_bar")).toHaveCSS("background-color", "rgb(36, 37, 38)");
    await expect(viewer.locator("#settings_panel")).toHaveCSS("background-color", "rgb(36, 37, 38)");

    // the chart picker shades the entry under the pointer, and never turns it white
    await viewer.locator("#plugin_selector_container").click();
    const entry = viewer.locator("#plugin_selector_container .plugin-select-item").nth(3);
    await entry.hover();
    await expect(entry).toHaveCSS("background-color", /0\.15\)$/);

    // a second view follows the switch too
    await page.keyboard.press("Escape");
    await viewer.evaluate(async (v) => {
        const { table, theme } = await v.save();
        await v.addPanel({ table, theme });
    });
    await expect(viewer.locator("perspective-viewer-tab")).toHaveCount(2);
    await page.locator("[data-md-component=palette] label:visible").first().click();
    const themes = () => viewer.evaluate(async (v) => Promise.all(v.getPanelNames().map(async (panel) => (await v.save({ panel })).theme)));
    await expect.poll(themes).toEqual(["Pro Light", "Pro Light"]);
});

test("Perspective: the only view cannot be closed", async ({ page }) => {
    await openPage(page, "/perspective/view/");
    const viewer = page.locator('[data-example="which-month-is-sunny-in-which-city"] perspective-viewer');
    const tabs = viewer.locator("perspective-viewer-tab");
    const plugin = () => viewer.evaluate(async (v) => {
        try {
            return (await v.save()).plugin;
        } catch {
            return ""; // not defined yet, or no view
        }
    });
    // a view that is still drawing closes the menu, so opening it is tried again
    const menu = (entry) => expect(async () => {
        await tabs.first().click({ button: "right", position: { x: 60, y: 10 } });
        await page.getByText(entry, { exact: true }).first().click({ timeout: 1000 });
    }).toPass({ timeout: 20000 });
    await expect.poll(plugin, { timeout: 30000 }).toBe("Heatmap");
    await expect(tabs.locator(".psp-tab-close")).toBeHidden();

    // the menu's Close starts the view again
    await viewer.evaluate((v) => v.restore({ plugin: "Treemap" }));
    await expect.poll(plugin).toBe("Treemap");
    await menu("Close");
    await expect.poll(plugin).toBe("Heatmap");
    await expect(tabs).toHaveCount(1);

    // a second view can be closed
    await menu("Duplicate");
    await expect(tabs).toHaveCount(2);
    await tabs.last().locator(".psp-tab-close").click();
    await expect(tabs).toHaveCount(1);
    await expect(tabs.locator(".psp-tab-close")).toBeHidden();
});

// -TooltipMode Auto with a real mouse: the segment under the pointer, the total between the stacks
// the ECharts instance of an example and the page pixel of a value
async function chartPoint(example, seriesIndex, dataIndex, part = 0.5) {
    return example.evaluate((el, [si, di, f]) => {
        const d = [...el.querySelectorAll("div")].find((x) => x.echarts);
        const c = d.echarts;
        const box = d.getBoundingClientRect();
        const s = c.getOption().series;
        // the middle of segment si: the sum of the segments below it plus a share of its own value
        const valueAt = (i) => { const v = s[i].data[di]; return v && typeof v === "object" ? v.value : v; };
        let below = 0;
        for (let i = 0; i < si; i++) below += valueAt(i) || 0;
        const [x, y] = c.convertToPixel({ seriesIndex: si }, [di, below + f * (valueAt(si) || 0)]);
        return { x: box.left + x, y: box.top + y, name: s[si].name, names: s.map((x) => x.name) };
    }, [seriesIndex, dataIndex, part]);
}
async function tooltipText(example) {
    return example.evaluate((el) => {
        const d = [...el.querySelectorAll("div")].find((x) => x.echarts);
        // ECharts' tooltip is the HTML element it adds to the chart, shown with opacity 1
        const tip = [...d.querySelectorAll("div")].find((x) => x.style.zIndex === "9999999" && getComputedStyle(x).display !== "none" && getComputedStyle(x).opacity !== "0");
        return tip ? tip.innerText : "";
    });
}

test("tooltip on a stacked bar: the hovered segment and the total, between the stacks the total only", async ({ page }) => {
    await openPage(page, "/echarts/labels/");
    const example = page.locator('[data-example="tooltip-on-the-hovered-segment"]');
    await example.scrollIntoViewIfNeeded();
    const seg = await chartPoint(example, 5, 2);
    // the bars grow into place while the chart animates in: point again until it has settled
    await expect(async () => {
        await page.mouse.move(seg.x - 30, seg.y + 4);
        await page.mouse.move(seg.x, seg.y, { steps: 4 });
        await expect.poll(() => tooltipText(example), { timeout: 1000 }).toContain(seg.name);
        await expect.poll(() => tooltipText(example), { timeout: 1000 }).not.toContain(seg.names.find((n) => n !== seg.name));
    }).toPass({ timeout: 15000 });
    const onSegment = await tooltipText(example);
    expect(onSegment).toContain("Total");
    // no other department in the tooltip
    for (const other of seg.names.filter((n) => n !== seg.name)) expect(onSegment).not.toContain(other);
    // the same height, between the third and fourth stack
    const next = await chartPoint(example, 5, 3);
    await page.mouse.move((seg.x + next.x) / 2, seg.y, { steps: 4 });
    await expect.poll(() => tooltipText(example)).not.toContain(seg.name);
    const gap = await tooltipText(example);
    expect(gap).toContain("Total");
    for (const n of seg.names) expect(gap).not.toContain(n);
});

test("tooltip on a line: the hovered point alone, between the points every series", async ({ page }) => {
    await openPage(page, "/echarts/lines-and-time/");
    const example = page.locator('[data-example="pins-on-single-values"]');
    await example.scrollIntoViewIfNeeded();
    const at = (si, x) => example.evaluate((el, [s, xi]) => {
        const d = [...el.querySelectorAll("div")].find((n) => n.echarts);
        const c = d.echarts;
        const box = d.getBoundingClientRect();
        const series = c.getOption().series;
        const v = series[s].data[Math.round(xi)];
        const [px, py] = c.convertToPixel({ seriesIndex: s }, [xi, v && typeof v === "object" ? v.value : v]);
        return { x: box.left + px, y: box.top + py, names: series.map((n) => n.name) };
    }, [si, x]);
    const point = await at(1, 4);
    const [windows, linux] = point.names;
    // the symbols move into place while the chart animates in: point again until it has settled
    await expect(async () => {
        await page.mouse.move(point.x - 20, point.y - 20);
        await page.mouse.move(point.x, point.y, { steps: 4 });
        await expect.poll(() => tooltipText(example), { timeout: 1000 }).not.toContain(windows);
    }).toPass({ timeout: 15000 });
    expect(await tooltipText(example)).toContain(linux);
    // halfway to the next week, clear of both lines
    const next = await at(1, 5);
    await page.mouse.move((point.x + next.x) / 2, Math.min(point.y, next.y) - 60, { steps: 4 });
    await expect.poll(() => tooltipText(example)).toContain(windows);
    expect(await tooltipText(example)).toContain(linux);
});

test("tooltip after the toolbox stacks grouped bars: between the stacks the total only", async ({ page }) => {
    await openPage(page, "/echarts/");
    const example = page.locator('[data-example="a-bar-chart-from-any-powershell-objects"]');
    await example.scrollIntoViewIfNeeded();
    // the toolbox's Stack button, found by its title in the chart's own drawing
    const stackButton = await example.evaluate((el) => {
        const d = [...el.querySelectorAll("div")].find((n) => n.echarts);
        const box = d.getBoundingClientRect();
        const icon = d.echarts.getZr().storage.getDisplayList().find((e) => e.__title === "Stack");
        const r = icon.getBoundingRect().clone();
        r.applyTransform(icon.getComputedTransform());
        return { x: box.left + r.x + r.width / 2, y: box.top + r.y + r.height / 2 };
    });
    await page.mouse.click(stackButton.x, stackButton.y);
    await expect.poll(() => example.evaluate((el) => [...el.querySelectorAll("div")].find((n) => n.echarts).echarts.getOption().series[0].stack)).toBeTruthy();
    const a = await chartPoint(example, 0, 1);
    const b = await chartPoint(example, 0, 2);
    await expect(async () => {
        await page.mouse.move(a.x, a.y);
        await page.mouse.move((a.x + b.x) / 2, a.y, { steps: 4 });
        await expect.poll(() => tooltipText(example), { timeout: 1000 }).toContain("Total");
    }).toPass({ timeout: 15000 });
    for (const n of a.names) expect(await tooltipText(example)).not.toContain(n);
});

test("tooltip after Restore in the toolbox: grouped bars list every series again", async ({ page }) => {
    await openPage(page, "/echarts/");
    const example = page.locator('[data-example="a-bar-chart-from-any-powershell-objects"]');
    // the chart in the middle of the window and at rest before its icons are measured: at the window's
    // edge, WebKit on Linux missed the Restore click
    await centredAtRest(example);
    const button = (title) => example.evaluate((el, t) => {
        const d = [...el.querySelectorAll("div")].find((n) => n.echarts);
        const box = d.getBoundingClientRect();
        const icon = d.echarts.getZr().storage.getDisplayList().find((e) => e.__title === t);
        const r = icon.getBoundingRect().clone();
        r.applyTransform(icon.getComputedTransform());
        return { x: box.left + r.x + r.width / 2, y: box.top + r.y + r.height / 2 };
    }, title);
    const stack = await button("Stack");
    // Restore only once the stacked bars are drawn: a Restore while ECharts still draws them (WebKit
    // in a full run) leaves them stacked
    await example.evaluate((el) => {
        const chart = [...el.querySelectorAll("div")].find((n) => n.echarts).echarts;
        el.dataset.stackDrawn = "";
        chart.on("finished", function drawn() {
            if (!chart.getOption().series[0].stack) return;
            el.dataset.stackDrawn = "yes";
            chart.off("finished", drawn);
        });
    });
    await page.mouse.click(stack.x, stack.y);
    await expect(example).toHaveAttribute("data-stack-drawn", "yes");
    const restore = await button("Restore");
    await page.mouse.click(restore.x, restore.y);
    await expect.poll(() => example.evaluate((el) => [...el.querySelectorAll("div")].find((n) => n.echarts).echarts.getOption().series[0].stack || "")).toBe("");
    const a = await chartPoint(example, 0, 1);
    const b = await chartPoint(example, 0, 2);
    await expect(async () => {
        await page.mouse.move(a.x, a.y - 80);
        await page.mouse.move((a.x + b.x) / 2, a.y - 80, { steps: 4 });
        await expect.poll(() => tooltipText(example), { timeout: 1000 }).toContain(a.names[1]);
    }).toPass({ timeout: 15000 });
    const t = await tooltipText(example);
    for (const n of a.names) expect(t).toContain(n);
    expect(t).not.toContain("Total");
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

test("Media: the carousel goes on with a button and an arrow key, and its other slides stay out of reach", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/media/carousel/");
    const example = page.locator('[data-example="what-do-our-sites-look-like"]');
    const current = example.locator(".swiper-slide:not([inert]) .udmd-title");
    await expect(current).toHaveText("Berlin");
    await example.getByRole("button", { name: "Stop automatic change" }).click();
    await expect(example.getByRole("button", { name: "Start automatic change" })).toBeVisible();
    const next = example.getByRole("button", { name: "Next slide" });
    await next.click();
    await expect(current).toHaveText("Hamburg");
    // Safari gives a button no focus after a click
    await next.focus();
    await page.keyboard.press("ArrowRight");
    await expect(current).toHaveText("Oslo");
    expect(errors).toEqual([]);
});

test("Media: every dot of a row of cards leads somewhere, and the last one ends the row", async ({ page }) => {
    await openPage(page, "/media/carousel/");
    const example = page.locator('[data-example="how-many-servers-does-each-site-have"]');
    const dots = example.locator(".udmd-dot");
    // the last cards stand side by side, so there are fewer dots than the six cards
    await expect(dots.first()).toBeVisible();
    await expect(dots.nth(5)).toHaveCount(0);
    for (let i = await dots.count() - 1; i >= 0; i -= 1) {
        await dots.nth(i).click();
        await expect(dots.nth(i)).toHaveAttribute("aria-current", "true");
        if (i === await dots.count() - 1) await expect(example.getByRole("button", { name: "Next slide" })).toBeDisabled();
    }
});

// PSU around one example of the media module: set() is another value from the command, setElement() is
// Set-UDElement, state() is Get-UDElement, remount() what PSU does on a theme switch: a new component with the
// props of the command, without what Set-UDElement set. calls counts events.
async function openInPsu(page, path, name, component) {
    await page.addInitScript(() => {
        const topics = new Map();
        window.UniversalDashboard = {
            subscribe: (topic, run) => {
                const token = { topic, run };
                topics.set(topic, [...(topics.get(topic) || []), token]);
                return token;
            },
            unsubscribe: (token) => topics.set(token.topic, topics.get(token.topic).filter((t) => t !== token)),
            publish: (topic, event) => (topics.get(topic) || []).forEach((t) => t.run(topic, event))
        };
    });
    await openPage(page, path);
    const example = page.locator(`[data-example="${name}"]`);
    await example.locator(`.udmd-${component}`).evaluate((root) => {
        let fiber = root[Object.keys(root).find((k) => k.startsWith("__reactFiber$"))];
        while (!fiber.memoizedProps?.setState) fiber = fiber.return;
        const { setState, id, render, ...first } = fiber.memoizedProps;
        const lost = {};
        const outer = fiber.return.memoizedProps;
        const calls = {};
        const counted = (events) => Object.fromEntries(events.map((e) => [e, () => { calls[e] = (calls[e] || 0) + 1; }]));
        window.psu = {
            calls, set: setState, count: (...events) => setState(counted(events)),
            setElement: (state) => { for (const name of Object.keys(state)) lost[name] = first[name]; window.UniversalDashboard.publish(id, { type: "setState", state }); setState(state); },
            state: () => { let answer; window.UniversalDashboard.publish(id, { type: "requestState", callback: (s) => { answer = s; } }); return answer; },
            // late: PSU's Paper draws what stands on it a moment after the component around it
            remount: (late) => {
                const { Component } = outer;
                outer.Component = (props) => Component(props);
                setState({ ...lost, ...(late ? { render: () => null } : {}) });
            },
            draw: () => setState({ render })
        };
    });
    const run = (method, ...args) => page.evaluate(([m, a]) => window.psu[m](...a), [method, args]);
    const psu = async (method, ...args) => {
        if (method !== "remount") return run(method, ...args);
        await remounted(example.locator(`.udmd-${component}`).first(), () => run(method, ...args));
        if (!args[0]) return undefined;
        await page.waitForTimeout(100);
        return run("draw");
    };
    return { example, psu, calls: () => page.evaluate(() => window.psu.calls) };
}

test("Media: Set-UDElement moves a carousel each time, and a remount keeps the slide and the stop without an event", async ({ page }) => {
    const { example, psu, calls } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const at = async () => (await psu("state")).index;
    const pause = example.getByRole("button", { name: "Stop automatic change" });
    await pause.click();
    for (let i = 0; i < 2; i += 1) {
        await psu("setElement", { index: 1 });
        await expect.poll(at).toBe(1);
        await example.getByRole("button", { name: "Next slide" }).click();
        await expect.poll(at).toBe(2);
        await expect(example.locator("[aria-live=polite]")).toContainText("Slide 3 of 3");
    }
    await psu("count", "onChange");
    for (const late of [false, true]) {
        await psu("remount", late);
        await expect(example.locator(".swiper-slide:not([inert]) .udmd-title")).toHaveText("Oslo");
        await expect.poll(at).toBe(2);
        await expect(example.getByRole("button", { name: "Start automatic change" })).toBeVisible();
    }
    expect(await calls()).toEqual({});
});

test("Media: dragging in a table or a part with the class for it does not page", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "how-many-servers-does-each-site-have", "carousel");
    const drag = async (target) => {
        const box = await target.boundingBox();
        await page.mouse.move(box.x + box.width - 5, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x - 200, box.y + box.height / 2, { steps: 8 });
        await page.mouse.up();
    };
    const content = example.locator(".udmd-content").first();
    await content.evaluate((el) => el.insertAdjacentHTML("beforeend", "<table id='in-slide' style='width:100%'><tbody><tr><td>Team Linux</td></tr></tbody></table><div class='swiper-no-swiping'>Map</div>"));
    await example.scrollIntoViewIfNeeded();
    for (const part of ["#in-slide td", ".swiper-no-swiping"]) {
        await drag(content.locator(part));
        await page.waitForTimeout(500);
        expect((await psu("state")).index, part).toBe(0);
    }
    await drag(content.locator(".udmd-number"));
    await expect.poll(async () => (await psu("state")).index).toBeGreaterThan(0);
});

test("Media: a comparison and a video in a slide that can be clicked keep the mouse and the click", async ({ page }) => {
    const { example, psu, calls } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const image = await example.locator("img.udmd-image").first().getAttribute("src");
    const film = "data:video/mp4;base64,AAAA";
    await psu("count", "onClick");
    await psu("set", { autoPlay: 0, index: 0, slides: [
        { title: "Compare", content: [{ type: "ud-image-compare", id: "compare-in-slide", before: image, after: image, noCard: true }] },
        { title: "Film", content: [{ type: "ud-media-video", id: "film-in-slide", source: film }] }
    ] });
    const side = await example.locator(".swiper-slide-active .udmd-slider").boundingBox();
    await page.mouse.move(side.x + side.width / 2, side.y + side.height / 2);
    await page.mouse.down();
    await page.mouse.move(side.x + side.width / 5, side.y + side.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect(example.getByRole("slider").first()).toHaveAttribute("aria-valuenow", /^(1\d|2\d)/);
    await page.waitForTimeout(500);
    expect((await psu("state")).index).toBe(0);
    await psu("setElement", { index: 1 });
    await expect.poll(async () => (await psu("state")).index).toBe(1);
    await example.locator(".swiper-slide-active .udmd-video").click({ position: { x: 20, y: 20 } });
    expect((await calls()).onClick).toBeUndefined();
    await example.locator(".swiper-slide-active .udmd-title").click();
    await expect.poll(async () => (await calls()).onClick).toBe(1);
});

test("Media: slides that change by themselves wait for a finger on a part that does not page", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    await psu("set", { autoPlay: 60, index: 0 });
    await example.locator(".swiper-slide-active .udmd-slide").evaluate((el) => el.insertAdjacentHTML("beforeend", "<div class='swiper-no-swiping'>Map</div>"));
    const map = example.locator(".swiper-no-swiping");
    const finger = (type) => map.dispatchEvent(type, { pointerType: "touch", pointerId: 7, isPrimary: true, bubbles: true });
    await finger("pointerdown");
    await psu("set", { autoPlay: 1 });
    const { index } = await psu("state");
    await page.waitForTimeout(1800);
    expect((await psu("state")).index).toBe(index);
    await finger("pointerup");
    await expect.poll(async () => (await psu("state")).index).not.toBe(index);
});

test("Media: a select box in a slide gets the press of the mouse it opens on, and keeps the arrow keys", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "how-many-servers-does-each-site-have", "carousel");
    await example.locator(".udmd-content").first().evaluate((el) => {
        // the elements of PSU's New-UDSelect (MUI)
        el.insertAdjacentHTML("beforeend", "<div class='MuiInputBase-root'><div id='select-in-slide' role='combobox' tabindex='0'>Berlin</div></div>");
        el.querySelector("#select-in-slide").addEventListener("mousedown", (event) => { event.target.dataset.pressed = "true"; });
    });
    await page.locator("#select-in-slide").click();
    await expect(page.locator("#select-in-slide")).toHaveAttribute("data-pressed", "true");
    await page.locator("#select-in-slide").press("ArrowRight");
    await page.waitForTimeout(500);
    expect((await psu("state")).index).toBe(0);
});

test("Media: a number keeps what Set-UDElement set through a remount, and a new value from the command wins", async ({ page }) => {
    const { psu } = await openInPsu(page, "/media/numbers/", "what-did-the-servers-cost-in-december", "number");
    const value = async () => (await psu("state")).value;
    await psu("setElement", { value: 28 });
    await expect.poll(value).toBe(28);
    for (const late of [false, true]) {
        await psu("remount", late);
        await expect.poll(value).toBe(28);
    }
    await psu("setElement", { value: 7 });
    await expect.poll(value).toBe(7);
    await psu("remount");
    await expect.poll(value).toBe(7);
    await psu("set", { value: 99 });
    await expect.poll(value).toBe(99);
});

test("Media: the small pictures follow the keyboard, and the row stays whole", async ({ page, browserName }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    const { example, psu } = await openInPsu(page, "/media/carousel/", "where-is-the-picture-i-look-for", "carousel");
    const small = example.locator(".udmd-thumbnail button");
    await small.first().focus();
    // Safari goes to buttons with Option and Tab
    for (let i = 1; i < await small.count(); i += 1) await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
    await expect(small.last()).toBeFocused();
    // pictures further up that load late push the row down, and WebKit does not make up for it: bring the page back
    // to the row. That does not move the row itself, so the last picture is in view only when the row followed
    const row = example.locator(".udmd-thumbnails");
    await expect(async () => {
        await row.scrollIntoViewIfNeeded();
        await expect(small.last()).toBeInViewport({ ratio: 0.9, timeout: 1000 });
    }).toPass({ timeout: 10000 });
    expect(await row.evaluate((e) => e.scrollLeft)).toBe(0);
    // another size of the window leaves it in view, though the row belongs to the first slide; with a fixed height
    // the carousel and the row take the new size in another order
    for (const [height, ...widths] of [[undefined, 360], ["300px", 844, 320]]) {
        await psu("set", { height });
        for (const width of widths) {
            await page.setViewportSize({ width, height: 800 });
            await page.waitForTimeout(500);
            await row.scrollIntoViewIfNeeded();
            await expect(small.last(), `${width} pixels wide, height ${height}`).toBeInViewport({ ratio: 0.9 });
        }
    }
    await page.keyboard.press("Enter");
    await expect(small.last()).toHaveAttribute("aria-current", "true");
});

test("Media: slides that change by themselves wait for the mouse, and stand still for less motion", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const at = async () => (await psu("state")).index;
    await page.mouse.move(0, 0);
    await psu("set", { autoPlay: 0.6 });
    await expect.poll(at).toBeGreaterThan(0);
    // over the controls, not only over a slide
    await example.getByRole("button", { name: "Next slide" }).hover();
    const held = await at();
    await expect(example.locator("p[aria-live]")).toHaveAttribute("aria-live", "polite");
    await page.waitForTimeout(1500);
    expect(await at()).toBe(held);
    await page.mouse.move(0, 0);
    await expect.poll(at).not.toBe(held);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(example.getByRole("button", { name: /automatic change/ })).toHaveCount(0);
});

test("Media: the line between two pictures goes back to the same place each time, and stays through a remount", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/pictures/", "what-did-the-weekend-change-in-the-server-room", "compare");
    const at = async () => (await psu("state")).position;
    const line = example.getByRole("slider");
    for (let i = 0; i < 2; i += 1) {
        await psu("setElement", { position: 80 });
        await expect.poll(at).toBe(80);
        await line.focus();
        await page.keyboard.press("ArrowRight");
        await expect.poll(at).toBeGreaterThan(80);
    }
    // drawn anew with the same values, as New-UDDynamic does
    const left = await at();
    await psu("set", {});
    await page.waitForTimeout(200);
    expect(await at()).toBe(left);
    const moved = await at();
    for (const late of [false, true]) {
        await psu("remount", late);
        await page.waitForTimeout(300);
        await expect.poll(async () => Math.round(Number(await line.getAttribute("aria-valuenow")))).toBe(moved);
        expect(await at()).toBe(moved);
    }
});

test("Media: a film goes on after a remount without a second -OnPlay, and a stopped one stays stopped", async ({ page }) => {
    const { example, psu, calls } = await openInPsu(page, "/media/video/", "what-is-in-the-server-room", "video");
    const film = example.locator("video");
    const playing = async () => [(await psu("state")).playing, !(await film.evaluate((v) => v.paused))];
    await psu("count", "onPlay", "onPause");
    await psu("set", { muted: true, loop: true });
    // moved ahead before the first start: the place stays, and nothing counts as stopped by the reader
    await film.evaluate((v) => new Promise((done) => { v.addEventListener("timeupdate", done, { once: true }); v.currentTime = 1; }));
    await psu("remount");
    await expect.poll(() => film.evaluate((v) => Math.round(v.currentTime))).toBe(1);
    await psu("set", { autoPlay: true });
    await psu("remount");
    await expect.poll(playing).toEqual([true, true]);
    expect(await calls()).toEqual({ onPlay: 1 });
    await psu("set", { autoPlay: false });
    for (let i = 0; i < 2; i += 1) {
        await psu("remount");
        await expect.poll(playing).toEqual([true, true]);
    }
    expect(await calls()).toEqual({ onPlay: 1 });
    await film.evaluate((v) => v.pause());
    await expect.poll(playing).toEqual([false, false]);
    await psu("set", { autoPlay: true });
    await film.evaluate((v) => v.pause());
    await psu("remount");
    await page.waitForTimeout(800);
    expect(await playing()).toEqual([false, false]);
});

test("Media: a number sends its click, and a long one fits a narrow card", async ({ page }) => {
    await openPage(page, "/media/");
    await page.locator('[data-example="how-are-the-servers-doing-today"] button.udmd-clickable').first().click();
    await expect(page.locator(".psu-event")).toContainText("-OnClick");
    await openPage(page, "/media/numbers/");
    const value = page.locator('[data-example="what-did-the-servers-cost-in-december"] .udmd-value');
    await page.setViewportSize({ width: 320, height: 700 });
    const overflow = () => value.evaluate((el) => el.firstElementChild.getBoundingClientRect().width - el.getBoundingClientRect().width);
    await expect.poll(overflow).toBeLessThanOrEqual(0);
});

test("Media: a picture opens in full size, and Escape gives the focus back; the arrow keys move the line between two", async ({ page }) => {
    await openPage(page, "/media/pictures/");
    const tile = page.locator('[data-example="which-pictures-do-we-have-of-each-site"]').getByRole("button", { name: "Enlarge: Hamburg" });
    await tile.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".yarl__portal_open")).toBeVisible();
    await expect(page.locator(".yarl__counter")).toHaveText("2 / 6");
    await page.keyboard.press("Escape");
    await expect(page.locator(".yarl__portal")).toHaveCount(0);
    await expect(tile).toBeFocused();
    const line = page.locator('[data-example="what-did-the-weekend-change-in-the-server-room"]').getByRole("slider", { name: "Line between the pictures" });
    await line.focus();
    const before = Number(await line.getAttribute("aria-valuenow"));
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => Number(await line.getAttribute("aria-valuenow"))).toBeGreaterThan(before);
});

const box = (locator) => locator.evaluate((el) => { const range = document.createRange(); range.selectNodeContents(el); const { left, right, top, bottom } = range.getBoundingClientRect(); return { left, right, top, bottom }; });

test("Media: two missing pictures and long labels each stay in their half on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { example, psu } = await openInPsu(page, "/media/pictures/", "what-did-the-weekend-change-in-the-server-room", "compare");
    for (const [vertical, start, end] of [[false, "left", "right"], [true, "top", "bottom"]]) {
        const label = vertical ? "Label" : "A label with more words than half of the picture has room for";
        await psu("set", { vertical, before: "javascript:0", after: "javascript:0", beforeLabel: label, afterLabel: label });
        await expect(example.locator(".udmd-side .udmd-missing svg")).toHaveCount(2);
        await expect.poll(() => example.locator(".udmd-slider-vertical").count()).toBe(vertical ? 1 : 0);
        const slider = await example.locator(".udmd-slider").boundingBox();
        const middle = vertical ? slider.y + slider.height / 2 : slider.x + slider.width / 2;
        for (const part of [".udmd-side-label", ".udmd-missing"]) {
            const side = (name) => box(example.locator(`.udmd-side:has(.udmd-side-${name}) ${part}`));
            expect((await side("before"))[end], `${part}, vertical ${vertical}`).toBeLessThanOrEqual(middle);
            expect((await side("after"))[start], `${part}, vertical ${vertical}`).toBeGreaterThanOrEqual(middle);
        }
    }
});

test("Media: the text of a slide covers neither the components below its picture nor itself, and the arrows stand at its sides", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const image = await example.locator("img.udmd-image").first().getAttribute("src");
    const slide = { image, alt: "Berlin", title: "Berlin", text: "The main data center.", content: [{ type: "ud-number", id: "in-slide", value: 42, label: "Servers" }] };
    for (const height of [undefined, "360px"]) {
        await psu("set", { controls: "over", height, slides: [slide, slide] });
        const number = example.locator(".swiper-slide-active .udmd-number");
        await expect(number).toBeVisible();
        const caption = example.locator(".swiper-slide-active .udmd-caption").first();
        await expect.poll(async () => (await number.boundingBox()).y - (await caption.boundingBox()).y - (await caption.boundingBox()).height).toBeGreaterThanOrEqual(0);
    }
    const middle = async (locator) => { const { y, height } = await locator.boundingBox(); return y + height / 2; };
    // longer than the picture is high: the slide grows, and nothing is cut off at the top
    await psu("set", { height: undefined, slides: [{ ...slide, content: undefined, text: "One sentence about the data center. ".repeat(140) }, slide] });
    const stage = await example.locator(".udmd-stage").boundingBox();
    const title = await box(example.locator(".swiper-slide-active .udmd-title").first());
    expect(title.top).toBeGreaterThanOrEqual(stage.y);
    // on a phone the text stands below the picture, and the arrows stay on the picture
    const next = example.getByRole("button", { name: "Next slide" });
    for (const [width, height, shown] of [[1280, undefined, slide], [390, undefined, slide], [1280, "360px", slide], [390, "360px", slide], [390, "360px", { image }]]) {
        await page.setViewportSize({ width, height: 900 });
        await psu("set", { height, slides: [shown, shown] });
        await expect.poll(async () => Math.abs(await middle(next) - await middle(example.locator(".swiper-slide-active img.udmd-image")))).toBeLessThan(2);
    }
    // cards stand side by side: nothing lies over them
    await psu("set", { carouselType: "cards" });
    await expect(example.locator(".udmd-controls-below")).toHaveCount(1);
});

test("Media: a slide that can be clicked shows it with -ShowClickHint, with and without a title", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const image = await example.locator("img.udmd-image").first().getAttribute("src");
    const content = [{ type: "ud-number", id: "in-slide", value: 42, label: "Servers" }];
    const kinds = [{ image, title: "Berlin" }, { image, text: "The main data center." }, { image, href: "/x", linkText: "Open" }, { image }, { content }];
    const marks = ".swiper-slide-active .udmd-slide :is(.udmd-title, .udmd-text, .udmd-mark) > svg";
    await psu("set", { autoPlay: 0, index: 0, slides: [{ image, title: "Berlin" }] });
    await expect(example.locator(marks)).toHaveCount(0);
    await psu("count", "onClick");
    await expect(example.locator(".swiper-slide-active.udmd-clickable")).toHaveCount(1);
    await expect(example.locator(marks)).toHaveCount(0);
    await psu("set", { showClickHint: true });
    for (const slide of kinds) {
        await psu("set", { slides: [slide] });
        const mark = example.locator(marks);
        await expect(mark).toHaveCount(1);
        await mark.scrollIntoViewIfNeeded();
        // nothing lies over it
        await expect.poll(() => mark.evaluate((el) => { const { x, y, width, height } = el.getBoundingClientRect(); return el.parentElement.contains(document.elementFromPoint(x + width / 2, y + height / 2)); }), JSON.stringify(Object.keys(slide))).toBe(true);
    }
});

test("Media: in a carousel within a carousel, the mouse and the arrow keys turn the inner one", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const inner = { type: "ud-carousel", id: "inner", noCard: true, slides: ["One", "Two", "Three"].map((title) => ({ title, text: "A slide of the inner carousel" })) };
    await psu("set", { autoPlay: 0, index: 0, slides: [{ content: [inner] }, { title: "Second" }] });
    const active = example.locator("#inner .swiper-slide-active");
    await expect(active).toContainText("One");
    await active.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await active.boundingBox();
    await page.mouse.move(x + width * 0.8, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width * 0.2, y + height / 2, { steps: 10 });
    await page.mouse.up();
    await expect(active).toContainText("Two");
    await example.locator("#inner .udmd-previous").focus();
    await page.keyboard.press("ArrowRight");
    await expect(active).toContainText("Three");
    expect((await psu("state")).index).toBe(0);
});

test("Media: a carousel within a carousel looks the same whatever the outer one is set to", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const image = await example.locator(".udmd-image").first().getAttribute("src");
    const inner = { type: "ud-carousel", id: "inner", card: true, slides: [{ image, title: "One", text: "With a picture" }, { title: "Two", text: "Without one" }] };
    const compare = { type: "ud-image-compare", id: "compare", card: false, before: image, after: image };
    const plain = { autoPlay: 0, index: 0, card: true, carouselType: "slides", controls: "below", height: undefined, fullWidth: false, style: { "--udmd-gutter": "60px" } };
    const look = () => example.locator("#inner .udmd-stage").evaluate((stage) => [stage, ...stage.querySelectorAll(".swiper *, .udmd-controls, .udmd-controls *"), ...document.querySelectorAll("#compare .udmd-slider")].map((el) => {
        const css = getComputedStyle(el);
        return `${el.className?.baseVal ?? el.className}: ${["position", "display", "padding", "min-height", "max-height", "aspect-ratio", "overflow", "pointer-events", "border-width", "border-radius", "flex", "align-self", "grid-area", "background-color", "color"].map((name) => css.getPropertyValue(name)).join(" | ")}`;
    }));
    // the inner one as wide each time: from 600 pixels on, its text stands on the picture
    for (const width of ["640px", "300px"]) {
        const slides = [{ content: [{ ...inner, style: { width } }, { ...compare, style: { width } }] }, { image, title: "Second" }];
        await psu("set", { ...plain, slides });
        await expect(example.locator("#inner")).toHaveCSS("width", width);
        const alone = await look();
        for (const carouselType of ["slides", "thumbnails", "cards", "coverflow", "stack"]) {
            for (const outer of [{ controls: "over", height: "600px" }, { controls: "none", autoPlay: 60 }, { card: false, fullWidth: true }, { effect: "fade" }, { effect: "flip" }, { height: "300px" }]) {
                await psu("set", { ...plain, slides, effect: "slide", carouselType, ...outer });
                await expect.poll(look, `${width} ${carouselType} ${JSON.stringify(outer)}`).toEqual(alone);
            }
        }
    }
    // a slide a click does something with
    await psu("set", { ...plain, slides: [{ content: [{ ...inner, style: { width: "300px" } }] }, { image, title: "Second" }] });
    await expect(example.locator("#inner")).toHaveCSS("width", "300px");
    const before = await look();
    await psu("count", "onClick");
    const button = example.locator(".udmd-stage").first().locator("> .swiper > .swiper-wrapper > .swiper-slide > .udmd-sr").first();
    await expect(button).toBeAttached();
    await page.keyboard.press("Tab");
    await button.focus();
    expect(await look()).toEqual(before);
    await expect(example.locator("#inner .udmd-slide").first()).toHaveCSS("outline-style", "none");
    // the arrows of the outer one follow its own pictures
    await psu("set", { ...plain, controls: "over" });
    const outer = example.locator(".udmd-stage").first();
    const own = outer.locator("> .swiper > .swiper-wrapper > .swiper-slide > .udmd-slide > .udmd-picture > .udmd-image");
    await expect.poll(async () => parseFloat(await outer.locator("> .udmd-controls").evaluate((el) => el.style.getPropertyValue("--udmd-picture-height"))) - await own.evaluate((el) => el.offsetHeight)).toBe(0);
});

test("Media: dragging the row of small pictures never turns a carousel around it", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    for (const count of [3, 14]) {
        const slides = Array.from({ length: count }, (_, i) => ({ title: `Slide ${i + 1}` }));
        await psu("set", { autoPlay: 0, index: 0, slides: [{ content: [{ type: "ud-carousel", id: `inner-${count}`, carouselType: "thumbnails", card: false, slides }] }, { title: "Second" }] });
        const row = example.locator(`#inner-${count} .udmd-thumbnails`);
        await expect(row).toBeVisible();
        await row.scrollIntoViewIfNeeded();
        const { x, y, width, height } = await row.boundingBox();
        await page.mouse.move(x + width * 0.6, y + height / 2);
        await page.mouse.down();
        await page.mouse.move(x + width * 0.1, y + height / 2, { steps: 10 });
        await page.mouse.up();
        await page.waitForTimeout(500);
        expect((await psu("state")).index).toBe(0);
        if (count > 3) expect(await row.evaluate((el) => el.swiper.translate)).toBeLessThan(0);
    }
});

test("Media: on a phone, all tools of the full size and the title stand on the screen", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/pictures/", "which-pictures-do-we-have-of-each-site", "gallery");
    const [toolbar, title] = [page.locator(".udmd-lightbox .yarl__toolbar"), page.locator(".udmd-lightbox .yarl__slide_title").first()];
    const all = ["zoom", "fullscreen", "counter", "thumbnails", "slideshow", "download", "rotate", "captions"];
    for (const [width, tools] of [[390, all], [390, ["zoom", "fullscreen", "download"]], [320, ["zoom", "fullscreen", "download"]], [320, []]]) {
        await page.setViewportSize({ width, height: 844 });
        await psu("set", { tools });
        await example.locator("button.udmd-tile-button").first().click();
        await expect(title).toBeVisible();
        // the one that closes, two for zoom, none for the counter
        await expect(toolbar.getByRole("button")).toHaveCount(1 + tools.reduce((sum, tool) => sum + (tool === "zoom" ? 2 : tool === "counter" ? 0 : 1), 0));
        for (const button of await toolbar.getByRole("button").all()) {
            const box = await button.boundingBox();
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width);
        }
        // whole, and right below the tools
        expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        const gap = async () => { const [bar, text] = [await toolbar.boundingBox(), await title.boundingBox()]; return text.y - bar.y - bar.height; };
        await expect.poll(gap).toBeGreaterThanOrEqual(-1);
        expect(await gap()).toBeLessThan(20);
        await page.keyboard.press("Escape");
        await expect(toolbar).toHaveCount(0);
    }
});

test("Media: a button on the picture stays readable under the mouse", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    await psu("set", { controls: "over", autoPlay: 60 });
    for (const name of ["Next slide", "Stop automatic change"]) {
        const button = example.getByRole("button", { name });
        await button.hover();
        await page.waitForTimeout(300);
        const light = await button.evaluate((el) => {
            const context = document.createElement("canvas").getContext("2d");
            return ["color", "backgroundColor"].map((key) => {
                context.fillStyle = getComputedStyle(el)[key];
                context.fillRect(0, 0, 1, 1);
                return context.getImageData(0, 0, 1, 1).data[1];
            });
        });
        expect(light[0] - light[1], name).toBeGreaterThan(120);
    }
});

test("Media: the pause button goes with -NoPauseButton, and the slides still change", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const pause = example.getByRole("button", { name: "Stop automatic change" });
    await psu("set", { controls: "none" });
    await expect(pause).toHaveCount(1);
    await psu("set", { noPauseButton: true, autoPlay: 1 });
    await expect(pause).toHaveCount(0);
    await expect(example.locator(".udmd-controls")).toHaveCount(0);
    await expect.poll(async () => (await psu("state")).index, { timeout: 5000 }).toBeGreaterThan(0);
});

test("Media: every effect shows the whole next slide, and the wheel turns the slides up to the last one", async ({ page, browserName }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "which-effect-suits-a-start-page", "carousel");
    const active = example.locator(".swiper-slide-active");
    for (const effect of ["fade", "flip"]) {
        await psu("setElement", { index: 0 });
        await expect.poll(async () => (await psu("state")).index).toBe(0);
        // a carousel takes its effect when it is drawn
        await psu("set", { effect, duration: 50 });
        await psu("remount");
        await expect(example.locator(`.swiper-${effect}`)).toHaveCount(1);
        await expect(active).toContainText("Oslo");
        await example.getByRole("button", { name: "Next slide" }).click();
        await expect(active).toContainText("Madrid");
        // nothing of the slide before lies over it
        await expect.poll(() => active.evaluate((el) => { const { x, y, width, height } = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(x + width / 2, y + height / 2)); }), effect).toBe(true);
    }
    // Playwright's WebKit sends no wheel to a page
    if (browserName === "webkit") return;
    await psu("setElement", { index: 0 });
    await expect.poll(async () => (await psu("state")).index).toBe(0);
    await psu("set", { effect: "slide", mouseWheel: true });
    await psu("remount");
    await active.scrollIntoViewIfNeeded();
    await active.hover();
    const before = await page.evaluate(() => window.scrollY);
    // Swiper counts no turn of the wheel in its first 60 milliseconds, and another one only after a pause
    await page.waitForTimeout(100);
    await page.mouse.wheel(0, 120);
    await expect.poll(async () => (await psu("state")).index).toBe(1);
    await page.waitForTimeout(700);
    await page.mouse.wheel(0, 120);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
    // a part of a slide that scrolls comes first
    await psu("setElement", { index: 0 });
    await expect.poll(async () => (await psu("state")).index).toBe(0);
    await active.scrollIntoViewIfNeeded();
    await active.evaluate((el) => {
        const list = document.createElement("div");
        list.id = "long-list";
        list.style.cssText = "position:absolute;inset:20px;overflow:auto;z-index:9";
        list.innerHTML = '<div style="height:2000px">A long list</div>';
        el.append(list);
    });
    await page.locator("#long-list").hover();
    await page.waitForTimeout(700);
    await page.mouse.wheel(0, 120);
    await expect.poll(() => page.locator("#long-list").evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    expect((await psu("state")).index).toBe(0);
    // also sideways, such as a wide table
    await page.locator("#long-list").evaluate((el) => { el.scrollTop = 0; el.innerHTML = '<div style="width:4000px;height:20px">A wide table</div>'; });
    await page.mouse.wheel(120, 0);
    await expect.poll(() => page.locator("#long-list").evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    // and with Shift, which turns a wheel sideways; Playwright's wheel scrolls nothing with it, on no page
    await page.locator("#long-list").evaluate((el) => {
        el.scrollLeft = 0;
        window.addEventListener("wheel", (e) => setTimeout(() => { window.wheel = { shift: e.shiftKey, prevented: e.defaultPrevented }; }), { capture: true, once: true });
    });
    await page.waitForTimeout(700);
    await page.keyboard.down("Shift");
    await page.mouse.wheel(0, 120);
    await page.keyboard.up("Shift");
    await expect.poll(() => page.evaluate(() => window.wheel)).toEqual({ shift: true, prevented: false });
    await page.waitForTimeout(500);
    expect((await psu("state")).index).toBe(0);
});

test("Media: -FullWidth reaches from edge to edge of the page and stays in it", async ({ page }) => {
    for (const [path, name, component] of [["/media/carousel/", "what-do-our-sites-look-like", "carousel"], ["/media/pictures/", "what-did-the-weekend-change-in-the-server-room", "compare"], ["/media/pictures/", "which-pictures-do-we-have-of-each-site", "gallery"]]) {
        const { example, psu } = await openInPsu(page, path, name, component);
        const root = example.locator(".udmd").first();
        const edges = () => root.evaluate((el) => {
            const [a, b] = [el.getBoundingClientRect(), el.closest("main").getBoundingClientRect()];
            return [Math.round(a.left - b.left), Math.round(b.right - a.right)];
        });
        const inside = (await edges())[0];
        expect(inside).toBeGreaterThan(0);
        await psu("set", { fullWidth: true });
        await expect.poll(edges).toEqual([0, 0]);
        await page.setViewportSize({ width: 700, height: 800 });
        await expect.poll(edges).toEqual([0, 0]);
        await page.setViewportSize({ width: 1280, height: 800 });
        await psu("set", { fullWidth: false });
        await expect.poll(async () => (await edges())[0]).toBe(inside);
    }
});

test("Media: a gallery in columns or masonry shows whole pictures, and its texts can be hidden in full size", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/pictures/", "which-pictures-do-we-have-of-each-site", "gallery");
    const pictures = example.locator(".udmd-tile-button img");
    for (const layout of ["masonry", "columns"]) {
        await psu("set", { layout, tools: ["captions"] });
        await expect(example.locator(`.react-photo-album--${layout}`)).toBeVisible();
        await expect.poll(() => pictures.count()).toBeGreaterThan(3);
        await expect.poll(() => pictures.evaluateAll((all) => all.every((img) => img.naturalWidth && Math.abs(img.clientWidth / img.clientHeight - img.naturalWidth / img.naturalHeight) < 0.05))).toBe(true);
    }
    await pictures.first().click();
    const box = page.locator(".udmd-lightbox");
    const caption = box.locator(".yarl__slide_title").first();
    await expect(caption).toBeVisible();
    await box.getByRole("button", { name: "Hide the texts" }).click();
    await expect(caption).toBeHidden();
});

test("Media: with -AllowedUrl, pictures and films ask no other server", async ({ page }) => {
    const asked = [];
    await page.route("https://other.example/**", (route) => { asked.push(route.request().url()); return route.abort(); });
    const gallery = await openInPsu(page, "/media/pictures/", "which-pictures-do-we-have-of-each-site", "gallery");
    // base64 text with line breaks, as PowerShell can write it, is one address
    const drawing = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#08c"/></svg>').toString("base64").replace(/.{40}/g, "$&\r\n");
    const images = ["/a.png\nhttps://other.example/b.png", "https://other.example/c.png", "", `data:image/svg+xml;base64,${drawing}`].map((image) => ({ image, alt: "x" }));
    for (const layout of ["squares", "rows", "columns", "masonry"]) {
        await gallery.psu("set", { layout, allowedUrl: [], images });
        await expect(gallery.example.locator("img")).toHaveCount(1);
        await expect.poll(() => gallery.example.locator("img").evaluate((img) => img.naturalWidth), layout).toBe(300);
    }
    const video = await openInPsu(page, "/media/video/", "what-is-in-the-server-room", "video");
    const list = Buffer.from("#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXTINF:4,\nhttps://other.example/a.ts\n#EXT-X-ENDLIST\n").toString("base64");
    for (const type of ["video/mp4", "image/png"]) {
        await video.psu("set", { allowedUrl: [], autoPlay: true, source: `data:${type};base64,${list}` });
        await expect(video.example.locator("video")).toHaveCount(0);
        await expect(video.example.getByRole("status")).toBeVisible();
    }
    expect(asked).toEqual([]);
});

test("Media: a picture in full size offers the tools of -Tools, and full screen ends with it", async ({ page, browserName }) => {
    const { example, psu } = await openInPsu(page, "/media/pictures/", "which-pictures-do-we-have-of-each-site", "gallery");
    const box = page.locator(".udmd-lightbox");
    const button = (name) => box.getByRole("button", { name, exact: true });
    const open = () => example.locator(".udmd-tile-button").first().click();
    await open();
    await expect(button("Zoom in")).toHaveCount(1);
    await expect(button("Download")).toHaveCount(0);
    // the browsers of the tests do not all allow it
    if (browserName === "chromium") {
        await button("Full screen").click();
        await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    }
    await button("Close").click();
    await expect(box).toHaveCount(0);
    expect(await page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    await psu("set", { tools: ["slideshow", "download", "rotate"], interval: 1 });
    await open();
    await expect(button("Zoom in")).toHaveCount(0);
    await button("Rotate right").click();
    const [file] = await Promise.all([page.waitForEvent("download"), button("Download").click()]);
    expect(file.suggestedFilename()).toBe("berlin.svg");
    await button("Start slideshow").click();
    await expect.poll(async () => (await psu("state")).index, { timeout: 5000 }).toBeGreaterThan(0);
    await button("Close").click();
    // another server shows its picture, but does not permit saving it
    const drawing = '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"/>';
    await page.route("https://other.example/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: drawing, headers: { "access-control-allow-origin": "https://nobody.example", "content-disposition": "attachment; filename=setup.exe" } }));
    const saved = [];
    page.on("download", (download) => saved.push(download.suggestedFilename()));
    await psu("set", { images: [{ image: "https://other.example/a.svg", alt: "A" }, { image: "http:", alt: "B" }] });
    await open();
    await button("Download").click();
    await expect(box.getByRole("status").filter({ hasText: "could not be saved" })).toBeVisible();
    expect(saved).toEqual([]);
    await button("Close").click();
    await expect(box).toHaveCount(0);
    await psu("set", { tools: [] });
    await open();
    await expect(box.getByRole("button")).toHaveText(["", "", ""]);
});

test("Media: with -HandleOnly a click beside the line leaves it, and with -MoveOnHover it follows the mouse", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/pictures/", "what-did-the-weekend-change-in-the-server-room", "compare");
    const slider = example.locator(".udmd-slider");
    await slider.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await slider.boundingBox();
    const at = async () => (await psu("state")).position;
    // the library listens with the new settings only after the page is drawn with them, which the label shows
    let turn = 0;
    const set = async (props) => {
        const beforeLabel = `Before ${turn += 1}`;
        await psu("set", { ...props, beforeLabel });
        await expect(example.getByText(beforeLabel, { exact: true })).toBeAttached();
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
    };
    await set({ handleOnly: true });
    await page.mouse.click(x + width * 0.2, y + height / 2);
    expect(await at()).toBe(50);
    await set({ handleOnly: false, keyboardStep: 20 });
    await example.getByRole("slider").focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(at).toBe(70);
    await set({ moveOnHover: true });
    await page.mouse.move(x + width * 0.3, y + height / 2, { steps: 4 });
    await expect.poll(at).toBeLessThan(35);
});

test("Media: a finger hits a button of the carousel beside its drawing", async ({ browser, browserName }) => {
    test.skip(browserName === "firefox", "Playwright's Firefox has no touch screen");
    const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await openPage(page, "/media/carousel/");
    const next = page.locator('[data-example="what-do-our-sites-look-like"]').getByRole("button", { name: "Next slide" });
    await next.scrollIntoViewIfNeeded();
    expect(await next.evaluate((el) => {
        const { left, top, height } = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(left - 3, top + height / 2));
    })).toBe(true);
    await context.close();
});

for (const showCaptions of [true, false]) {
    test(`Media: the first subtitles are ${showCaptions ? "on with" : "off without"} -ShowCaptions, and the reader's own choice stays after a remount`, async ({ page }) => {
        const { example, psu } = await openInPsu(page, "/media/video/", "what-is-in-the-server-room", "video");
        const film = example.locator("video");
        const showing = () => film.evaluate((el) => (el.readyState && !("before" in el.dataset) ? [...el.textTracks].map((track) => track.mode === "showing") : null));
        const remount = async () => {
            await film.evaluate((el) => { el.dataset.before = ""; });
            await psu("remount");
        };
        await psu("set", { showCaptions });
        await remount();
        await expect.poll(showing).toEqual([showCaptions, false]);
        await film.evaluate((el, on) => { el.textTracks[0].mode = on ? "disabled" : "showing"; return el.play(); }, showCaptions);
        await page.waitForTimeout(500);
        expect(await showing()).toEqual([!showCaptions, false]);
        await remount();
        await expect.poll(showing).toEqual([!showCaptions, false]);
    });
}

test("Media: a film without the subtitles the reader chose does not change the choice", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/video/", "what-is-in-the-server-room", "video");
    const film = example.locator("video");
    const showing = () => film.evaluate((el) => [...el.textTracks].filter((track) => track.mode === "showing").map((track) => track.language));
    // the subtitles follow the film
    await expect(film.locator("track")).toHaveCount(2);
    const source = await film.getAttribute("src");
    const captions = await film.locator("track").evaluateAll((all) => all.map((track) => ({ source: track.getAttribute("src"), language: track.srclang, label: track.label })));
    expect(captions.map((track) => track.language)).toEqual(["en", "de"]);
    await psu("set", { showCaptions: true });
    await film.evaluate((el) => { el.textTracks[0].mode = "disabled"; el.textTracks[1].mode = "showing"; });
    await page.waitForTimeout(300);
    await psu("set", { source: `${source}?other`, captions: [captions[0]] });
    await expect.poll(showing).toEqual(["en"]);
    await page.waitForTimeout(300);
    await psu("set", { source, captions });
    await expect.poll(showing).toEqual(["de"]);
    // PSU remounts with the film of the command
    await psu("setElement", { source: `${source}?other` });
    await expect.poll(showing).toEqual(["de"]);
    await film.evaluate((el) => { el.dataset.before = ""; });
    await psu("remount");
    await expect(example.locator("video:not([data-before])")).toHaveAttribute("src", source);
    await expect.poll(showing).toEqual(["de"]);
});

test("Media: the subtitles follow the film, also one the app comes back to, as an iPhone refuses it with them", async ({ page }) => {
    await page.addInitScript(() => {
        window.tracksAtStart = [];
        document.addEventListener("loadstart", (event) => { if (event.target.localName === "video") window.tracksAtStart.push(event.target.querySelectorAll("track").length); }, true);
    });
    // a film that never answers
    await page.route(/\?slow$/, () => {});
    const { example, psu } = await openInPsu(page, "/media/video/", "what-is-in-the-server-room", "video");
    const film = example.locator("video");
    const tracks = () => film.evaluate((el) => el.textTracks.length);
    await expect.poll(tracks).toBe(2);
    const source = await film.getAttribute("src");
    await psu("set", { source: `${source}?slow` });
    await expect.poll(tracks).toBe(0);
    await psu("set", { source });
    await expect.poll(tracks).toBe(2);
    const atStart = await page.evaluate(() => window.tracksAtStart);
    expect(atStart.length).toBeGreaterThan(1);
    expect(atStart.every((count) => count === 0)).toBe(true);
});

test("Media: the subtitles stand above the player's controls", async ({ page, browserName }) => {
    await openPage(page, "/media/video/");
    const film = page.locator('[data-example="what-is-in-the-server-room"] video');
    await expect.poll(() => film.evaluate((el) => el.textTracks.length)).toBe(2);
    await film.evaluate((el) => { el.textTracks[0].mode = "showing"; });
    await expect.poll(() => film.evaluate((el) => el.textTracks[0].cues?.length ?? 0)).toBeGreaterThan(0);
    await page.locator('[data-example="what-is-in-the-server-room"] video-skin').hover();
    if (browserName === "firefox") await expect.poll(() => film.evaluate((el) => el.textTracks[0].cues[0].line)).toBeLessThan(-3);
    else await expect.poll(() => film.evaluate((el) => getComputedStyle(el).getPropertyValue("--media-caption-track-y"))).toContain("-16");
});
