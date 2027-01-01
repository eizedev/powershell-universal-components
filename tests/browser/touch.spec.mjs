// The room a finger gets on a touch screen (docs/development/shared-look.md, Touch screens), on the documentation site.
import { expect, test } from "@playwright/test";
import { openWithStore } from "./gantt-store.mjs";

/** Opens a page of the site on a phone, a tablet or a desktop and gives its first component. */
async function open(browser, path, frame, { touch = true, width = 390 } = {}) {
    const context = await browser.newContext({ hasTouch: touch, viewport: { width, height: 844 }, ...(touch && { isMobile: true }) });
    const page = await context.newPage();
    await page.goto(path);
    const component = page.locator(frame).first();
    await component.scrollIntoViewIfNeeded();
    return { context, page, component };
}

/** A control of 36 px takes a tap up to 4 px around it; the browser rounds to whole pixels. */
const REACH = 3;

/** Every control of the toolbar with its height, and whether a tap 3 px outside its edges still hits it. */
const controls = (component, prefix) => component.evaluate((root, [name, reach]) =>
    [...root.querySelectorAll(`.${name}-bar :is(.${name}-button, .${name}-ec-button, .${name}-type-toggle, .${name}-search)`)].filter((e) => e.offsetWidth > 0).map((control) => {
        control.scrollIntoView({ block: "center" });
        const box = control.getBoundingClientRect();
        // the small button of the panel below has an area of its own, which may start there
        const hits = (x, y) => { const hit = document.elementFromPoint(x, y); return control.contains(hit) || Boolean(hit?.closest(`.${name}-panel-toggle`)); };
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        return {
            name: control.textContent.trim(), height: box.height, above: hits(x, box.y - reach), below: hits(x, box.bottom + reach),
            beside: box.width < 44 ? hits(box.x - reach, y) && hits(box.right + reach, y) : true
        };
    }), [prefix, REACH]);

test.beforeEach(({ browserName }) => test.skip(browserName === "firefox", "Playwright has no touch screen for Firefox"));

for (const [name, path, prefix, example] of [["calendar", "/eventcalendar/", "udec", ".udec"], ["Gantt chart", "/gantt/", "udgt", ".udgt"]]) {
    for (const width of [390, 820]) {
        test(`${name}, ${width} px: a toolbar keeps its look, and a tap beside a control still hits it`, async ({ browser }) => {
            const { context, component } = await open(browser, path, example, { width });
            const found = await controls(component, prefix);
            expect(found.length).toBeGreaterThan(3);
            for (const control of found) expect(control).toMatchObject({ height: 36, above: true, below: true, beside: true });
            await context.close();
        });
    }

    test(`${name}: with a mouse a click beside a control does nothing`, async ({ browser }) => {
        const { context, component } = await open(browser, path, example, { touch: false, width: 1440 });
        const found = await controls(component, prefix);
        expect(found.length).toBeGreaterThan(3);
        for (const control of found) expect(control).toMatchObject({ height: 36, above: false, below: false });
        await context.close();
    });
}

test("calendar: a real tap above a view's button switches the view, and one in the search field sets the cursor", async ({ browser }) => {
    const { context, page, component } = await open(browser, "/eventcalendar/", ".udec");
    const view = component.locator('.udec-views [aria-pressed="false"]').first();
    await view.scrollIntoViewIfNeeded();
    const pressed = await view.getAttribute("data-tip");
    const box = await view.boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y - 3);
    await expect(component.locator(`.udec-views [data-tip="${pressed}"]`)).toHaveAttribute("aria-pressed", "true");
    const search = component.locator(".udec-search input");
    await search.scrollIntoViewIfNeeded();
    const field = await search.boundingBox();
    await page.touchscreen.tap(field.x + field.width / 2, field.y - 3);
    await expect(search).toBeFocused();
    await context.close();
});

for (const [name, path, prefix] of [["calendar", "/eventcalendar/", "udec"], ["Gantt chart", "/gantt/", "udgt"]]) test(`${name}: between two buttons a tap goes to the nearer one`, async ({ browser }) => {
    const { context, component } = await open(browser, path, `.${prefix}`);
    const nearest = await component.evaluate((root, name) => {
        const narrow = [...root.querySelectorAll(`.${name}-bar .${name}-button`)].filter((e) => e.offsetWidth > 0 && e.offsetWidth < 44);
        const pairs = narrow.slice(1).map((next, i) => [narrow[i], next]).filter(([a, b]) => a.offsetTop === b.offsetTop && b.getBoundingClientRect().x - a.getBoundingClientRect().right <= 8);
        return pairs.map(([a, b]) => {
            a.scrollIntoView({ block: "center" });
            const [left, right] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
            const at = (x) => document.elementFromPoint(x, left.y + left.height / 2);
            return a.contains(at(left.right + 1)) && b.contains(at(right.x - 1));
        });
    }, prefix);
    expect(nearest.length).toBeGreaterThan(0);
    expect(nearest).not.toContain(false);
    await context.close();
});

test("Gantt chart: the fields of the task form are 44 px high on a touch screen", async ({ browser }) => {
    const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    const { chart } = await openWithStore(await context.newPage());
    await chart.getByRole("button", { name: "Add task" }).click();
    const fields = chart.getByRole("dialog").locator("input:not([type=checkbox]), select");
    await expect(fields.first()).toBeVisible();
    const heights = await fields.evaluateAll((all) => all.filter((e) => e.offsetWidth > 0).map((e) => e.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThan(1);
    for (const one of heights) expect(one).toBeGreaterThanOrEqual(44);
    await context.close();
});

for (const [touch, width, height] of [[true, 390, 44], [true, 820, 44], [false, 1440, 36], [false, 390, 36]]) {
    test(`survey, ${touch ? "touch screen" : "mouse"}, ${width} px: fields and the button are ${height} px high`, async ({ browser }) => {
        const { context, component } = await open(browser, "/survey/", ".udsv", { touch, width });
        const heights = await component.locator(".sd-formbox, .sd-navigation__complete-btn, .sd-navigation__next-btn").evaluateAll((all) => all.filter((e) => e.offsetWidth > 0 && !e.querySelector("textarea")).map((e) => e.getBoundingClientRect().height));
        expect(heights.length).toBeGreaterThan(1);
        for (const one of heights) expect(one).toBeCloseTo(height, 0);
        await context.close();
    });
}
