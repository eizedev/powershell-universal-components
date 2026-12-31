// The guided tour on the documentation site, in a real browser: what a reader sees and does. Build the site first
// (see site.spec.mjs).
import { test, expect } from "@playwright/test";
import { collectErrors, openPage } from "./site-page.mjs";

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
