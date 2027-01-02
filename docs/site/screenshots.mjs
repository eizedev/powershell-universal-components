// Screenshots for the documentation, in the light and the dark theme. The files land in docs/assets/
// (the ECharts showcase app's in assets/) and are committed; look at them before committing.
//
// The Pivot and Perspective examples of the README and the start page: each one is the component alone, cut out of
// the built site, drawn by the module's own component. Build and serve the site first (docs/development/), then:
//
//   node docs/site/screenshots.mjs [http://127.0.0.1:8765]
//
// The Pivot showcase app's pages for docs/pivot/demo.md (pivot-showcase-*): set PSU_PIVOT_DEMO_URL to
// the app on a PSU instance (New-UDPivotShowcase), as for tests/browser/psu-pivot-demo.spec.mjs. Only
// those are taken then:
//
//   PSU_PIVOT_DEMO_URL=https://psu.example.com/pivot-showcase node docs/site/screenshots.mjs
//
// The ECharts showcase app's pages for docs/demo.md (screenshot-ticket-report-*, screenshot-data-platform-*,
// screenshot-service-review-*, screenshot-operations-*, screenshot-finance-*): set PSU_ECHARTS_DEMO_URL to the app on a PSU instance (New-UDEChartShowcase),
// as PSU_URL for tests/browser/psu.spec.mjs. Only those are taken then; with both variables set, both sets:
//
//   PSU_ECHARTS_DEMO_URL=https://psu.example.com/echarts node docs/site/screenshots.mjs
//
// The charts of the start page (screenshot-highlights-*, screenshot-job-details-*): set
// PSU_ECHARTS_HIGHLIGHTS_URL to an app with the ECharts module's examples/highlights.ps1. Only those are taken then:
//
//   PSU_ECHARTS_HIGHLIGHTS_URL=https://psu.example.com/highlights node docs/site/screenshots.mjs
//
// The event calendar of the README (eventcalendar-month-*, eventcalendar-operations-*): set PSU_EVENTCALENDAR_DEMO_URL to the
// showcase app of PowerShellUniversal.Component.EventCalendar.Demo on a PSU instance. Only those are taken then:
//
//   PSU_EVENTCALENDAR_DEMO_URL=https://psu.example.com/calendar node docs/site/screenshots.mjs
//
// The Survey showcase app's pages for docs/survey/demo.md (survey-showcase-*) and its forms alone for
// the start page (survey-form-*): set PSU_SURVEY_DEMO_URL to the
// app on a PSU instance (New-UDSurveyShowcase). Only those are taken then:
//
//   PSU_SURVEY_DEMO_URL=https://psu.example.com/survey node docs/site/screenshots.mjs
//
// The Media showcase app's pages for docs/media/demo.md and carousel.md (media-showcase-*; the start page also
// stands in the README and on the site's start page), and its
// coverflow carousel alone for the README and the start page (media-carousel-*), and what a reader sees after a click
// (media-full-size-*, media-video-*, media-compare-*): set PSU_MEDIA_DEMO_URL to the
// app on a PSU instance (New-UDMediaShowcase). Only those are taken then:
//
//   PSU_MEDIA_DEMO_URL=https://psu.example.com/media node docs/site/screenshots.mjs
//
// The Gantt chart alone for the README, the start page and its own pages (gantt-*), and a page of its showcase app
// (gantt-showcase-*): set PSU_GANTT_DEMO_URL to the app on a PSU instance (New-UDGanttShowcase). Only those are taken then:
//
//   PSU_GANTT_DEMO_URL=https://psu.example.com/gantt node docs/site/screenshots.mjs
//
// The Tour showcase app's pages for docs/tour/, the README and the start page (tour-showcase-*): set
// PSU_TOUR_DEMO_URL to the app on a PSU instance (New-UDTourShowcase). Only those are taken then:
//
//   PSU_TOUR_DEMO_URL=https://psu.example.com/tour node docs/site/screenshots.mjs
//
// The Barcode showcase app's pages for docs/barcode/, the README and the start page (barcode-showcase-*), and one code
// with its open menu (barcode-save-*): set PSU_BARCODE_DEMO_URL to the app on a PSU instance (New-UDBarcodeShowcase).
// Only those are taken then:
//
//   PSU_BARCODE_DEMO_URL=https://psu.example.com/barcode node docs/site/screenshots.mjs
//
// The command palette showcase app for docs/commandpalette/, the README and the start page
// (commandpalette-showcase-*): set PSU_COMMANDPALETTE_DEMO_URL to the app on a PSU instance (New-UDCommandPaletteShowcase).
//
//   PSU_COMMANDPALETTE_DEMO_URL=https://psu.example.com/palette node docs/site/screenshots.mjs
import { chromium, expect } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { CSV, fileOf, pickFile } from "../../tests/browser/pivot-import.mjs";
import { waitForCharts } from "../../tests/browser/echarts-page.mjs";
import { externalPerson, labChosen, openCode, severeIncident, twoServers } from "../../tests/browser/survey-showcase.mjs";

