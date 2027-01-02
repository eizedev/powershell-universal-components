// A page of the documentation site for the browser tests: opens it, waits until its live examples are drawn,
// says what each one shows, and collects the errors of the page.
import { test, expect } from "@playwright/test";
import { collectPageErrors, ofTheTestBrowser } from "./page-errors.mjs";
import { readFileSync } from "node:fs";

// the pages of the built site, as paths ("/echarts/bars/")
export const pages = [...readFileSync(new URL("../../site/sitemap.xml", import.meta.url), "utf8").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);

// the live examples of the built site by id, with the props of their components
export const examples = JSON.parse(readFileSync(new URL("../../site/assets/charts/examples.json", import.meta.url), "utf8"));
const perspectiveCharts = Object.keys(examples).filter((id) => examples[id].component === "perspective" && examples[id].props.plugin !== "Datagrid");

// every example placeholder with what the tests compare (the ECharts instance hangs on its element)
export function examplesState(page) {
    return page.evaluate((perspectiveCharts) => [...document.querySelectorAll(".psu-example")].map((el) => {
        const id = el.getAttribute("data-example");
        if (el.querySelector("perspective-viewer")) {
            // Perspective: the viewer shows a grid before it switches to a chart, so a chart counts once its canvas is there
            const content = perspectiveCharts.includes(id) ? "canvas" : "td";
            const drawn = [...el.querySelectorAll("perspective-viewer > *")].some((part) => (part.shadowRoot ?? part).querySelector(content));
            return drawn ? { id, perspective: true } : { id, pending: true };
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
        // the command palette: its button, until a reader opens it
        if (el.querySelector(".udcommandpalette-open")) return { id, palette: true };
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
    }), perspectiveCharts);
}

// errors of the page itself; the repository facts in the header come from api.github.com, which may
// answer 404 or rate-limit (403 or 429) without anything being wrong with the site. The browser's
// "Failed to load resource" message names the address only in its location, not in its text.
export function collectErrors(page) {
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
export async function examplesRendered(page) {
    const count = await page.locator(".psu-example").count();
    await expect.poll(async () => (await examplesState(page)).filter((e) => !e.pending).length, { timeout: 30000 }).toBe(count);
    // a Perspective chart loads the script that paints it after its canvas is there. A page left before that
    // makes the browser report an error (#81, #607)
    await page.evaluate(() => Promise.all([...document.querySelectorAll("perspective-viewer")].map((viewer) => viewer.flush())));
    return count;
}

export async function openPage(page, path) {
    await page.goto(path);
    return examplesRendered(page);
}

// scrolls an element to the middle of the window and waits until it stops moving (examples above it
// still drawing push it down), so a click by position lands on it
export async function centredAtRest(locator) {
    await locator.evaluate((el) => el.scrollIntoView({ block: "center" }));
    await expect.poll(() => locator.evaluate((el) => new Promise((done) => {
        const top = el.getBoundingClientRect().top;
        requestAnimationFrame(() => requestAnimationFrame(() => done(el.getBoundingClientRect().top === top)));
    }))).toBe(true);
}
