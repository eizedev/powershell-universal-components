// The barcode examples of the built documentation site, as readers see and use them: a scanner reads the picture
// on the page and the saved file, in both themes and on a phone's width.
import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { readCodes } from "./barcode-reader.mjs";
import { collectPageErrors } from "./page-errors.mjs";

const LINK = "https://powershell-universal-components.eize.dev/barcode/";
const example = (page, id) => page.locator(`.psu-example[data-example="${id}"] .udbarcode`);
const device = (page) => example(page, "how-does-a-phone-open-the-page-of-a-device");
const dark = (page) => page.evaluate(() => document.body.setAttribute("data-md-color-scheme", "slate"));

/** Shows another code in the example, with the module's own component. */
async function withProps(page, props) {
    await page.route("**/examples.json*", async (route) => {
        const examples = await (await route.fetch()).json();
        Object.assign(examples["how-does-a-phone-open-the-page-of-a-device"].props, props);
        await route.fulfill({ json: examples });
    });
}

/** Safari on an iPhone has no full screen for an element. In WebKit, requestFullscreen is back after a script deletes it. */
const withoutFullScreen = (page) => page.addInitScript(() => Object.defineProperty(document, "fullscreenEnabled", { value: false }));

for (const [name, width, mode] of [["a wide window", 1280, "light"], ["a phone in the dark theme", 375, "dark"]]) {
    test(`a scanner reads the codes on the page: ${name}`, async ({ browser }) => {
        // a phone has at least two pixels per CSS pixel: without them its thin bars run together
        const page = await browser.newPage({ viewport: { width, height: 800 }, deviceScaleFactor: width < 600 ? 2 : 1 });
        const errors = collectPageErrors(page, test.info());
        await page.goto("/barcode/");
        if (mode === "dark") await dark(page);
        for (const [id, text] of [["how-does-a-phone-open-the-page-of-a-device", LINK], ["how-does-a-hand-scanner-read-a-serial-number", "SRV-WEB01-7Q4K"]]) {
            const picture = example(page, id).getByRole("img");
            await expect(picture).toBeVisible();
            expect(await readCodes(await picture.screenshot())).toEqual([text]);
            // no wider than its place
            expect(await example(page, id).evaluate((el) => el.getBoundingClientRect().right <= el.parentElement.getBoundingClientRect().right + 1)).toBe(true);
        }
        expect(errors).toEqual([]);
        await page.close();
    });
}

test("the buttons of the examples are English in a German browser too", async ({ browser }) => {
    const page = await browser.newPage({ locale: "de-DE" });
    await page.goto("/barcode/");
    await expect(page.locator(".udbarcode").first().getByRole("button")).toHaveCount(2);
    for (const name of ["Save as picture", "Full screen"]) await expect(page.locator(".udbarcode").first().getByRole("button", { name })).toBeVisible();
    await page.close();
});