const out = fileURLToPath(new URL("../assets/", import.meta.url));
// the root's assets/: the showcase app's screenshots, which Build-Site.ps1 copies into the site
const rootAssets = fileURLToPath(new URL("../../assets/", import.meta.url));
const demo = (process.env.PSU_PIVOT_DEMO_URL || "").replace(/\/$/, "");
const echartsDemo = (process.env.PSU_ECHARTS_DEMO_URL || "").replace(/\/$/, "");
const echartsHighlights = (process.env.PSU_ECHARTS_HIGHLIGHTS_URL || "").replace(/\/$/, "");
const surveyDemo = (process.env.PSU_SURVEY_DEMO_URL || "").replace(/\/$/, "");
const mediaDemo = (process.env.PSU_MEDIA_DEMO_URL || "").replace(/\/$/, "");
const ganttDemo = (process.env.PSU_GANTT_DEMO_URL || "").replace(/\/$/, "");
const tourDemo = (process.env.PSU_TOUR_DEMO_URL || "").replace(/\/$/, "");
const barcodeDemo = (process.env.PSU_BARCODE_DEMO_URL || "").replace(/\/$/, "");
const paletteDemo = (process.env.PSU_COMMANDPALETTE_DEMO_URL || "").replace(/\/$/, "");
const calendarDemo = (process.env.PSU_EVENTCALENDAR_DEMO_URL || "").replace(/\/$/, "");

// ---- the site's live examples ----------------------------------------------------------------------
const base = process.argv[2] || "http://127.0.0.1:8765";
// what shows that an example has drawn: the pivot report's table, Perspective's viewer
const DRAWN = { pivot: ".pk-result td", perspective: "perspective-viewer" };
// what a reader opens first: the zones with their fields, and the table beside the chart
async function tableAndChart(report) {
    await report.getByTestId("layout-summary").click();
    await report.getByRole("tab", { name: "Both" }).click();
    // room for all twelve months under the open zones, and for all six cities beside the chart
    await report.locator(".pk-root").evaluate((el) => { el.style.height = "880px"; });
    const divider = report.getByRole("separator", { name: "Width of the table and the chart" });
    await divider.focus();
    await expect(async () => {
        await divider.press("ArrowRight");
        expect(Number(await divider.getAttribute("aria-valuenow"))).toBeGreaterThanOrEqual(56);
    }).toPass();
    await divider.evaluate((el) => el.blur());
    await report.page().mouse.move(0, 0);
}

// the rows a click on a value opens
async function rowsBehind(report) {
    await tableAndChart(report);
    await report.locator(".pk-result td").nth(8).click();
    await expect(report.page().getByText("Rows behind this value")).toBeVisible();
}

// page, example id, file name (without -light/-dark), kind of component, what a reader opens first
const SHOTS = [
    ["/perspective/view/", "how-warm-is-a-sunny-day", "perspective-weather", "perspective"],
    ["/perspective/view/", "which-month-is-sunny-in-which-city", "perspective-editor", "perspective"],
    ["/pivot/", "weather-of-six-cities", "pivot-weather", "pivot", tableAndChart],
    ["/pivot/", "weather-of-six-cities", "pivot-rows", "pivot", rowsBehind],
];
// for the shots only: the content takes the window's width without the navigation and the table of
// contents, so every example is as wide and the pivot report is wide enough (1,024 pixels) for its tab Both;
// without the label and the accent frame that mark it as live on the page: the plain frame of .psu-example
// in docs/assets/examples.css (keep the two values the same)
const SHOT_LAYOUT = `.md-sidebar, .psu-example-label { display: none !important; }
.psu-example-label + .psu-example { border: 1px solid var(--md-default-fg-color--lightest) !important; border-radius: 0.2rem !important; }
.md-grid, .md-main__inner, .md-content { max-width: none !important; }
.md-content { margin: 0 !important; }`;

// Each shot is the component alone, cut out of the page: no header, heading, text or code of the site.
async function siteShots(browser) {
    for (const scheme of ["light", "dark"]) {
        const page = await browser.newPage({ colorScheme: scheme, deviceScaleFactor: 2 });
        for (const [path, id, name, kind, open] of SHOTS) {
            await page.setViewportSize({ width: kind === "pivot" ? 1440 : 1200, height: 1000 });
            await page.goto(base + path);
            const example = page.locator(`[data-example="${id}"]`);
            await example.locator(DRAWN[kind]).first().waitFor();
            await page.addStyleTag({ content: SHOT_LAYOUT });
            if (open) await open(example);
            // let fonts, the new width and the charts' entry animation settle
            await page.waitForTimeout(2500);
            await example.screenshot({ path: `${out}${name}-${scheme}.png`, animations: "disabled" });
            console.log(`${name}-${scheme}.png`);
        }
        await page.close();
    }
}

// ---- the Pivot showcase app on PSU -----------------------------------------------------------------
// costs per team and month: the file a reader loads on the page "Your data" (90 rows)
const TEAMS = ["Client", "Network", "Security", "Server", "Service Desk"];
function costsCsv() {
    const lines = ["Team,Monat,Kosten"];
    let seed = 7;
    const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let month = 1; month <= 6; month++) {
        for (const team of TEAMS) {
            for (let i = 0; i < 3; i++) lines.push(`${team},2026-0${month},${(400 + next() * 1200).toFixed(2)}`);
        }
    }
    return lines.join("\n") + "\n";
}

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

// PSU's own light/dark switch in the app bar, as a reader uses it
async function setTheme(page, mode) {
    await expect(async () => {
        if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== mode) {
            await page.locator("header .MuiSwitch-input").click();
        }
        await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme), { timeout: 2000 }).toBe(mode);
    }).toPass({ timeout: 15000 });
}

