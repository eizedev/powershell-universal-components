// The films of the documentation site in a real browser: the page shows the one of its theme, it loads and
// plays only when asked, and stops when the reader switches the theme.
import { test, expect } from "@playwright/test";

test("a film shows in the page's theme, plays when asked and stops with the theme", async ({ page, browserName }) => {
    // preload="none" is only a hint: WebKit on Linux asks for both films anyway, on macOS it does not
    const waits = !(browserName === "webkit" && process.platform === "linux");
    const loaded = [];
    page.on("request", (request) => request.url().endsWith(".webm") && loaded.push(new URL(request.url()).pathname));
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto("/gantt/");
    const light = page.locator(".psu-film video.only-light");
    const dark = page.locator(".psu-film video.only-dark");
    await expect(light).toBeVisible();
    await expect(dark).toBeHidden();
    if (waits) expect(loaded).toEqual([]);
    for (const film of [light, dark]) expect(await film.evaluate((video) => [video.paused, video.currentTime])).toEqual([true, 0]);

    await light.evaluate((film) => {
        film.addEventListener("emptied", () => { film.dataset.loadedAnew = "yes"; });
        film.play().catch(() => {});
    });
    await expect.poll(() => light.evaluate((film) => film.currentTime)).toBeGreaterThan(0.5);
    // an iPhone needs this for the first play (docs/site/src/charts.jsx)
    await expect(light).toHaveAttribute("data-loaded-anew", "yes");
    expect(await light.evaluate((film) => [film.videoWidth, film.videoHeight])).toEqual([1440, 900]);
    expect(loaded).toContain("/assets/films/gantt-light.webm");
    if (waits) expect(new Set(loaded)).toEqual(new Set(["/assets/films/gantt-light.webm"]));

    await page.locator("label[title='Dark mode']:visible").click();
    await expect(dark).toBeVisible();
    await expect(light).toBeHidden();
    await expect.poll(() => light.evaluate((film) => film.paused)).toBe(true);
});

for (const path of ["/", "/echarts/", "/pivot/", "/eventcalendar/", "/survey/", "/media/", "/gantt/", "/tour/"]) {
    test(`${path}: every film loads in both themes`, async ({ page }) => {
        await page.goto(path);
        const lengths = await page.locator(".psu-film video").evaluateAll((films) =>
            Promise.all(films.map((film) => new Promise((resolve) => {
                film.onloadedmetadata = () => resolve(film.duration);
                film.querySelector("source").onerror = () => resolve(film.currentSrc);
                film.preload = "metadata";
                film.load();
            }))));
        expect(lengths).toHaveLength(path === "/" ? 4 : 2);
        for (const length of lengths) expect(length).toBeGreaterThan(30);
    });
}