test("a reader saves the code as PNG and SVG, with the keyboard, and both files read right", async ({ page }) => {
    await page.goto("/barcode/themes/");
    const code = example(page, "how-does-the-code-fit-our-brand");
    const button = code.getByRole("button", { name: "Save as picture" });
    await button.focus();
    await page.keyboard.press("Enter");
    await expect(code.getByRole("menuitem", { name: "PNG" })).toBeFocused();
    const png = page.waitForEvent("download");
    await page.keyboard.press("Enter");
    expect((await png).suggestedFilename()).toBe("barcode.png");
    const file = readFileSync(await (await png).path());
    expect(file.readUInt32BE(16)).toBeGreaterThanOrEqual(1200);
    expect(await readCodes(file)).toEqual(["https://example.com/assets/4711"]);
    await expect(button).toBeFocused();

    await page.keyboard.press("ArrowUp");
    const svg = page.waitForEvent("download");
    await page.keyboard.press("Enter");
    expect((await svg).suggestedFilename()).toBe("barcode.svg");
    // alone in a page without the module's styles
    await page.setContent(readFileSync(await (await svg).path(), "utf8"));
    const picture = page.locator("svg").first();
    await expect(picture.locator("image")).toHaveAttribute("href", /^data:image\//);
    expect(await picture.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(11, 61, 145)");
    expect(await readCodes(await picture.screenshot())).toEqual(["https://example.com/assets/4711"]);
});

test("the code stays black on white in the dark theme, and its frame follows", async ({ page }) => {
    await page.goto("/barcode/");
    const colours = () => device(page).evaluate((el) => [getComputedStyle(el.querySelector("svg")).color, getComputedStyle(el.querySelector("rect")).fill, getComputedStyle(el).backgroundColor]);
    await expect(device(page).getByRole("img")).toBeVisible();
    expect(await colours()).toEqual(["rgb(0, 0, 0)", "rgb(255, 255, 255)", "rgb(255, 255, 255)"]);
    await dark(page);
    await expect.poll(colours).toEqual(["rgb(0, 0, 0)", "rgb(255, 255, 255)", "rgb(31, 31, 31)"]);
});

test("a click gives the script the type and the value", async ({ page }) => {
    await page.goto("/barcode/use/");
    await example(page, "what-happens-on-a-click").getByRole("button", { name: "Ticket INC-1042" }).click();
    const event = page.locator(".psu-event");
    await expect(event).toContainText("-OnClick");
    await expect(event).toContainText('"type": "QRCode"');
    await expect(event).toContainText('"value": "https://example.com/tickets/INC-1042"');
});

test("a code that cannot be drawn says so to the reader, and why in the console", async ({ page }) => {
    const reasons = [];
    // Firefox gives the text of an error only as a value
    page.on("console", async (message) => message.type() === "error" && reasons.push(...await Promise.all(message.args().map((arg) => arg.evaluate((value) => String(value?.message ?? value))))));
    await withProps(page, { codeType: "Code128", value: "Müller" });
    await page.goto("/barcode/");
    await expect(device(page).getByRole("alert")).toHaveText("This code cannot be shown.");
    await expect(device(page).getByRole("button")).toHaveCount(0);
    await expect.poll(() => reasons.join()).toContain("Code128 cannot hold this value");
});

test("a logo from another server is not loaded without -AllowedUrl", async ({ page }) => {
    const asked = [];
    page.on("request", (request) => request.url().startsWith("https://pictures.example/") && asked.push(request.url()));
    await page.route("https://pictures.example/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>' }));
    const logo = "https://pictures.example/logo.svg";
    await withProps(page, { logo, errorCorrection: "High" });
    await page.goto("/barcode/");
    await expect(device(page).getByRole("img")).toBeVisible();
    await expect(device(page).locator("image")).toHaveCount(0);
    expect(asked).toEqual([]);
    await page.unroute("**/examples.json*");
    await withProps(page, { logo, errorCorrection: "High", allowedUrl: ["https://pictures.example/"] });
    await page.reload();
    await expect(device(page).locator("image")).toHaveAttribute("href", logo);
});

test("a logo whose address answers with something else is not written into the file", async ({ page }) => {
    let contentType = "application/json";
    await page.route("**/logo-check", (route) => route.fulfill({ contentType, body: contentType === "application/json" ? '{"secret":1}' : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"/>' }));
    await withProps(page, { logo: "/logo-check", errorCorrection: "High" });
    await page.goto("/barcode/");
    const saveSvg = async () => {
        await device(page).getByRole("button", { name: "Save as picture" }).click();
        await page.getByRole("menuitem", { name: "SVG" }).click();
    };
    await saveSvg();
    await expect(device(page).getByRole("alert")).toHaveText("The picture could not be saved.");
    contentType = "image/svg+xml";
    const file = page.waitForEvent("download");
    await saveSvg();
    expect(readFileSync(await (await file).path(), "utf8")).toContain("data:image/svg+xml;base64,");
});

test("without a full screen, as in Safari on an iPhone, the code fills the browser window", async ({ page }) => {
    await withoutFullScreen(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/barcode/");
    await device(page).getByRole("button", { name: "Full screen", exact: true }).click();
    await expect(device(page)).toHaveAttribute("data-enlarged");
    // the site keeps room for its scrollbar
    const box = await device(page).boundingBox();
    expect(box).toMatchObject({ x: 0, y: 0, height: 844 });
    expect(box.width).toBeGreaterThanOrEqual(375);
    expect((await device(page).getByRole("img").boundingBox()).width).toBeGreaterThan(340);
    await page.keyboard.press("Escape");
    await expect(device(page)).not.toHaveAttribute("data-enlarged");
    await device(page).getByRole("button", { name: "Full screen", exact: true }).click();
    await device(page).getByRole("button", { name: "Exit full screen" }).click();
    await expect(device(page)).not.toHaveAttribute("data-enlarged");
});

test("a code that can no longer be drawn gives the browser window back to the page", async ({ page }) => {
    await withoutFullScreen(page);
    await withProps(page, { options: { version: "10" } });
    await page.goto("/barcode/");
    await device(page).getByRole("button", { name: "Full screen", exact: true }).click();
    await expect(device(page)).toHaveAttribute("data-enlarged");
    // as Set-UDBarcode does it on PSU: through the component's own setState
    await device(page).evaluate((element) => {
        let fiber = element[Object.keys(element).find((key) => key.startsWith("__reactFiber$"))];
        while (!fiber.memoizedProps?.setState) fiber = fiber.return;
        fiber.memoizedProps.setState({ value: "a".repeat(500) });
    });
    await expect(device(page).getByRole("alert")).toBeVisible();
    await expect(device(page)).not.toHaveAttribute("data-enlarged");
});

test("the buttons have room for a finger on a touch screen", async ({ browser, browserName }) => {
    test.skip(browserName === "firefox", "Playwright has no touch screen for Firefox");
    for (const [hasTouch, size] of [[true, 44], [false, 32]]) {
        const page = await browser.newPage({ hasTouch, isMobile: hasTouch });
        await page.goto("/barcode/");
        const { width, height } = await device(page).getByRole("button", { name: "Save as picture" }).boundingBox();
        expect([width, height]).toEqual([size, size]);
        await page.close();
    }
});