async function demoShots(browser) {
    // the size of the app window the docs show; the report fills its height
    const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });
    try {
        for (const mode of ["light", "dark"]) {
            await page.goto(`${demo}/weather`);
            const weather = page.locator(".ud-pivot-report .pk-root");
            await expect(weather.locator(".pk-result td").first()).toBeVisible({ timeout: 30000 });
            await setTheme(page, mode);
            await expect(weather).toHaveAttribute("data-pk-theme", mode);
            await page.waitForTimeout(800);
            await page.screenshot({ path: `${out}pivot-showcase-weather-${mode}.png`, animations: "disabled" });
            console.log(`pivot-showcase-weather-${mode}.png`);

            // the page "Report as a file": its buttons above the report of rain days per city and season
            await page.goto(`${demo}/report-file`);
            const file = page.locator(".ud-pivot-report .pk-root");
            await expect(file.locator(".pk-result td").first()).toBeVisible({ timeout: 30000 });
            await setTheme(page, mode);
            await expect(file).toHaveAttribute("data-pk-theme", mode);
            await page.waitForTimeout(800);
            await page.screenshot({ path: `${out}pivot-showcase-report-file-${mode}.png`, animations: "disabled" });
            console.log(`pivot-showcase-report-file-${mode}.png`);

            await page.goto(`${demo}/upload`);
            const report = page.locator(".ud-pivot-report .pk-root");
            await expect(report).toContainText("Load data to start", { timeout: 30000 });
            await pickFile(report, fileOf("kosten-2026.csv", CSV, costsCsv()));
            await page.getByRole("dialog", { name: "Load kosten-2026.csv" }).getByTestId("import-apply").click();
            await expect(report.getByTestId("source-line")).toContainText("kosten-2026.csv");
            // the reader's report: costs per team and month
            for (const [field, zone] of [["Team", "Rows"], ["Monat", "Columns"], ["Kosten", "Values"]]) {
                await dragField(report, field, zone);
                await expect(report.getByRole("region", { name: zone })).toContainText(field);
            }
            await expect(report.locator(".pk-result td").first()).toBeVisible();
            await setTheme(page, mode);
            await expect(report).toHaveAttribute("data-pk-theme", mode);
            // the "loaded" note goes by itself once the pointer is off it, so the table shows whole
            await page.mouse.move(0, 0);
            await expect(report.locator(".pk-toast")).toHaveCount(0, { timeout: 30000 });
            await page.waitForTimeout(800);
            // the line under the table ("only in this browser") sits just below the window's edge, as the
            // report fills the window: scrolled into view, PSU's app bar stays on top
            await report.getByTestId("source-line").scrollIntoViewIfNeeded();
            await page.waitForTimeout(300);
            await page.screenshot({ path: `${out}pivot-showcase-upload-${mode}.png`, animations: "disabled" });
            console.log(`pivot-showcase-upload-${mode}.png`);
        }
    } finally {
        await page.close();
    }
}

// ---- the ECharts showcase app on PSU ---------------------------------------------------------------
// page, file name (without -light/-dark) and the card whose bottom ends the shot, with 8 pixels of the
// page below it (half the gap between two rows of cards), so no chart is cut
const ECHARTS_SHOTS = [
    ["tickets", "screenshot-ticket-report", "Lead time by team"],
    ["dataplatform", "screenshot-data-platform", "In how many sources"],
    ["msp", "screenshot-service-review", "Service review"],
    ["operations", "screenshot-operations", "Customers: revenue vs tickets"],
    ["finance", "screenshot-finance", "Same data as sunburst"],
];
const ECHARTS_WIDTH = 1440;

async function echartsDemoShots(browser) {
    const page = await browser.newPage({ viewport: { width: ECHARTS_WIDTH, height: 900 } });
    try {
        for (const mode of ["light", "dark"]) {
            for (const [path, name, lastCard] of ECHARTS_SHOTS) {
                await page.goto(`${echartsDemo}/${path}`);
                await waitForCharts(page);
                await setTheme(page, mode);
                // the pointer off the switch and the charts: no hover state, no tooltip
                await page.mouse.move(4, 80);
                await expect(page.locator("[role=alert], .MuiSnackbar-root")).toHaveCount(0);
                const card = page.locator(".MuiCard-root", { hasText: lastCard }).first();
                // the card's bottom on the page, not in the window
                const bottom = await card.evaluate((el) => el.getBoundingClientRect().bottom + window.scrollY);
                const clip = { x: 0, y: 0, width: ECHARTS_WIDTH, height: Math.round(bottom + 8) };
                // the charts redraw in the new theme with their entry animation, which
                // animations: "disabled" does not stop on a canvas: wait until two shots in a row match
                let previous;
                await expect.poll(async () => {
                    const shot = await page.screenshot({ fullPage: true, clip });
                    const still = previous !== undefined && shot.equals(previous);
                    previous = shot;
                    return still;
                }, { timeout: 30000, intervals: [700] }).toBe(true);
                await page.screenshot({ path: `${rootAssets}${name}-${mode}.png`, fullPage: true, clip });
                console.log(`${name}-${mode}.png`);
            }
        }
    } finally {
        await page.close();
    }
}

// the ECharts module's examples/highlights.ps1: the whole app, and the window a click on the failed job opens
async function echartsHighlightShots(browser) {
    const page = await browser.newPage({ viewport: { width: ECHARTS_WIDTH, height: 1060 } });
    try {
        for (const mode of ["light", "dark"]) {
            await page.goto(echartsHighlights);
            await expect(page.locator("canvas")).toHaveCount(3, { timeout: 30000 });
            await setTheme(page, mode);
            await page.waitForTimeout(2500);
            await page.screenshot({ path: `${rootAssets}screenshot-highlights-${mode}.png` });
            const job = await page.evaluate(() => {
                const el = [...document.querySelectorAll("div")].find((e) => e.echarts);
                const failed = el.echarts.getOption().series.find((s) => s.name === "Failed").data[0];
                const [lane, start, end] = failed.value ?? failed;
                const [x, y] = el.echarts.convertToPixel({ xAxisIndex: 0, yAxisIndex: 0 }, [(+new Date(start) + +new Date(end)) / 2, lane]);
                const box = el.getBoundingClientRect();
                return { x: box.x + x, y: box.y + y };
            });
            await page.mouse.click(job.x, job.y);
            await expect(page.locator(".MuiDialog-root canvas")).toHaveCount(1, { timeout: 15000 });
            await page.waitForTimeout(2500);
            await page.screenshot({ path: `${rootAssets}screenshot-job-details-${mode}.png` });
            console.log(`screenshot-highlights-${mode}.png, screenshot-job-details-${mode}.png`);
        }
    } finally {
        await page.close();
    }
}

