// The documentation site in a real browser: its pages, the page "Try it live", and that every live example on
// every page renders, sizes itself to its container and draws values. What a module's examples do is in
// site-<module>.spec.mjs. Build first: docs/site/Build-Site.ps1, then zensical build (see docs/development/index.md).
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { pages, examples, examplesState, collectErrors, examplesRendered, openPage, centredAtRest } from "./site-page.mjs";

test("the site has its pages", () => {
    expect(pages.length).toBeGreaterThan(20);
    expect(pages).toContain("/echarts/");
    expect(pages).toContain("/perspective/");
    expect(pages).toContain("/pivot/");
});

test("every live example is labelled as live, and the start page and each module overview lead to Try it live", async ({ page }) => {
    for (const [path, section] of [["/echarts/", "echarts"], ["/pivot/", "pivot"], ["/eventcalendar/", "event-calendar"], ["/perspective/", "perspective"], ["/survey/", "survey"], ["/media/", "media"], ["/gantt/", "gantt"], ["/tour/", "tour"], ["/barcode/", "barcode"], ["/commandpalette/", "command-palette"]]) {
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
    expect(count).toBe(10);
    expect(await page.locator(".md-content h2[id]").evaluateAll((hs) => hs.map((h) => h.id))).toEqual(["echarts", "pivot", "event-calendar", "perspective", "survey", "media", "gantt", "tour", "barcode", "command-palette"]);
    await expect(page.locator(".psu-example-label + .psu-example")).toHaveCount(10);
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
    // five loads of the page with every module: a busy machine needs more than a minute
    test.setTimeout(120000);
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
    await expect(page.locator(".psu-example")).toHaveCount(10);
    await examplesRendered(page);
    await page.waitForLoadState("networkidle");
    await expect(page.locator("h2#survey")).toBeInViewport();
    await page.unroute("**/assets/charts/*.js");
    await page.goto("about:blank");
    expect(await openPage(page, "/try/#100%")).toBe(10);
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
    // read from the HTML of each page, without opening it: the placeholders are there before any component draws
    for (const [path, hashes] of Map.groupBy(links, (url) => url.pathname)) {
        for (const { hash } of hashes) {
            // the examples between the link's heading (or the page title) and the next heading of its level or higher
            const ids = await page.evaluate(async ([path, hash]) => {
                const document = new DOMParser().parseFromString(await (await fetch(path)).text(), "text/html");
                const target = hash ? document.getElementById(decodeURIComponent(hash.slice(1))) : document.querySelector(".md-content h1");
                if (!target) return null;
                const level = Number(target.tagName.slice(1));
                const out = [];
                for (let n = target.nextElementSibling; n && !(/^H[1-6]$/.test(n.tagName) && Number(n.tagName.slice(1)) <= level); n = n.nextElementSibling) {
                    out.push(...[...(n.matches(".psu-example") ? [n] : n.querySelectorAll(".psu-example"))].map((e) => e.dataset.example));
                }
                return out;
            }, [path, hash]);
            expect(ids?.length, `${path}${hash}`).toBeGreaterThan(0);
            ids.forEach((id) => found.add(id));
        }
    }
    expect([...found].sort()).toEqual(Object.keys(all).sort());
});

test("Try it live: a link to a page of the app shows where it goes instead of opening it", async ({ page }) => {
    await openPage(page, "/try/");
    const example = page.locator(".psu-example[data-select]:has(.udec)");
    await centredAtRest(example);
    await example.locator(".udec-panel a", { hasText: "CHG0041872" }).click();
    // still on the page; the hash follows the heading in view (navigation.tracking)
    await expect(page).toHaveURL(/\/try\/(#[\w-]*)?$/);
    await expect(page.locator(".psu-example[data-select] + .psu-event")).toHaveText(/In your app this link opens \/ops\/changes\/CHG0041872\./);
});

// the examples on the pages of the built site, before any script runs
const placeholders = (path) => [...readFileSync(new URL(`../../site${path}index.html`, import.meta.url), "utf8").matchAll(/data-example="([^"]+)"/g)].map((m) => m[1]);

test("every example is on a page", () => {
    // Build-Site.ps1 fails without one; this checks the built site
    expect([...new Set(pages.flatMap(placeholders))].sort()).toEqual(Object.keys(examples).sort());
});

// every page of the site, one test per section ("/echarts/..."): they run side by side and name the section
const sections = Map.groupBy(pages, (path) => path.split("/")[1]);
test.describe("every page", () => {
    test.describe.configure({ mode: "parallel" });

    for (const [section, paths] of sections) {
        test(`${section || "start page"}: no errors, and every example draws values`, async ({ page }) => {
            test.setTimeout(120000);
            const errors = collectErrors(page);
            for (const path of paths) {
                await openPage(page, path);
                const shown = await examplesState(page);
                expect(shown.map((e) => e.id), path).toEqual(placeholders(path));
                for (const e of shown) {
                    if (e.perspective || e.placeholder || e.calendar || e.survey || e.media || e.gantt || e.tour || e.palette) continue;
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
            expect(errors).toEqual([]);
        });
    }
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
async function leaveTo(page, href) {
    const old = await page.locator(".psu-example").first().elementHandle();
    await page.locator(`nav.md-nav a[href$="${href}"]`).first().click();
    await page.waitForURL(`**/${href}`);
    // the address can change before the content: wait until the old page's examples are gone
    await page.waitForFunction((el) => !el.isConnected, old);
}

async function switchPage(page, href) {
    await leaveTo(page, href);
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
    // a chart can stay empty after such a switch (#795), so this waits only for the first view, a table
    await leaveTo(page, "perspective/view/");
    await expect(page.locator("perspective-viewer").first().locator("perspective-viewer-datagrid td").first()).toBeVisible({ timeout: 30000 });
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

test("phone: the start page shows Getting started on its first screen", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openPage(page, "/");
    const start = page.locator("article").getByRole("link", { name: "Getting started" });
    await expect(start).toBeInViewport({ ratio: 1 });
    await start.click();
    await expect(page).toHaveURL(/\/getting-started\/$/);
});
