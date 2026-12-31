// The charts on the documentation site, in a real browser: what a reader sees and does. Build the site first
// (see site.spec.mjs).
import { test, expect } from "@playwright/test";
import { examplesState, openPage, centredAtRest } from "./site-page.mjs";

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