// ---- the event calendar showcase app on PSU ----------------------------------------------------------
// The Operations page in the week of the next patch window. The timeline (eventcalendar-operations-*):
// "what runs on the patch evening?", from 18:00 of the Ring 0 window's day, with the file server backup
// after it selected and the panel moved a little wider by its divider; that run lies ahead, so its panel
// shows the VMs without a run history. The month (eventcalendar-month-*): "what does my month look like,
// and what is behind one entry?", with the first "Backup File servers" job, which has run, selected so
// the panel shows the run-history chart.
// Each shot is the whole app window at 1440 x 900 and starts from a fresh load. The theme switch mounts
// the calendar again, so the job is selected and the divider moved after it.
// scrolls the timeline to 18:00 of the Ring 0 window's day and selects the file server backup after it
async function patchEvening(calendar) {
    const target = await calendar.evaluate((root) => {
        const chips = [...root.querySelectorAll(".udec-event")];
        const patch = chips.find((e) => e.textContent.includes("Patch window Ring 0"));
        let scroller = patch.parentElement;
        while (scroller.scrollWidth <= scroller.clientWidth) scroller = scroller.parentElement;
        // the week is 168 hours wide; the window starts at 20:00
        const hour = scroller.scrollWidth / 168;
        const left = (e) => e.getBoundingClientRect().left - scroller.getBoundingClientRect().left + scroller.scrollLeft;
        scroller.scrollLeft = left(patch) - 2 * hour;
        const backup = chips.filter((e) => e.textContent.includes("Backup File servers") && left(e) > left(patch))
            .sort((a, b) => left(a) - left(b))[0];
        return chips.indexOf(backup);
    });
    await calendar.locator(".udec-event").nth(target).click();
}

async function calendarDemoShots(browser) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, locale: "en-US" });
    const calendar = page.locator(".udec").first();
    const job = calendar.locator(".udec-event", { hasText: "Backup File servers" }).first();
    const select = async () => {
        // the page can open on a week ahead, where no job has run yet: the week before today has only finished runs
        await calendar.getByRole("button", { name: "Today", exact: true }).click();
        await calendar.getByRole("button", { name: /^Previous/ }).click();
        await job.scrollIntoViewIfNeeded();
        await job.click();
        await expect(calendar.locator(".udec-panel-title")).toHaveText("Backup File servers");
        await expect(calendar.locator(".udec-history")).toBeVisible();
    };
    const shot = async (name) => {
        await page.mouse.move(4, 80);
        await page.screenshot({ path: `${out}${name}.png`, animations: "disabled" });
        console.log(`${name}.png`);
    };
    try {
        await page.goto(`${calendarDemo}/operations`);
        for (const mode of ["light", "dark"]) {
            // each shot starts from the page as loaded: the panel's default width
            await page.reload();
            await expect(calendar.locator(".udec-event").first()).toBeVisible();
            await setTheme(page, mode);
            // the divider's arrow keys move it in steps of 2 %: the panel takes about a third
            await calendar.locator(".udec-divider").focus();
            await page.keyboard.press("ArrowLeft", { delay: 20 });
            for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowLeft");
            await patchEvening(calendar);
            await expect(calendar.locator(".udec-panel-title")).toHaveText("Backup File servers");
            await page.evaluate(() => document.activeElement.blur());
            await shot(`eventcalendar-operations-${mode}`);
        }
        for (const mode of ["light", "dark"]) {
            await page.reload();
            await expect(calendar.locator(".udec-event").first()).toBeVisible();
            await setTheme(page, mode);
            // selected on the timeline; the month keeps the selection
            await select();
            await calendar.locator(".udec-views").getByRole("button", { name: "Month", exact: true }).click();
            await expect(calendar.locator(".udec-panel-title")).toHaveText("Backup File servers");
            await page.evaluate(() => document.activeElement.blur());
            await shot(`eventcalendar-month-${mode}`);
        }
    } finally {
        await page.close();
    }
}

// One component of a showcase app alone, with a margin of the page's background around it.
async function shotAlone(page, component, name, margin = 16) {
    const { x, y, width, height } = await component.boundingBox();
    const clip = { x: x - margin, y: y - margin, width: width + 2 * margin, height: height + 2 * margin };
    await page.screenshot({ path: `${out}${name}.png`, clip, animations: "disabled" });
    console.log(`${name}.png`);
}

// ---- the survey showcase app on PSU ------------------------------------------------------------------
// page, file name (without -light/-dark) and what the reader has filled in; PSU's theme switch keeps the answers
const SURVEY_SHOTS = [
    ["server", "survey-showcase-server", labChosen],
    ["onboarding", "survey-showcase-onboarding", externalPerson],
    ["incident", "survey-showcase-incident", severeIncident],
];

// the forms alone, without the page and its code around them, for the start page
const SURVEY_FORMS = [
    ["order", "survey-form-order", twoServers],
    ["incident", "survey-form-incident", severeIncident],
    ["order", "survey-form-review", orderReviewed],
    ["order", "survey-form-refused", nameTwice, "Server 1 has the same name"],
];

