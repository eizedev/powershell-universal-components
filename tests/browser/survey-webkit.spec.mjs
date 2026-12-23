// Temporary: measures in WebKit on Linux why Playwright's click does not get through on a form with
// players (survey.spec.mjs, "frames and videos load from another server with -AllowedUrl"). It checks
// nothing, prints one line "PLAYERS {...}" per page, and goes once the cause is known.
import { stripVTControlCharacters } from "node:util";
import { test } from "@playwright/test";
import { drawingAround, isBuilt, openForm, pictures } from "./survey-page.mjs";

test.skip(({ browserName }) => browserName !== "webkit" || !isBuilt, "measures WebKit only");

const PLAYER = "https://www.youtube.com/embed/abc123";
const allowed = { allowedUrl: ["https://www.youtube.com/"] };
const PICTURE = "https://www.youtube.com/x.png";
const form = (definition) => (page) => openForm(page, definition, { props: allowed });
// the elements without the form and without React
const plain = (...parts) => async (page) => {
    await openForm(page, { elements: [{ type: "text", name: "a" }] });
    await page.evaluate((html) => (document.body.innerHTML = `${html}<button>Finish</button>`), parts.join(""));
};
const frame = `<iframe src="${PLAYER}"></iframe>`;
const video = (address) => `<video src="${address}"></video>`;

const pages = {
    "no form, frame and picture, one address": plain(frame, `<img src="${PLAYER}">`),
    "no form, frame and background, one address": plain(frame, `<div style="height: 50px; background-image: url(${PLAYER})"></div>`),
    "no form, frame and video, one address": plain(frame, video(PLAYER)),
    "no form, video and frame, one address": plain(video(PLAYER), frame),
    "no form, frame and video, two addresses": plain(frame, video(PICTURE)),
    "whole form, one address": form(pictures("https://youtu.be/abc123")),
    "whole form, two addresses": form(pictures(PICTURE, "https://youtu.be/abc123"))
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

for (const [name, open] of Object.entries(pages)) {
    test(`players: ${name}`, async ({ page }) => {
        // Playwright's click waits for a navigation of the page itself; WebKit may call a request one by its kind
        const asked = [];
        page.on("request", (request) => request.url().startsWith("https://www.youtube.com/")
            && asked.push([request.url().split("/").pop(), request.resourceType(), request.isNavigationRequest() ? "navigation" : "", request.frame() === page.mainFrame() ? "of the page" : "of a frame"].join(" ").replace("  ", " ")));
        const seen = { page: name, opened: await within(15000, () => open(page).then(() => "ok")) };
        const button = page.getByRole("button", { name: "Finish" });
        await new Promise((done) => setTimeout(done, 700));
        // asked without Playwright's waiting for a navigation
        seen.drawn = await within(5000, () => page.evaluate(() => new Promise((done) => {
            let count = 0;
            const draw = () => {
                count += 1;
                requestAnimationFrame(draw);
            };
            requestAnimationFrame(draw);
            setTimeout(() => done(count), 1000);
        })));
        seen.drawing = await within(5000, () => drawingAround(button));
        seen.click = await within(6000, () => button.click({ trial: true, timeout: 5000 }));
        seen.asked = asked;
        console.log(`PLAYERS ${JSON.stringify(seen)}`);
    });
}
