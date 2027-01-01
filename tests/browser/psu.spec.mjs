// Optional: the showcase app on a PSU instance in all three browsers. Runs only when PSU_URL points
// at the app (e.g. PSU_URL=https://psu.example.com/echarts npx playwright test psu); skipped in CI.
import { test, expect } from "@playwright/test";
import { collectPageErrors } from "./page-errors.mjs";
import { waitForCharts } from "./echarts-page.mjs";

const base = process.env.PSU_URL;
// every page of the app. "public" calls public web APIs (slow, outside our control), and "live" and
// "benchmark" redraw on a timer or on demand: a failure there can come from outside the app.
const pages = ["basics", "bars", "tickets", "finance", "msp", "operations", "calendar", "intraday", "dataplatform", "public", "layouts", "technical", "live", "benchmark"];

test.describe("showcase on PSU", () => {
    test.skip(!base, "set PSU_URL to the showcase app to run these");
    for (const name of pages) {
        test(name, async ({ page }) => {
            const errors = collectPageErrors(page, test.info());
            await page.goto(`${base.replace(/\/$/, "")}/${name}`);
            await waitForCharts(page);
            await expect(page.locator("[role=alert]")).toHaveCount(0);
            const charts = await page.evaluate(() => [...document.querySelectorAll("div")].filter((d) => d.echarts && d.offsetParent !== null).map((d) => ({ w: d.clientWidth, cw: d.echarts.getWidth() })));
            for (const c of charts) expect(Math.abs(c.w - c.cw)).toBeLessThanOrEqual(2);
            expect(errors).toEqual([]);
        });
    }
});

// -Group with -TooltipMode Auto: hovering a bar in one chart shows that bar there and keeps the linked
// chart's tooltip in step through ECharts' own sync, without errors from the hover redraw
test.describe("linked charts on PSU", () => {
    test.skip(!base, "set PSU_URL to the showcase app to run these");
    test("hovering a bar in one linked chart shows the other chart's tooltip at the same time", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base.replace(/\/$/, "")}/technical`);
        const card = page.locator(".MuiCard-root", { hasText: "Linked charts" }).first();
        await expect.poll(() => card.evaluate((el) => [...el.querySelectorAll("div")].filter((d) => d.echarts).length), { timeout: 30000 }).toBe(2);
        const tips = () => card.evaluate((el) => [...el.querySelectorAll("div")].filter((d) => d.echarts).map((d) => {
            const t = [...d.querySelectorAll("div")].find((x) => x.style.zIndex === "9999999" && getComputedStyle(x).display !== "none" && getComputedStyle(x).opacity !== "0");
            return t ? t.innerText : "";
        }));
        // the middle of bar 100 in the second chart, which it brings into the window first
        const bar = () => card.evaluate((el) => {
            const d = [...el.querySelectorAll("div")].filter((x) => x.echarts)[1];
            d.scrollIntoView({ block: "center", behavior: "instant" });
            const c = d.echarts;
            const v = c.getOption().series[0].data[100];
            const value = v && typeof v === "object" && !Array.isArray(v) ? v.value : v;
            const [x, y] = c.convertToPixel({ seriesIndex: 0 }, [value[0], value[1] / 2]);
            const box = d.getBoundingClientRect();
            return { x: box.left + x, y: box.top + y };
        });
        // the charts above it get their height late and push it down, also out of the window: so each try measures again
        await expect(async () => {
            const p = await bar();
            await page.mouse.move(p.x - 10, p.y);
            await page.mouse.move(p.x, p.y, { steps: 3 });
            await expect.poll(async () => (await tips())[1], { timeout: 1000 }).toContain("Errors");
            await expect.poll(async () => (await tips())[0], { timeout: 1000 }).toContain("Requests");
        }).toPass({ timeout: 15000 });
        expect(errors).toEqual([]);
    });
});

// Get-UDElement reads the last click and zoom from the browser (#159): the showcase's Basics page has
// a chart with -Id 'state-chart' and a button that writes what Get-UDElement returned
test.describe("Get-UDElement on PSU", () => {
    test.skip(!base, "set PSU_URL to the showcase app to run these");
    test("returns the last click and the zoom of a chart", async ({ page }) => {
        const errors = collectPageErrors(page, test.info());
        await page.goto(`${base.replace(/\/$/, "")}/basics`);
        const chart = page.locator("#state-chart");
        await chart.scrollIntoViewIfNeeded();
        await expect.poll(() => chart.evaluate((el) => [...el.querySelectorAll("div")].some((d) => d.echarts)), { timeout: 30000 }).toBe(true);
        const read = page.getByRole("button", { name: "Read the state (Get-UDElement)" });
        const log = page.locator("#state-log");
        // the middle of the bar "Mar", clicked with the mouse
        const p = await chart.evaluate((el) => {
            const d = [...el.querySelectorAll("div")].find((x) => x.echarts);
            const c = d.echarts;
            const v = c.getOption().series[0].data[2];
            const value = v && typeof v === "object" ? (Array.isArray(v) ? v[1] : v.value) : v;
            const [x, y] = c.convertToPixel({ seriesIndex: 0 }, ["Mar", value / 2]);
            const box = d.getBoundingClientRect();
            return { x: box.left + x, y: box.top + y };
        });
        await page.mouse.click(p.x, p.y);
        await read.click();
        await expect(log).toContainText('"name":"Mar"', { timeout: 15000 });
        await expect(log).toContainText('"zoom":null');
        // the mouse wheel zooms in (-Zoom Inside)
        await page.mouse.move(p.x, p.y);
        await page.mouse.wheel(0, -400);
        await expect.poll(() => chart.evaluate((el) => {
            const dz = [...el.querySelectorAll("div")].find((x) => x.echarts).echarts.getOption().dataZoom[0];
            return dz.end - dz.start;
        })).toBeLessThan(100);
        await read.click();
        await expect(log).toContainText(/"zoom":\{/, { timeout: 15000 });
        for (const part of [/"from":"[A-Z][a-z]{2}"/, /"to":"[A-Z][a-z]{2}"/, /"start":[\d.eE+-]+/, /"end":[\d.eE+-]+/]) await expect(log).toContainText(part);
        // Restore shows the whole chart again, so there is no zoom to return
        await chart.evaluate((el) => [...el.querySelectorAll("div")].find((x) => x.echarts).echarts.dispatchAction({ type: "restore" }));
        await read.click();
        await expect(log).toContainText('"zoom":null', { timeout: 15000 });
        expect(errors).toEqual([]);
    });
});