const review = (form) => form.getByRole("button", { name: "Review", exact: true }).click();

// all answers once more before they are sent
async function orderReviewed(form) {
    await twoServers(form);
    await review(form);
    await expect(form.getByRole("button", { name: "Order servers" })).toBeVisible();
}

// PowerShell refuses the second server, and its message stands at the field
async function nameTwice(form) {
    await twoServers(form, { second: "srv-app07" });
    await review(form);
    await expect(form.locator(".sd-question__erbox").first()).toBeVisible();
}

async function surveyFormShots(browser) {
    for (const [path, name, fill, message] of SURVEY_FORMS) {
        const page = await browser.newPage({ viewport: { width: 1200, height: 1400 }, deviceScaleFactor: 2, locale: "en-US" });
        try {
            for (const mode of ["light", "dark"]) {
                // filled in the theme of the shot: a message at a field does not outlive a switch
                const form = await filledForm(page, path, fill, mode);
                await themeForShot(page, form, mode);
                if (message) await expect(form.getByText(message)).toBeVisible();
                await shotAlone(page, form, `${name}-${mode}`);
            }
        } finally {
            await page.close();
        }
    }
}

async function filledForm(page, path, fill, mode) {
    await page.goto(`${surveyDemo}/${path}`);
    const form = page.locator(".udsv");
    await expect(form.locator(".sd-root-modern")).toBeVisible({ timeout: 30000 });
    if (mode) await themeForShot(page, form, mode);
    await fill(form);
    return form;
}

async function themeForShot(page, form, mode) {
    await setTheme(page, mode);
    await expect(form.locator(".sd-root-modern")).toBeVisible();
    await page.evaluate(() => { document.activeElement.blur(); window.scrollTo(0, 0); });
    await page.mouse.move(4, 80);
    // lists that load again after the switch
    await page.waitForTimeout(1500);
}

async function surveyDemoShots(browser) {
    for (const [path, name, fill] of SURVEY_SHOTS) {
        // high enough for the form and the open panel with its code
        const page = await browser.newPage({ viewport: { width: 1280, height: 1120 }, locale: "en-US" });
        try {
            const form = await filledForm(page, path, fill);
            await openCode(page);
            for (const mode of ["light", "dark"]) {
                await themeForShot(page, form, mode);
                await page.screenshot({ path: `${out}${name}-${mode}.png`, animations: "disabled" });
                console.log(`${name}-${mode}.png`);
            }
        } finally {
            await page.close();
        }
    }
}

// ---- the Media showcase app on PSU -----------------------------------------------------------------
// the coverflow carousel alone, for the README and the start page
async function mediaCarouselShots(browser) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 1500 }, deviceScaleFactor: 2 });
    try {
        await page.goto(`${mediaDemo}/carousel`);
        const carousel = page.locator("#coverflow");
        await carousel.waitFor({ timeout: 30000 });
        for (const mode of ["light", "dark"]) {
            await setTheme(page, mode);
            await page.waitForTimeout(2500);
            // it brings its own margin, and the demo's text stands close above and below it
            await shotAlone(page, carousel, `media-carousel-${mode}`, 0);
        }
    } finally {
        await page.close();
    }
}

// what a reader sees after a click: a picture in full size, the film while it plays; and the comparison alone
async function mediaDetailShots(browser) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 2 });
    try {
        for (const mode of ["light", "dark"]) {
            await page.goto(`${mediaDemo}/compare`);
            const racks = page.locator("#racks");
            await racks.waitFor({ timeout: 30000 });
            await setTheme(page, mode);
            await page.waitForTimeout(1000);
            await shotAlone(page, racks, `media-compare-${mode}`, 0);

            await page.goto(`${mediaDemo}/video`);
            const film = page.locator("#tour video");
            await film.waitFor({ timeout: 30000 });
            await setTheme(page, mode);
            await film.evaluate(async (el) => { el.muted = true; await el.play(); });
            await expect.poll(() => film.evaluate((el) => el.currentTime)).toBeGreaterThan(2.5);
            // the mouse on the film keeps the control bar in sight
            await film.hover();
            await film.evaluate((el) => el.pause());
            await page.waitForTimeout(500);
            await shotAlone(page, page.locator("#tour"), `media-video-${mode}`, 0);

            await page.goto(`${mediaDemo}/gallery`);
            await page.locator("#gallery-Grid button, #gallery-Grid img").first().waitFor({ timeout: 30000 });
            await setTheme(page, mode);
            await page.locator("#gallery-Grid img").nth(1).click();
            await expect(page.locator(".udmd-lightbox .yarl__slide_current img")).toBeVisible();
            await page.waitForTimeout(1500);
            await page.mouse.move(4, 400);
            await page.screenshot({ path: `${out}media-full-size-${mode}.png` });
            console.log(`media-full-size-${mode}.png`);
        }
    } finally {
        await page.close();
    }
}

async function mediaDemoShots(browser) {
    const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, deviceScaleFactor: 2 });
    try {
        for (const [path, height] of [["start", 900], ["numbers", 640], ["gallery", 872]]) {
            const name = `media-showcase-${path}`;
            await page.setViewportSize({ width: 1200, height });
            for (const mode of ["light", "dark"]) {
                await page.goto(`${mediaDemo}/${path}`);
                await page.locator(".udmd").first().waitFor({ timeout: 30000 });
                await setTheme(page, mode);
                // the numbers roll, and the pictures of the slides load
                await page.waitForTimeout(2500);
                await page.screenshot({ path: `${out}${name}-${mode}.png`, animations: "disabled" });
                console.log(`${name}-${mode}.png`);
            }
        }
    } finally {
        await page.close();
    }
}

