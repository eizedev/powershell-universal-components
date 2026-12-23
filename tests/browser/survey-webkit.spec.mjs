// Temporary: measures in WebKit on Linux why Playwright's click does not get through on a form with many
// players (survey.spec.mjs, "frames and videos load from another server with -AllowedUrl"). It checks
// nothing, prints one line "PLAYERS {...}" per page, and goes once the cause is known.
import { stripVTControlCharacters } from "node:util";
import { test } from "@playwright/test";
import { drawingAround, isBuilt, openForm, pictures } from "./survey-page.mjs";

test.skip(({ browserName }) => browserName !== "webkit" || !isBuilt, "measures WebKit only");

const PLAYER = "https://www.youtube.com/embed/abc123";
const allowed = { allowedUrl: ["https://www.youtube.com/"] };
const empty = (route) => route.fulfill({ status: 404, body: "" });
const page200 = (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html><p>player" });
const abort = (route) => route.abort();
const many = (count, make) => Array.from({ length: count }, (_, index) => make(index));

const players = (count) => ({ elements: many(count, (i) => ({ type: "image", name: `p${i}`, imageLink: PLAYER })).concat({ type: "text", name: "last" }) });
const videos = (count) => ({ elements: many(count, (i) => ({ type: "image", name: `v${i}`, contentMode: "video", imageLink: "/own.mp4" })).concat({ type: "text", name: "last" }) });
const cells = (count) => ({ elements: [{ type: "matrixdynamic", name: "rows", rowCount: count, columns: [{ name: "c", cellType: "image", imageLink: PLAYER }] }] });
const form = (definition, props = allowed) => (page) => openForm(page, definition, { props });
// the same elements without the form and without React
const plain = (body) => async (page) => {
    await openForm(page, { elements: [{ type: "text", name: "a" }] });
    await page.evaluate((html) => (document.body.innerHTML = `${html}<button>Finish</button>`), body);
};

// the form of the test that fails, whole and in parts
const LINK = "https://youtu.be/abc123";
const whole = pictures(LINK);
const part = (keep) => form({ elements: whole.elements.filter(keep).concat({ type: "text", name: "last" }) });
const isMatrix = (element) => element.type.startsWith("matrix");
const isDeep = (element) => isMatrix(element) || element.type === "paneldynamic";

const pages = {
    "whole, refused": [form(whole, {}), empty],
    "whole, empty 404": [form(whole), empty],
    "whole, a page": [form(whole), page200],
    "whole, no connection": [form(whole), abort],
    "whole, only fields": [part((e) => !isDeep(e)), empty],
    "whole, only the group": [part((e) => e.type === "paneldynamic"), empty],
    "whole, only matrices": [part(isMatrix), empty],
    "whole, only the matrix with details": [part((e) => e.name === "rows"), empty],
    "whole, no frames": [part((e) => !isDeep(e) && !["image", "player"].includes(e.name)), empty],
    "form, 12 players refused": [form(players(12), {}), empty],
    ...Object.fromEntries([1, 2, 4, 8, 12, 24].map((count) => [`form, ${count} players, empty 404`, [form(players(count)), empty]])),
    "form, 12 players, a page": [form(players(12)), page200],
    "form, 12 players, no connection": [form(players(12)), abort],
    "form, 12 players in a matrix, empty 404": [form(cells(12)), empty],
    "form, 12 videos, empty 404": [form(videos(12)), empty],
    "no form, 12 frames, empty 404": [plain(`<iframe src="${PLAYER}"></iframe>`.repeat(12)), empty],
    "no form, 12 frames, a page": [plain(`<iframe src="${PLAYER}"></iframe>`.repeat(12)), page200],
    "no form, 12 videos, empty 404": [plain('<video controls src="https://www.youtube.com/x.mp4"></video>'.repeat(12)), empty]
};

/** The result of a step, or what stood in its way: a page that hangs answers nothing. */
async function within(ms, run) {
    const start = Date.now();
    let timer;
    const late = new Promise((done) => (timer = setTimeout(done, ms, "no answer")));
    const result = await Promise.race([run().catch((error) => `failed: ${stripVTControlCharacters(error.message).slice(-700)}`), late]);
    clearTimeout(timer);
    return { ms: Date.now() - start, result: result ?? "ok" };
}

for (const [name, [open, answer]] of Object.entries(pages)) {
    test(`players: ${name}`, async ({ page }) => {
        const asked = [];
        // the answer to an address of YouTube is what differs; the rest stays with openForm
        const route = page.route.bind(page);
        page.route = (pattern, handler) => route(pattern, (request) => {
            if (!request.request().url().startsWith("https://www.youtube.com/")) return handler(request);
            asked.push(request.request().url());
            return answer(request);
        });
        const seen = { page: name, opened: await within(15000, () => open(page).then(() => "ok")) };
        const button = page.getByRole("button", { name: "Finish" });
        await new Promise((done) => setTimeout(done, 700));
        seen.drawing = await within(5000, () => drawingAround(button));
        // the pointer alone, without Playwright's waiting for the element
        seen.pointer = await within(5000, async () => {
            const [x, y, width, height] = seen.drawing.result.last ?? [0, 0, 2, 2];
            await page.mouse.move(x + width / 2, y + height / 2);
        });
        seen.click = await within(6000, () => button.click({ trial: true, timeout: 5000 }));
        seen.afterClick = await within(5000, () => drawingAround(button));
        seen.elements = await within(3000, () => page.evaluate(() => ["iframe[src^=http]", "video[src]"].map((what) => document.querySelectorAll(what).length)));
        seen.asked = asked.length;
        console.log(`PLAYERS ${JSON.stringify(seen)}`);
    });
}