// ---- the Gantt showcase app on PSU -----------------------------------------------------------------
const ganttRow = (chart, title) => chart.locator(".wx-table .wx-row", { hasText: title }).first();

// no row cut in half at the lower edge: the chart gives up what the last whole row leaves over
const wholeRows = (chart) => chart.evaluate((el) => {
    const top = (selector) => el.querySelector(selector).getBoundingClientRect().top;
    const rest = (top(".udgt-line-names") - top(".wx-area")) % el.querySelector(".wx-table .wx-row").offsetHeight;
    const main = el.querySelector(".udgt-main");
    main.style.height = `${main.offsetHeight - rest}px`;
});

// the Migration page begins with the details collapsed
const showDetails = (chart) => chart.getByRole("button", { name: "Show details" }).click();

// taller than on the page, so that every task and the whole form are in sight
const tall = (chart) => chart.locator(".udgt-main").evaluate((el) => { el.style.height = "640px"; });

// page, file name (without -light/-dark), what a reader has opened, and the window
const GANTT_SHOTS = [
    ["change", "gantt-days", () => {}],
    ["migration", "gantt-plan", tall],
    ["migration", "gantt-form", async (chart) => {
        await ganttRow(chart, "Set up the cluster").click();
        await showDetails(chart);
        await tall(chart);
        await chart.locator(".udgt-panel").getByRole("button", { name: "Edit" }).click();
        await expect(chart.getByRole("dialog")).toBeVisible();
    }],
    ["roadmap", "gantt-roadmap", (chart) => chart.locator(".wx-bar").nth(1).click(), { width: 1280, height: 900 }],
    ["migration", "gantt-phone", async (chart) => {
        await chart.locator(".wx-bar", { hasText: "Set up the cluster" }).first().click();
        await showDetails(chart);
    }, { width: 390, height: 1300 }],
];

async function ganttShots(browser) {
    for (const [path, name, open, viewport = { width: 1440, height: 900 }] of GANTT_SHOTS) {
        const page = await browser.newPage({ viewport, deviceScaleFactor: 2, locale: "en-GB", hasTouch: viewport.width < 500 });
        try {
            for (const mode of ["light", "dark"]) {
                await page.goto(`${ganttDemo}/${path}`);
                const chart = page.locator(".udgt");
                await chart.locator(".wx-bar").first().waitFor({ timeout: 30000 });
                await setTheme(page, mode);
                await chart.locator(".wx-bar").first().waitFor();
                await open(chart);
                await wholeRows(chart);
                await page.mouse.move(4, 80);
                await page.waitForTimeout(1000);
                await shotAlone(page, chart, `${name}-${mode}`, 8);
            }
        } finally {
            await page.close();
        }
    }
}

// the page with the rings: a site is opened, and the panel shows its devices in a table of PSU
async function ganttDemoShots(browser) {
    const page = await browser.newPage({ viewport: { width: 1360, height: 860 }, locale: "en-GB" });
    try {
        for (const mode of ["light", "dark"]) {
            await page.goto(`${ganttDemo}/rollout`);
            const chart = page.locator(".udgt");
            await chart.locator(".wx-bar").first().waitFor({ timeout: 30000 });
            await setTheme(page, mode);
            await ganttRow(chart, "Ring 1").locator(".wx-toggle-icon").click();
            await ganttRow(chart, "Harbour office").click();
            // every ring is in sight
            await chart.getByRole("button", { name: "Fit to width" }).click();
            await expect(chart.locator(".udgt-panel table")).toBeVisible();
            await page.mouse.move(4, 80);
            await page.waitForTimeout(1000);
            await page.screenshot({ path: `${out}gantt-showcase-rollout-${mode}.png`, animations: "disabled" });
            console.log(`gantt-showcase-rollout-${mode}.png`);
        }
    } finally {
        await page.close();
    }
}

// ---- the tour showcase app on PSU --------------------------------------------------------------------
// What a reader sees at seven moments: a step of the welcome tour, a name that PowerShell refuses, the checklist
// with its first tick beside a hint, a highlight in the list of machines and one beside a button, a tour
// that goes on in a modal, and one with its own colours.
// The panels with the showcase's code stay out: the pictures show what an app looks like.
const tourWindow = (page) => page.locator(".driver-popover:not(.driver-hint-popover)");
const press = (page, name) => tourWindow(page).getByRole("button", { name, exact: true }).click();
const step = (page, n, count = 5) => expect(tourWindow(page)).toContainText(`${n} of ${count}`, { timeout: 40000 });

async function welcomeStep(page) {
    await step(page, 1);
    await press(page, "Next");
    await step(page, 2);
    await press(page, "Next");
    await step(page, 3);
}

async function takenName(page) {
    await page.goto(`${tourDemo}/order`);
    await page.locator("#startOrder").click();
    await step(page, 1, 4);
    await page.locator("#site").locator("xpath=..").click();
    await page.getByRole("option", { name: "Lab" }).click();
    await step(page, 2, 4);
    await page.locator("#name").fill("srv-web01");
    await press(page, "Next");
    await expect(tourWindow(page)).toContainText("srv-web01 is taken");
}

async function afterTheTour(page) {
    await welcomeStep(page);
    await press(page, "Next");
    await step(page, 4);
    await page.locator("#newMachine").click();
    await step(page, 5);
    await press(page, "Done");
    await page.goto(`${tourDemo}/machines`);
    await page.locator(".driver-checklist-launcher").click();
    await page.locator(".driver-hint").first().click();
    await expect(page.locator(".driver-hint-popover")).toBeVisible();
}

async function inTheModal(page) {
    await page.goto(`${tourDemo}/blocks`);
    await page.locator("#startModal").click();
    await press(page, "Next");
    await expect(tourWindow(page)).toContainText("In the modal");
}

async function oneMachine(page) {
    await page.locator("#attention").click();
    await expect(tourWindow(page).getByRole("link")).toBeVisible();
}

async function withContent(page) {
    await page.goto(`${tourDemo}/blocks`);
    await page.locator("#startContent").click();
    await expect(tourWindow(page).getByRole("link")).toBeVisible();
}

async function ownColours(page) {
    await page.goto(`${tourDemo}/blocks`);
    await page.locator("#startLook").click();
    await expect(tourWindow(page)).toContainText("Own colours");
}

const TOUR_SHOTS = [
    ["tour-showcase-machines", false, welcomeStep],
    ["tour-showcase-order", true, takenName],
    ["tour-showcase-checklist", false, afterTheTour],
    ["tour-showcase-attention", true, oneMachine],
    ["tour-showcase-highlight", true, withContent],
    ["tour-showcase-modal", true, inTheModal],
    ["tour-showcase-look", true, ownColours],
];

const TOUR_MOMENTS = { 1: "It greets a new reader", 3: "It points at what matters", 4: "It waits for a click", 5: "It goes on, on the next page" };

/** The welcome tour in one picture: four of its steps, each with a line on what it does. */
async function tourInOnePicture(page, mode) {
    const shots = [];
    // a small window, so its texts can still be read at half the width
    await page.setViewportSize({ width: 900, height: 520 });
    for (let number = 1; number <= 5; number += 1) {
        await step(page, number);
        await page.waitForTimeout(600);
        if (TOUR_MOMENTS[number]) shots.push({ text: TOUR_MOMENTS[number], src: (await page.screenshot({ animations: "disabled" })).toString("base64") });
        if (number === 4) await page.locator("#newMachine").click();
        else if (number < 5) await press(page, "Next");
    }
    const colours = mode === "dark" ? "background:#0f172a;color:#f1f5f9" : "background:#fff;color:#0f172a";
    const figures = shots.map(({ text, src }) => `<figure style="margin:0"><figcaption style="margin-bottom:10px">${text}</figcaption><img style="width:100%;display:block;border-radius:6px;border:1px solid #64748b66" src="data:image/png;base64,${src}"></figure>`);
    const sheet = await page.context().browser().newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 });
    await sheet.setContent(`<main style="${colours};padding:20px;font:600 20px system-ui;display:grid;grid-template-columns:1fr 1fr;gap:20px">${figures.join("")}</main>`);
    await sheet.locator("img").last().evaluate((image) => image.decode());
    await sheet.locator("main").screenshot({ path: `${out}tour-showcase-steps-${mode}.png` });
    await sheet.close();
}

async function tourDemoShots(browser) {
    for (const mode of ["light", "dark"]) {
        for (const [name, hasSeen, prepare] of TOUR_SHOTS) {
            const page = await browser.newPage({ viewport: { width: 1280, height: 640 }, deviceScaleFactor: 2, locale: "en-US", reducedMotion: "reduce" });
            try {
                await page.addInitScript(() => document.addEventListener("DOMContentLoaded", () => {
                    document.head.append(Object.assign(document.createElement("style"), { textContent: ".MuiAccordion-root { display: none !important; }" }));
                }));
                await page.goto(`${tourDemo}/machines`);
                await step(page, 1);
                await page.keyboard.press("Escape");
                await setTheme(page, mode);
                if (!hasSeen) {
                    await page.evaluate(() => localStorage.removeItem(Object.keys(localStorage).find((key) => key.endsWith("|tour|welcome"))));
                    await page.reload();
                }
                if (name === "tour-showcase-machines") {
                    await tourInOnePicture(page, mode);
                    await page.setViewportSize({ width: 1280, height: 640 });
                    await page.goto(`${tourDemo}/machines`);
                    await page.evaluate(() => localStorage.removeItem(Object.keys(localStorage).find((key) => key.endsWith("|tour|welcome"))));
                    await page.reload();
                }
                await prepare(page);
                // PSU draws a select that has the focus without its padding
                if (name.endsWith("order")) await page.evaluate(() => document.activeElement.blur());
                await page.mouse.move(4, 600);
                await page.waitForTimeout(1200);
                await page.screenshot({ path: `${out}${name}-${mode}.png`, animations: "disabled" });
                console.log(`${name}-${mode}.png`);
            } finally {
                await page.close();
            }
        }
    }
}

// ---- the barcode showcase app on PSU -----------------------------------------------------------------
// page, file name (without -light/-dark), height of the window, and what the reader did
const BARCODE_SHOTS = [
    ["devices", "barcode-showcase-assets", 800, async (page) => {
        await page.getByRole("row", { name: /srv-db02/ }).getByRole("button", { name: "Label" }).click();
        await expect(page.locator("#deviceName")).toHaveText("srv-db02");
    }],
    ["warehouse", "barcode-showcase-warehouse", 720, async () => {}],
    ["types", "barcode-showcase-types", 1450, async () => {}],
    ["try", "barcode-showcase-refused", 460, async (page) => {
        await page.locator("#tryValue").fill("Müller");
        await page.locator("#tryShow").click();
        await expect(page.getByRole("alert")).toContainText("ASCII", { timeout: 15000 });
    }],
];

async function barcodeShots(browser) {
    for (const mode of ["light", "dark"]) {
        for (const [path, name, height, prepare] of BARCODE_SHOTS) {
            const page = await browser.newPage({ viewport: { width: 1280, height }, deviceScaleFactor: 2, locale: "en-US", reducedMotion: "reduce" });
            try {
                await page.goto(`${barcodeDemo}/${path}`);
                await expect(page.locator(".udbarcode svg.udbarcode-picture").first()).toBeVisible({ timeout: 40000 });
                await setTheme(page, mode);
                await prepare(page);
                await page.evaluate(() => document.activeElement.blur());
                await page.mouse.move(4, height - 4);
                await page.waitForTimeout(800);
                await page.screenshot({ path: `${out}${name}-${mode}.png`, animations: "disabled" });
                console.log(`${name}-${mode}.png`);
                if (path === "devices") {
                    const code = page.locator(".udbarcode").first();
                    await code.getByRole("button", { name: "Save as picture" }).click();
                    const [picture, menu] = [await code.locator("svg.udbarcode-picture").boundingBox(), await code.getByRole("menu").boundingBox()];
                    // without the name above the code and the barcode below it, over which the menu lies
                    await page.evaluate(() => { for (const other of [document.querySelectorAll(".udbarcode")[1], document.getElementById("deviceName")]) other.style.visibility = "hidden"; });
                    const clip = { x: picture.x - 24, y: picture.y - 24, width: picture.width + 48, height: menu.y + menu.height + 48 - picture.y };
                    await page.screenshot({ path: `${out}barcode-save-${mode}.png`, clip, animations: "disabled" });
                    console.log(`barcode-save-${mode}.png`);
                }
            } finally {
                await page.close();
            }
        }
    }
}

// ---- the command palette showcase app on PSU ----------------------------------------------------------
const hit = (page, name) => page.getByRole("dialog").getByRole("option").filter({ hasText: name }).first();
// file name (without -light/-dark), what the reader typed, and what happened then
const PALETTE_SHOTS = [
    ["commandpalette-showcase-start", "", async () => {}],
    ["commandpalette-showcase-search", "web", async (page) => {
        await expect(hit(page, "srv-web01")).toBeVisible({ timeout: 15000 });
        await expect(page.getByRole("dialog").getByRole("group", { name: "Tickets" }).getByRole("option")).toHaveCount(2, { timeout: 15000 });
        await page.keyboard.press("ArrowDown");
        await expect(hit(page, "srv-web01")).toHaveAttribute("aria-selected", "true");
    }],
    ["commandpalette-showcase-server", "srv:web02", async (page) => {
        await expect(hit(page, "srv-web02")).toBeVisible({ timeout: 15000 });
        await page.keyboard.press("ArrowRight");
        await expect(hit(page, "Copy the IP address")).toBeVisible();
    }],
    ["commandpalette-showcase-confirm", "restart all", async (page) => {
        await expect(hit(page, "Restart all web servers")).toHaveAttribute("aria-selected", "true");
        await page.keyboard.press("Enter");
        await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
    }],
];

async function openPalette(page) {
    await page.keyboard.press("Control+k");
    await expect(page.getByRole("dialog").getByRole("combobox")).toBeFocused();
}

async function paletteShots(browser) {
    for (const mode of ["light", "dark"]) {
        const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2, locale: "en-GB", reducedMotion: "reduce" });
        // the keys of a PC, also when this runs on a Mac
        await page.addInitScript(() => Object.defineProperty(navigator, "platform", { get: () => "Win32" }));
        try {
            // used before, so the palette has something to offer
            for (const name of ["People", "Servers"]) {
                await page.goto(`${paletteDemo}/overview`);
                await expect(page.locator(".udcommandpalette-open")).toBeVisible({ timeout: 40000 });
                await openPalette(page);
                await page.keyboard.type(name);
                await expect(hit(page, name)).toHaveAttribute("aria-selected", "true");
                await page.keyboard.press("Enter");
                await expect(page).toHaveURL(new RegExp(name.toLowerCase()));
            }
            for (const [name, text, prepare] of PALETTE_SHOTS) {
                await page.goto(`${paletteDemo}/overview`);
                await expect(page.locator(".udcommandpalette-open")).toBeVisible({ timeout: 40000 });
                await setTheme(page, mode);
                await openPalette(page);
                await page.keyboard.type(text);
                await prepare(page);
                await page.waitForTimeout(600);
                await page.screenshot({ path: `${out}${name}-${mode}.png`, animations: "disabled" });
                console.log(`${name}-${mode}.png`);
            }
        } finally {
            await page.close();
        }
    }
}

const browser = await chromium.launch();
try {
    if (demo) await demoShots(browser);
    if (echartsDemo) await echartsDemoShots(browser);
    if (echartsHighlights) await echartsHighlightShots(browser);
    if (calendarDemo) await calendarDemoShots(browser);
    if (surveyDemo) {
        await surveyDemoShots(browser);
        await surveyFormShots(browser);
    }
    if (mediaDemo) {
        await mediaDemoShots(browser);
        await mediaCarouselShots(browser);
        await mediaDetailShots(browser);
    }
    if (ganttDemo) {
        await ganttShots(browser);
        await ganttDemoShots(browser);
    }
    if (tourDemo) await tourDemoShots(browser);
    if (barcodeDemo) await barcodeShots(browser);
    if (paletteDemo) await paletteShots(browser);
    if (!demo && !echartsDemo && !echartsHighlights && !calendarDemo && !surveyDemo && !mediaDemo && !ganttDemo && !tourDemo && !barcodeDemo && !paletteDemo) await siteShots(browser);
} finally {
    await browser.close();
}
