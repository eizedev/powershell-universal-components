// The media components on the documentation site, in a real browser: what a reader sees and does. Build the site first
// (see site.spec.mjs).
import { test, expect } from "@playwright/test";
import { collectErrors, openPage } from "./site-page.mjs";
import { remounted } from "./remount.mjs";

test("Media: the carousel goes on with a button and an arrow key, and its other slides stay out of reach", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/media/carousel/");
    const example = page.locator('[data-example="what-do-our-sites-look-like"]');
    const current = example.locator(".swiper-slide:not([inert]) .udmd-title");
    await expect(current).toHaveText("Berlin");
    await example.getByRole("button", { name: "Stop automatic change" }).click();
    await expect(example.getByRole("button", { name: "Start automatic change" })).toBeVisible();
    const next = example.getByRole("button", { name: "Next slide" });
    await next.click();
    await expect(current).toHaveText("Hamburg");
    // Safari gives a button no focus after a click
    await next.focus();
    await page.keyboard.press("ArrowRight");
    await expect(current).toHaveText("Oslo");
    expect(errors).toEqual([]);
});

test("Media: every dot of a row of cards leads somewhere, and the last one ends the row", async ({ page }) => {
    await openPage(page, "/media/carousel/");
    const example = page.locator('[data-example="how-many-servers-does-each-site-have"]');
    const dots = example.locator(".udmd-dot");
    // the last cards stand side by side, so there are fewer dots than the six cards
    await expect(dots.first()).toBeVisible();
    await expect(dots.nth(5)).toHaveCount(0);
    for (let i = await dots.count() - 1; i >= 0; i -= 1) {
        await dots.nth(i).click();
        await expect(dots.nth(i)).toHaveAttribute("aria-current", "true");
        if (i === await dots.count() - 1) await expect(example.getByRole("button", { name: "Next slide" })).toBeDisabled();
    }
});

// PSU around one example of the media module: set() is another value from the command, setElement() is
// Set-UDElement, state() is Get-UDElement, remount() what PSU does on a theme switch: a new component with the
// props of the command, without what Set-UDElement set. calls counts events.
async function openInPsu(page, path, name, component) {
    await page.addInitScript(() => {
        const topics = new Map();
        window.UniversalDashboard = {
            subscribe: (topic, run) => {
                const token = { topic, run };
                topics.set(topic, [...(topics.get(topic) || []), token]);
                return token;
            },
            unsubscribe: (token) => topics.set(token.topic, topics.get(token.topic).filter((t) => t !== token)),
            publish: (topic, event) => (topics.get(topic) || []).forEach((t) => t.run(topic, event))
        };
    });
    await openPage(page, path);
    const example = page.locator(`[data-example="${name}"]`);
    await example.locator(`.udmd-${component}`).evaluate((root) => {
        let fiber = root[Object.keys(root).find((k) => k.startsWith("__reactFiber$"))];
        while (!fiber.memoizedProps?.setState) fiber = fiber.return;
        const { setState, id, render, ...first } = fiber.memoizedProps;
        const lost = {};
        const outer = fiber.return.memoizedProps;
        const calls = {};
        const counted = (events) => Object.fromEntries(events.map((e) => [e, () => { calls[e] = (calls[e] || 0) + 1; }]));
        window.psu = {
            calls, set: setState, count: (...events) => setState(counted(events)),
            setElement: (state) => { for (const name of Object.keys(state)) lost[name] = first[name]; window.UniversalDashboard.publish(id, { type: "setState", state }); setState(state); },
            state: () => { let answer; window.UniversalDashboard.publish(id, { type: "requestState", callback: (s) => { answer = s; } }); return answer; },
            // late: PSU's Paper draws what stands on it a moment after the component around it
            remount: (late) => {
                const { Component } = outer;
                outer.Component = (props) => Component(props);
                setState({ ...lost, ...(late ? { render: () => null } : {}) });
            },
            draw: () => setState({ render })
        };
    });
    const run = (method, ...args) => page.evaluate(([m, a]) => window.psu[m](...a), [method, args]);
    const psu = async (method, ...args) => {
        if (method !== "remount") return run(method, ...args);
        await remounted(example.locator(`.udmd-${component}`).first(), () => run(method, ...args));
        if (!args[0]) return undefined;
        await page.waitForTimeout(100);
        return run("draw");
    };
    return { example, psu, calls: () => page.evaluate(() => window.psu.calls) };
}

test("Media: Set-UDElement moves a carousel each time, and a remount keeps the slide and the stop without an event", async ({ page }) => {
    const { example, psu, calls } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const at = async () => (await psu("state")).index;
    const pause = example.getByRole("button", { name: "Stop automatic change" });
    await pause.click();
    for (let i = 0; i < 2; i += 1) {
        await psu("setElement", { index: 1 });
        await expect.poll(at).toBe(1);
        await example.getByRole("button", { name: "Next slide" }).click();
        await expect.poll(at).toBe(2);
        await expect(example.locator("[aria-live=polite]")).toContainText("Slide 3 of 3");
    }
    await psu("count", "onChange");
    for (const late of [false, true]) {
        await psu("remount", late);
        await expect(example.locator(".swiper-slide:not([inert]) .udmd-title")).toHaveText("Oslo");
        await expect.poll(at).toBe(2);
        await expect(example.getByRole("button", { name: "Start automatic change" })).toBeVisible();
    }
    expect(await calls()).toEqual({});
});

test("Media: dragging in a table or a part with the class for it does not page", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "how-many-servers-does-each-site-have", "carousel");
    const drag = async (target) => {
        const box = await target.boundingBox();
        await page.mouse.move(box.x + box.width - 5, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.move(box.x - 200, box.y + box.height / 2, { steps: 8 });
        await page.mouse.up();
    };
    const content = example.locator(".udmd-content").first();
    await content.evaluate((el) => el.insertAdjacentHTML("beforeend", "<table id='in-slide' style='width:100%'><tbody><tr><td>Team Linux</td></tr></tbody></table><div class='swiper-no-swiping'>Map</div>"));
    await example.scrollIntoViewIfNeeded();
    for (const part of ["#in-slide td", ".swiper-no-swiping"]) {
        await drag(content.locator(part));
        await page.waitForTimeout(500);
        expect((await psu("state")).index, part).toBe(0);
    }
    await drag(content.locator(".udmd-number"));
    await expect.poll(async () => (await psu("state")).index).toBeGreaterThan(0);
});

test("Media: a comparison and a video in a slide that can be clicked keep the mouse and the click", async ({ page }) => {
    const { example, psu, calls } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const image = await example.locator("img.udmd-image").first().getAttribute("src");
    const film = "data:video/mp4;base64,AAAA";
    await psu("count", "onClick");
    await psu("set", { autoPlay: 0, index: 0, slides: [
        { title: "Compare", content: [{ type: "ud-image-compare", id: "compare-in-slide", before: image, after: image, noCard: true }] },
        { title: "Film", content: [{ type: "ud-media-video", id: "film-in-slide", source: film }] }
    ] });
    const side = await example.locator(".swiper-slide-active .udmd-slider").boundingBox();
    await page.mouse.move(side.x + side.width / 2, side.y + side.height / 2);
    await page.mouse.down();
    await page.mouse.move(side.x + side.width / 5, side.y + side.height / 2, { steps: 8 });
    await page.mouse.up();
    await expect(example.getByRole("slider").first()).toHaveAttribute("aria-valuenow", /^(1\d|2\d)/);
    await page.waitForTimeout(500);
    expect((await psu("state")).index).toBe(0);
    await psu("setElement", { index: 1 });
    await expect.poll(async () => (await psu("state")).index).toBe(1);
    await example.locator(".swiper-slide-active .udmd-video").click({ position: { x: 20, y: 20 } });
    expect((await calls()).onClick).toBeUndefined();
    await example.locator(".swiper-slide-active .udmd-title").click();
    await expect.poll(async () => (await calls()).onClick).toBe(1);
});

test("Media: slides that change by themselves wait for a finger on a part that does not page", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    await psu("set", { autoPlay: 60, index: 0 });
    await example.locator(".swiper-slide-active .udmd-slide").evaluate((el) => el.insertAdjacentHTML("beforeend", "<div class='swiper-no-swiping'>Map</div>"));
    const map = example.locator(".swiper-no-swiping");
    const finger = (type) => map.dispatchEvent(type, { pointerType: "touch", pointerId: 7, isPrimary: true, bubbles: true });
    await finger("pointerdown");
    await psu("set", { autoPlay: 1 });
    const { index } = await psu("state");
    await page.waitForTimeout(1800);
    expect((await psu("state")).index).toBe(index);
    await finger("pointerup");
    await expect.poll(async () => (await psu("state")).index).not.toBe(index);
});

test("Media: a select box in a slide gets the press of the mouse it opens on, and keeps the arrow keys", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "how-many-servers-does-each-site-have", "carousel");
    await example.locator(".udmd-content").first().evaluate((el) => {
        // the elements of PSU's New-UDSelect (MUI)
        el.insertAdjacentHTML("beforeend", "<div class='MuiInputBase-root'><div id='select-in-slide' role='combobox' tabindex='0'>Berlin</div></div>");
        el.querySelector("#select-in-slide").addEventListener("mousedown", (event) => { event.target.dataset.pressed = "true"; });
    });
    await page.locator("#select-in-slide").click();
    await expect(page.locator("#select-in-slide")).toHaveAttribute("data-pressed", "true");
    await page.locator("#select-in-slide").press("ArrowRight");
    await page.waitForTimeout(500);
    expect((await psu("state")).index).toBe(0);
});

test("Media: a number keeps what Set-UDElement set through a remount, and a new value from the command wins", async ({ page }) => {
    const { psu } = await openInPsu(page, "/media/numbers/", "what-did-the-servers-cost-in-december", "number");
    const value = async () => (await psu("state")).value;
    await psu("setElement", { value: 28 });
    await expect.poll(value).toBe(28);
    for (const late of [false, true]) {
        await psu("remount", late);
        await expect.poll(value).toBe(28);
    }
    await psu("setElement", { value: 7 });
    await expect.poll(value).toBe(7);
    await psu("remount");
    await expect.poll(value).toBe(7);
    await psu("set", { value: 99 });
    await expect.poll(value).toBe(99);
});

test("Media: the small pictures follow the keyboard, and the row stays whole", async ({ page, browserName }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    const { example, psu } = await openInPsu(page, "/media/carousel/", "where-is-the-picture-i-look-for", "carousel");
    const small = example.locator(".udmd-thumbnail button");
    await small.first().focus();
    // Safari goes to buttons with Option and Tab
    for (let i = 1; i < await small.count(); i += 1) await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
    await expect(small.last()).toBeFocused();
    // pictures further up that load late push the row down, and WebKit does not make up for it: bring the page back
    // to the row. That does not move the row itself, so the last picture is in view only when the row followed
    const row = example.locator(".udmd-thumbnails");
    await expect(async () => {
        await row.scrollIntoViewIfNeeded();
        await expect(small.last()).toBeInViewport({ ratio: 0.9, timeout: 1000 });
    }).toPass({ timeout: 10000 });
    expect(await row.evaluate((e) => e.scrollLeft)).toBe(0);
    // another size of the window leaves it in view, though the row belongs to the first slide; with a fixed height
    // the carousel and the row take the new size in another order
    for (const [height, ...widths] of [[undefined, 360], ["300px", 844, 320]]) {
        await psu("set", { height });
        for (const width of widths) {
            await page.setViewportSize({ width, height: 800 });
            await page.waitForTimeout(500);
            await row.scrollIntoViewIfNeeded();
            await expect(small.last(), `${width} pixels wide, height ${height}`).toBeInViewport({ ratio: 0.9 });
        }
    }
    await page.keyboard.press("Enter");
    await expect(small.last()).toHaveAttribute("aria-current", "true");
});

test("Media: slides that change by themselves wait for the mouse, and stand still for less motion", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const at = async () => (await psu("state")).index;
    await page.mouse.move(0, 0);
    await psu("set", { autoPlay: 0.6 });
    await expect.poll(at).toBeGreaterThan(0);
    // over the controls, not only over a slide
    await example.getByRole("button", { name: "Next slide" }).hover();
    const held = await at();
    await expect(example.locator("p[aria-live]")).toHaveAttribute("aria-live", "polite");
    await page.waitForTimeout(1500);
    expect(await at()).toBe(held);
    await page.mouse.move(0, 0);
    await expect.poll(at).not.toBe(held);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(example.getByRole("button", { name: /automatic change/ })).toHaveCount(0);
});

test("Media: the line between two pictures goes back to the same place each time, and stays through a remount", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/pictures/", "what-did-the-weekend-change-in-the-server-room", "compare");
    const at = async () => (await psu("state")).position;
    const line = example.getByRole("slider");
    for (let i = 0; i < 2; i += 1) {
        await psu("setElement", { position: 80 });
        await expect.poll(at).toBe(80);
        await line.focus();
        await page.keyboard.press("ArrowRight");
        await expect.poll(at).toBeGreaterThan(80);
    }
    // drawn anew with the same values, as New-UDDynamic does
    const left = await at();
    await psu("set", {});
    await page.waitForTimeout(200);
    expect(await at()).toBe(left);
    const moved = await at();
    for (const late of [false, true]) {
        await psu("remount", late);
        await page.waitForTimeout(300);
        await expect.poll(async () => Math.round(Number(await line.getAttribute("aria-valuenow")))).toBe(moved);
        expect(await at()).toBe(moved);
    }
});

test("Media: a film goes on after a remount without a second -OnPlay, and a stopped one stays stopped", async ({ page }) => {
    const { example, psu, calls } = await openInPsu(page, "/media/video/", "what-is-in-the-server-room", "video");
    const film = example.locator("video");
    const playing = async () => [(await psu("state")).playing, !(await film.evaluate((v) => v.paused))];
    await psu("count", "onPlay", "onPause");
    await psu("set", { muted: true, loop: true });
    // moved ahead before the first start: the place stays, and nothing counts as stopped by the reader
    await film.evaluate((v) => new Promise((done) => { v.addEventListener("timeupdate", done, { once: true }); v.currentTime = 1; }));
    await psu("remount");
    await expect.poll(() => film.evaluate((v) => Math.round(v.currentTime))).toBe(1);
    await psu("set", { autoPlay: true });
    await psu("remount");
    await expect.poll(playing).toEqual([true, true]);
    expect(await calls()).toEqual({ onPlay: 1 });
    await psu("set", { autoPlay: false });
    for (let i = 0; i < 2; i += 1) {
        await psu("remount");
        await expect.poll(playing).toEqual([true, true]);
    }
    expect(await calls()).toEqual({ onPlay: 1 });
    await film.evaluate((v) => v.pause());
    await expect.poll(playing).toEqual([false, false]);
    await psu("set", { autoPlay: true });
    await film.evaluate((v) => v.pause());
    await psu("remount");
    await page.waitForTimeout(800);
    expect(await playing()).toEqual([false, false]);
});

test("Media: a number sends its click, and a long one fits a narrow card", async ({ page }) => {
    await openPage(page, "/media/");
    await page.locator('[data-example="how-are-the-servers-doing-today"] button.udmd-clickable').first().click();
    await expect(page.locator(".psu-event")).toContainText("-OnClick");
    await openPage(page, "/media/numbers/");
    const value = page.locator('[data-example="what-did-the-servers-cost-in-december"] .udmd-value');
    await page.setViewportSize({ width: 320, height: 700 });
    const overflow = () => value.evaluate((el) => el.firstElementChild.getBoundingClientRect().width - el.getBoundingClientRect().width);
    await expect.poll(overflow).toBeLessThanOrEqual(0);
});

test("Media: a picture opens in full size, and Escape gives the focus back; the arrow keys move the line between two", async ({ page }) => {
    await openPage(page, "/media/pictures/");
    const tile = page.locator('[data-example="which-pictures-do-we-have-of-each-site"]').getByRole("button", { name: "Enlarge: Hamburg" });
    await tile.focus();
    await page.keyboard.press("Enter");
    await expect(page.locator(".yarl__portal_open")).toBeVisible();
    await expect(page.locator(".yarl__counter")).toHaveText("2 / 6");
    await page.keyboard.press("Escape");
    await expect(page.locator(".yarl__portal")).toHaveCount(0);
    await expect(tile).toBeFocused();
    const line = page.locator('[data-example="what-did-the-weekend-change-in-the-server-room"]').getByRole("slider", { name: "Line between the pictures" });
    await line.focus();
    const before = Number(await line.getAttribute("aria-valuenow"));
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => Number(await line.getAttribute("aria-valuenow"))).toBeGreaterThan(before);
});

const box = (locator) => locator.evaluate((el) => { const range = document.createRange(); range.selectNodeContents(el); const { left, right, top, bottom } = range.getBoundingClientRect(); return { left, right, top, bottom }; });

test("Media: two missing pictures and long labels each stay in their half on a phone", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const { example, psu } = await openInPsu(page, "/media/pictures/", "what-did-the-weekend-change-in-the-server-room", "compare");
    for (const [vertical, start, end] of [[false, "left", "right"], [true, "top", "bottom"]]) {
        const label = vertical ? "Label" : "A label with more words than half of the picture has room for";
        await psu("set", { vertical, before: "javascript:0", after: "javascript:0", beforeLabel: label, afterLabel: label });
        await expect(example.locator(".udmd-side .udmd-missing svg")).toHaveCount(2);
        await expect.poll(() => example.locator(".udmd-slider-vertical").count()).toBe(vertical ? 1 : 0);
        const slider = await example.locator(".udmd-slider").boundingBox();
        const middle = vertical ? slider.y + slider.height / 2 : slider.x + slider.width / 2;
        for (const part of [".udmd-side-label", ".udmd-missing"]) {
            const side = (name) => box(example.locator(`.udmd-side:has(.udmd-side-${name}) ${part}`));
            expect((await side("before"))[end], `${part}, vertical ${vertical}`).toBeLessThanOrEqual(middle);
            expect((await side("after"))[start], `${part}, vertical ${vertical}`).toBeGreaterThanOrEqual(middle);
        }
    }
});

test("Media: the text of a slide covers neither the components below its picture nor itself, and the arrows stand at its sides", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const image = await example.locator("img.udmd-image").first().getAttribute("src");
    const slide = { image, alt: "Berlin", title: "Berlin", text: "The main data center.", content: [{ type: "ud-number", id: "in-slide", value: 42, label: "Servers" }] };
    for (const height of [undefined, "360px"]) {
        await psu("set", { controls: "over", height, slides: [slide, slide] });
        const number = example.locator(".swiper-slide-active .udmd-number");
        await expect(number).toBeVisible();
        const caption = example.locator(".swiper-slide-active .udmd-caption").first();
        await expect.poll(async () => (await number.boundingBox()).y - (await caption.boundingBox()).y - (await caption.boundingBox()).height).toBeGreaterThanOrEqual(0);
    }
    const middle = async (locator) => { const { y, height } = await locator.boundingBox(); return y + height / 2; };
    // longer than the picture is high: the slide grows, and nothing is cut off at the top
    await psu("set", { height: undefined, slides: [{ ...slide, content: undefined, text: "One sentence about the data center. ".repeat(140) }, slide] });
    const stage = await example.locator(".udmd-stage").boundingBox();
    const title = await box(example.locator(".swiper-slide-active .udmd-title").first());
    expect(title.top).toBeGreaterThanOrEqual(stage.y);
    // on a phone the text stands below the picture, and the arrows stay on the picture
    const next = example.getByRole("button", { name: "Next slide" });
    for (const [width, height, shown] of [[1280, undefined, slide], [390, undefined, slide], [1280, "360px", slide], [390, "360px", slide], [390, "360px", { image }]]) {
        await page.setViewportSize({ width, height: 900 });
        await psu("set", { height, slides: [shown, shown] });
        await expect.poll(async () => Math.abs(await middle(next) - await middle(example.locator(".swiper-slide-active img.udmd-image")))).toBeLessThan(2);
    }
    // cards stand side by side: nothing lies over them
    await psu("set", { carouselType: "cards" });
    await expect(example.locator(".udmd-controls-below")).toHaveCount(1);
});

test("Media: a slide that can be clicked shows it with -ShowClickHint, with and without a title", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const image = await example.locator("img.udmd-image").first().getAttribute("src");
    const content = [{ type: "ud-number", id: "in-slide", value: 42, label: "Servers" }];
    const kinds = [{ image, title: "Berlin" }, { image, text: "The main data center." }, { image, href: "/x", linkText: "Open" }, { image }, { content }];
    const marks = ".swiper-slide-active .udmd-slide :is(.udmd-title, .udmd-text, .udmd-mark) > svg";
    await psu("set", { autoPlay: 0, index: 0, slides: [{ image, title: "Berlin" }] });
    await expect(example.locator(marks)).toHaveCount(0);
    await psu("count", "onClick");
    await expect(example.locator(".swiper-slide-active.udmd-clickable")).toHaveCount(1);
    await expect(example.locator(marks)).toHaveCount(0);
    await psu("set", { showClickHint: true });
    for (const slide of kinds) {
        await psu("set", { slides: [slide] });
        const mark = example.locator(marks);
        await expect(mark).toHaveCount(1);
        await mark.scrollIntoViewIfNeeded();
        // nothing lies over it
        await expect.poll(() => mark.evaluate((el) => { const { x, y, width, height } = el.getBoundingClientRect(); return el.parentElement.contains(document.elementFromPoint(x + width / 2, y + height / 2)); }), JSON.stringify(Object.keys(slide))).toBe(true);
    }
});

test("Media: in a carousel within a carousel, the mouse and the arrow keys turn the inner one", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const inner = { type: "ud-carousel", id: "inner", noCard: true, slides: ["One", "Two", "Three"].map((title) => ({ title, text: "A slide of the inner carousel" })) };
    await psu("set", { autoPlay: 0, index: 0, slides: [{ content: [inner] }, { title: "Second" }] });
    const active = example.locator("#inner .swiper-slide-active");
    await expect(active).toContainText("One");
    await active.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await active.boundingBox();
    await page.mouse.move(x + width * 0.8, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width * 0.2, y + height / 2, { steps: 10 });
    await page.mouse.up();
    await expect(active).toContainText("Two");
    await example.locator("#inner .udmd-previous").focus();
    await page.keyboard.press("ArrowRight");
    await expect(active).toContainText("Three");
    expect((await psu("state")).index).toBe(0);
});

test("Media: a carousel within a carousel looks the same whatever the outer one is set to", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const image = await example.locator(".udmd-image").first().getAttribute("src");
    const inner = { type: "ud-carousel", id: "inner", card: true, slides: [{ image, title: "One", text: "With a picture" }, { title: "Two", text: "Without one" }] };
    const compare = { type: "ud-image-compare", id: "compare", card: false, before: image, after: image };
    const plain = { autoPlay: 0, index: 0, card: true, carouselType: "slides", controls: "below", height: undefined, fullWidth: false, style: { "--udmd-gutter": "60px" } };
    const look = () => example.locator("#inner .udmd-stage").evaluate((stage) => [stage, ...stage.querySelectorAll(".swiper *, .udmd-controls, .udmd-controls *"), ...document.querySelectorAll("#compare .udmd-slider")].map((el) => {
        const css = getComputedStyle(el);
        return `${el.className?.baseVal ?? el.className}: ${["position", "display", "padding", "min-height", "max-height", "aspect-ratio", "overflow", "pointer-events", "border-width", "border-radius", "flex", "align-self", "grid-area", "background-color", "color"].map((name) => css.getPropertyValue(name)).join(" | ")}`;
    }));
    // the inner one as wide each time: from 600 pixels on, its text stands on the picture
    for (const width of ["640px", "300px"]) {
        const slides = [{ content: [{ ...inner, style: { width } }, { ...compare, style: { width } }] }, { image, title: "Second" }];
        await psu("set", { ...plain, slides });
        await expect(example.locator("#inner")).toHaveCSS("width", width);
        const alone = await look();
        for (const carouselType of ["slides", "thumbnails", "cards", "coverflow", "stack"]) {
            for (const outer of [{ controls: "over", height: "600px" }, { controls: "none", autoPlay: 60 }, { card: false, fullWidth: true }, { effect: "fade" }, { effect: "flip" }, { height: "300px" }]) {
                await psu("set", { ...plain, slides, effect: "slide", carouselType, ...outer });
                await expect.poll(look, `${width} ${carouselType} ${JSON.stringify(outer)}`).toEqual(alone);
            }
        }
    }
    // a slide a click does something with
    await psu("set", { ...plain, slides: [{ content: [{ ...inner, style: { width: "300px" } }] }, { image, title: "Second" }] });
    await expect(example.locator("#inner")).toHaveCSS("width", "300px");
    const before = await look();
    await psu("count", "onClick");
    const button = example.locator(".udmd-stage").first().locator("> .swiper > .swiper-wrapper > .swiper-slide > .udmd-sr").first();
    await expect(button).toBeAttached();
    await page.keyboard.press("Tab");
    await button.focus();
    expect(await look()).toEqual(before);
    await expect(example.locator("#inner .udmd-slide").first()).toHaveCSS("outline-style", "none");
    // the arrows of the outer one follow its own pictures
    await psu("set", { ...plain, controls: "over" });
    const outer = example.locator(".udmd-stage").first();
    const own = outer.locator("> .swiper > .swiper-wrapper > .swiper-slide > .udmd-slide > .udmd-picture > .udmd-image");
    await expect.poll(async () => parseFloat(await outer.locator("> .udmd-controls").evaluate((el) => el.style.getPropertyValue("--udmd-picture-height"))) - await own.evaluate((el) => el.offsetHeight)).toBe(0);
});

test("Media: dragging the row of small pictures never turns a carousel around it", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    for (const count of [3, 14]) {
        const slides = Array.from({ length: count }, (_, i) => ({ title: `Slide ${i + 1}` }));
        await psu("set", { autoPlay: 0, index: 0, slides: [{ content: [{ type: "ud-carousel", id: `inner-${count}`, carouselType: "thumbnails", card: false, slides }] }, { title: "Second" }] });
        const row = example.locator(`#inner-${count} .udmd-thumbnails`);
        await expect(row).toBeVisible();
        await row.scrollIntoViewIfNeeded();
        const { x, y, width, height } = await row.boundingBox();
        await page.mouse.move(x + width * 0.6, y + height / 2);
        await page.mouse.down();
        await page.mouse.move(x + width * 0.1, y + height / 2, { steps: 10 });
        await page.mouse.up();
        await page.waitForTimeout(500);
        expect((await psu("state")).index).toBe(0);
        if (count > 3) expect(await row.evaluate((el) => el.swiper.translate)).toBeLessThan(0);
    }
});

test("Media: on a phone, all tools of the full size and the title stand on the screen", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/pictures/", "which-pictures-do-we-have-of-each-site", "gallery");
    const [toolbar, title] = [page.locator(".udmd-lightbox .yarl__toolbar"), page.locator(".udmd-lightbox .yarl__slide_title").first()];
    const all = ["zoom", "fullscreen", "counter", "thumbnails", "slideshow", "download", "rotate", "captions"];
    for (const [width, tools] of [[390, all], [390, ["zoom", "fullscreen", "download"]], [320, ["zoom", "fullscreen", "download"]], [320, []]]) {
        await page.setViewportSize({ width, height: 844 });
        await psu("set", { tools });
        await example.locator("button.udmd-tile-button").first().click();
        await expect(title).toBeVisible();
        // the one that closes, two for zoom, none for the counter
        await expect(toolbar.getByRole("button")).toHaveCount(1 + tools.reduce((sum, tool) => sum + (tool === "zoom" ? 2 : tool === "counter" ? 0 : 1), 0));
        for (const button of await toolbar.getByRole("button").all()) {
            const box = await button.boundingBox();
            expect(box.x).toBeGreaterThanOrEqual(0);
            expect(box.x + box.width).toBeLessThanOrEqual(width);
        }
        // whole, and right below the tools
        expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        const gap = async () => { const [bar, text] = [await toolbar.boundingBox(), await title.boundingBox()]; return text.y - bar.y - bar.height; };
        await expect.poll(gap).toBeGreaterThanOrEqual(-1);
        expect(await gap()).toBeLessThan(20);
        await page.keyboard.press("Escape");
        await expect(toolbar).toHaveCount(0);
    }
});

test("Media: a button on the picture stays readable under the mouse", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    await psu("set", { controls: "over", autoPlay: 60 });
    for (const name of ["Next slide", "Stop automatic change"]) {
        const button = example.getByRole("button", { name });
        await button.hover();
        await page.waitForTimeout(300);
        const light = await button.evaluate((el) => {
            const context = document.createElement("canvas").getContext("2d");
            return ["color", "backgroundColor"].map((key) => {
                context.fillStyle = getComputedStyle(el)[key];
                context.fillRect(0, 0, 1, 1);
                return context.getImageData(0, 0, 1, 1).data[1];
            });
        });
        expect(light[0] - light[1], name).toBeGreaterThan(120);
    }
});

test("Media: the pause button goes with -NoPauseButton, and the slides still change", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "what-do-our-sites-look-like", "carousel");
    const pause = example.getByRole("button", { name: "Stop automatic change" });
    await psu("set", { controls: "none" });
    await expect(pause).toHaveCount(1);
    await psu("set", { noPauseButton: true, autoPlay: 1 });
    await expect(pause).toHaveCount(0);
    await expect(example.locator(".udmd-controls")).toHaveCount(0);
    await expect.poll(async () => (await psu("state")).index, { timeout: 5000 }).toBeGreaterThan(0);
});

test("Media: every effect shows the whole next slide, and the wheel turns the slides up to the last one", async ({ page, browserName }) => {
    const { example, psu } = await openInPsu(page, "/media/carousel/", "which-effect-suits-a-start-page", "carousel");
    const active = example.locator(".swiper-slide-active");
    for (const effect of ["fade", "flip"]) {
        await psu("setElement", { index: 0 });
        await expect.poll(async () => (await psu("state")).index).toBe(0);
        // a carousel takes its effect when it is drawn
        await psu("set", { effect, duration: 50 });
        await psu("remount");
        await expect(example.locator(`.swiper-${effect}`)).toHaveCount(1);
        await expect(active).toContainText("Oslo");
        await example.getByRole("button", { name: "Next slide" }).click();
        await expect(active).toContainText("Madrid");
        // nothing of the slide before lies over it
        await expect.poll(() => active.evaluate((el) => { const { x, y, width, height } = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(x + width / 2, y + height / 2)); }), effect).toBe(true);
    }
    // Playwright's WebKit sends no wheel to a page
    if (browserName === "webkit") return;
    await psu("setElement", { index: 0 });
    await expect.poll(async () => (await psu("state")).index).toBe(0);
    await psu("set", { effect: "slide", mouseWheel: true });
    await psu("remount");
    await active.scrollIntoViewIfNeeded();
    await active.hover();
    const before = await page.evaluate(() => window.scrollY);
    // Swiper counts no turn of the wheel in its first 60 milliseconds, and another one only after a pause
    await page.waitForTimeout(100);
    await page.mouse.wheel(0, 120);
    await expect.poll(async () => (await psu("state")).index).toBe(1);
    await page.waitForTimeout(700);
    await page.mouse.wheel(0, 120);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(before);
    // a part of a slide that scrolls comes first
    await psu("setElement", { index: 0 });
    await expect.poll(async () => (await psu("state")).index).toBe(0);
    await active.scrollIntoViewIfNeeded();
    await active.evaluate((el) => {
        const list = document.createElement("div");
        list.id = "long-list";
        list.style.cssText = "position:absolute;inset:20px;overflow:auto;z-index:9";
        list.innerHTML = '<div style="height:2000px">A long list</div>';
        el.append(list);
    });
    await page.locator("#long-list").hover();
    await page.waitForTimeout(700);
    await page.mouse.wheel(0, 120);
    await expect.poll(() => page.locator("#long-list").evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    expect((await psu("state")).index).toBe(0);
    // also sideways, such as a wide table
    await page.locator("#long-list").evaluate((el) => { el.scrollTop = 0; el.innerHTML = '<div style="width:4000px;height:20px">A wide table</div>'; });
    await page.mouse.wheel(120, 0);
    await expect.poll(() => page.locator("#long-list").evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
    // and with Shift, which turns a wheel sideways; Playwright's wheel scrolls nothing with it, on no page
    await page.locator("#long-list").evaluate((el) => {
        el.scrollLeft = 0;
        window.addEventListener("wheel", (e) => setTimeout(() => { window.wheel = { shift: e.shiftKey, prevented: e.defaultPrevented }; }), { capture: true, once: true });
    });
    await page.waitForTimeout(700);
    await page.keyboard.down("Shift");
    await page.mouse.wheel(0, 120);
    await page.keyboard.up("Shift");
    await expect.poll(() => page.evaluate(() => window.wheel)).toEqual({ shift: true, prevented: false });
    await page.waitForTimeout(500);
    expect((await psu("state")).index).toBe(0);
});

test("Media: -FullWidth reaches from edge to edge of the page and stays in it", async ({ page }) => {
    for (const [path, name, component] of [["/media/carousel/", "what-do-our-sites-look-like", "carousel"], ["/media/pictures/", "what-did-the-weekend-change-in-the-server-room", "compare"], ["/media/pictures/", "which-pictures-do-we-have-of-each-site", "gallery"]]) {
        const { example, psu } = await openInPsu(page, path, name, component);
        const root = example.locator(".udmd").first();
        const edges = () => root.evaluate((el) => {
            const [a, b] = [el.getBoundingClientRect(), el.closest("main").getBoundingClientRect()];
            return [Math.round(a.left - b.left), Math.round(b.right - a.right)];
        });
        const inside = (await edges())[0];
        expect(inside).toBeGreaterThan(0);
        await psu("set", { fullWidth: true });
        await expect.poll(edges).toEqual([0, 0]);
        await page.setViewportSize({ width: 700, height: 800 });
        await expect.poll(edges).toEqual([0, 0]);
        await page.setViewportSize({ width: 1280, height: 800 });
        await psu("set", { fullWidth: false });
        await expect.poll(async () => (await edges())[0]).toBe(inside);
    }
});

test("Media: a gallery in columns or masonry shows whole pictures, and its texts can be hidden in full size", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/pictures/", "which-pictures-do-we-have-of-each-site", "gallery");
    const pictures = example.locator(".udmd-tile-button img");
    for (const layout of ["masonry", "columns"]) {
        await psu("set", { layout, tools: ["captions"] });
        await expect(example.locator(`.react-photo-album--${layout}`)).toBeVisible();
        await expect.poll(() => pictures.count()).toBeGreaterThan(3);
        await expect.poll(() => pictures.evaluateAll((all) => all.every((img) => img.naturalWidth && Math.abs(img.clientWidth / img.clientHeight - img.naturalWidth / img.naturalHeight) < 0.05))).toBe(true);
    }
    await pictures.first().click();
    const box = page.locator(".udmd-lightbox");
    const caption = box.locator(".yarl__slide_title").first();
    await expect(caption).toBeVisible();
    await box.getByRole("button", { name: "Hide the texts" }).click();
    await expect(caption).toBeHidden();
});

test("Media: with -AllowedUrl, pictures and films ask no other server", async ({ page }) => {
    const asked = [];
    await page.route("https://other.example/**", (route) => { asked.push(route.request().url()); return route.abort(); });
    const gallery = await openInPsu(page, "/media/pictures/", "which-pictures-do-we-have-of-each-site", "gallery");
    // base64 text with line breaks, as PowerShell can write it, is one address
    const drawing = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="#08c"/></svg>').toString("base64").replace(/.{40}/g, "$&\r\n");
    const images = ["/a.png\nhttps://other.example/b.png", "https://other.example/c.png", "", `data:image/svg+xml;base64,${drawing}`].map((image) => ({ image, alt: "x" }));
    for (const layout of ["squares", "rows", "columns", "masonry"]) {
        await gallery.psu("set", { layout, allowedUrl: [], images });
        await expect(gallery.example.locator("img")).toHaveCount(1);
        await expect.poll(() => gallery.example.locator("img").evaluate((img) => img.naturalWidth), layout).toBe(300);
    }
    const video = await openInPsu(page, "/media/video/", "what-is-in-the-server-room", "video");
    const list = Buffer.from("#EXTM3U\n#EXT-X-TARGETDURATION:4\n#EXTINF:4,\nhttps://other.example/a.ts\n#EXT-X-ENDLIST\n").toString("base64");
    for (const type of ["video/mp4", "image/png"]) {
        await video.psu("set", { allowedUrl: [], autoPlay: true, source: `data:${type};base64,${list}` });
        await expect(video.example.locator("video")).toHaveCount(0);
        await expect(video.example.getByRole("status")).toBeVisible();
    }
    expect(asked).toEqual([]);
});

test("Media: a picture in full size offers the tools of -Tools, and full screen ends with it", async ({ page, browserName }) => {
    const { example, psu } = await openInPsu(page, "/media/pictures/", "which-pictures-do-we-have-of-each-site", "gallery");
    const box = page.locator(".udmd-lightbox");
    const button = (name) => box.getByRole("button", { name, exact: true });
    const open = () => example.locator(".udmd-tile-button").first().click();
    await open();
    await expect(button("Zoom in")).toHaveCount(1);
    await expect(button("Download")).toHaveCount(0);
    // the browsers of the tests do not all allow it
    if (browserName === "chromium") {
        await button("Full screen").click();
        await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true);
    }
    await button("Close").click();
    await expect(box).toHaveCount(0);
    expect(await page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false);
    await psu("set", { tools: ["slideshow", "download", "rotate"], interval: 1 });
    await open();
    await expect(button("Zoom in")).toHaveCount(0);
    await button("Rotate right").click();
    const [file] = await Promise.all([page.waitForEvent("download"), button("Download").click()]);
    expect(file.suggestedFilename()).toBe("berlin.svg");
    await button("Start slideshow").click();
    await expect.poll(async () => (await psu("state")).index, { timeout: 5000 }).toBeGreaterThan(0);
    await button("Close").click();
    // another server shows its picture, but does not permit saving it
    const drawing = '<svg xmlns="http://www.w3.org/2000/svg" width="30" height="20"/>';
    await page.route("https://other.example/**", (route) => route.fulfill({ contentType: "image/svg+xml", body: drawing, headers: { "access-control-allow-origin": "https://nobody.example", "content-disposition": "attachment; filename=setup.exe" } }));
    const saved = [];
    page.on("download", (download) => saved.push(download.suggestedFilename()));
    await psu("set", { images: [{ image: "https://other.example/a.svg", alt: "A" }, { image: "http:", alt: "B" }] });
    await open();
    await button("Download").click();
    await expect(box.getByRole("status").filter({ hasText: "could not be saved" })).toBeVisible();
    expect(saved).toEqual([]);
    await button("Close").click();
    await expect(box).toHaveCount(0);
    await psu("set", { tools: [] });
    await open();
    await expect(box.getByRole("button")).toHaveText(["", "", ""]);
});

test("Media: with -HandleOnly a click beside the line leaves it, and with -MoveOnHover it follows the mouse", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/pictures/", "what-did-the-weekend-change-in-the-server-room", "compare");
    const slider = example.locator(".udmd-slider");
    await slider.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await slider.boundingBox();
    const at = async () => (await psu("state")).position;
    // the library listens with the new settings only after the page is drawn with them, which the label shows
    let turn = 0;
    const set = async (props) => {
        const beforeLabel = `Before ${turn += 1}`;
        await psu("set", { ...props, beforeLabel });
        await expect(example.getByText(beforeLabel, { exact: true })).toBeAttached();
        await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
    };
    await set({ handleOnly: true });
    await page.mouse.click(x + width * 0.2, y + height / 2);
    expect(await at()).toBe(50);
    await set({ handleOnly: false, keyboardStep: 20 });
    await example.getByRole("slider").focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(at).toBe(70);
    await set({ moveOnHover: true });
    await page.mouse.move(x + width * 0.3, y + height / 2, { steps: 4 });
    await expect.poll(at).toBeLessThan(35);
});

test("Media: a finger hits a button of the carousel beside its drawing", async ({ browser, browserName }) => {
    test.skip(browserName === "firefox", "Playwright's Firefox has no touch screen");
    const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    await openPage(page, "/media/carousel/");
    const next = page.locator('[data-example="what-do-our-sites-look-like"]').getByRole("button", { name: "Next slide" });
    await next.scrollIntoViewIfNeeded();
    expect(await next.evaluate((el) => {
        const { left, top, height } = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(left - 3, top + height / 2));
    })).toBe(true);
    await context.close();
});

for (const showCaptions of [true, false]) {
    test(`Media: the first subtitles are ${showCaptions ? "on with" : "off without"} -ShowCaptions, and the reader's own choice stays after a remount`, async ({ page }) => {
        const { example, psu } = await openInPsu(page, "/media/video/", "what-is-in-the-server-room", "video");
        const film = example.locator("video");
        const showing = () => film.evaluate((el) => (el.readyState && !("before" in el.dataset) ? [...el.textTracks].map((track) => track.mode === "showing") : null));
        const remount = async () => {
            await film.evaluate((el) => { el.dataset.before = ""; });
            await psu("remount");
        };
        await psu("set", { showCaptions });
        await remount();
        await expect.poll(showing).toEqual([showCaptions, false]);
        await film.evaluate((el, on) => { el.textTracks[0].mode = on ? "disabled" : "showing"; return el.play(); }, showCaptions);
        await page.waitForTimeout(500);
        expect(await showing()).toEqual([!showCaptions, false]);
        await remount();
        await expect.poll(showing).toEqual([!showCaptions, false]);
    });
}

test("Media: a film without the subtitles the reader chose does not change the choice", async ({ page }) => {
    const { example, psu } = await openInPsu(page, "/media/video/", "what-is-in-the-server-room", "video");
    const film = example.locator("video");
    const showing = () => film.evaluate((el) => [...el.textTracks].filter((track) => track.mode === "showing").map((track) => track.language));
    // the subtitles follow the film
    await expect(film.locator("track")).toHaveCount(2);
    const source = await film.getAttribute("src");
    const captions = await film.locator("track").evaluateAll((all) => all.map((track) => ({ source: track.getAttribute("src"), language: track.srclang, label: track.label })));
    expect(captions.map((track) => track.language)).toEqual(["en", "de"]);
    await psu("set", { showCaptions: true });
    await film.evaluate((el) => { el.textTracks[0].mode = "disabled"; el.textTracks[1].mode = "showing"; });
    await page.waitForTimeout(300);
    await psu("set", { source: `${source}?other`, captions: [captions[0]] });
    await expect.poll(showing).toEqual(["en"]);
    await page.waitForTimeout(300);
    await psu("set", { source, captions });
    await expect.poll(showing).toEqual(["de"]);
    // PSU remounts with the film of the command
    await psu("setElement", { source: `${source}?other` });
    await expect.poll(showing).toEqual(["de"]);
    await film.evaluate((el) => { el.dataset.before = ""; });
    await psu("remount");
    await expect(example.locator("video:not([data-before])")).toHaveAttribute("src", source);
    await expect.poll(showing).toEqual(["de"]);
});

test("Media: the subtitles follow the film, also one the app comes back to, as an iPhone refuses it with them", async ({ page }) => {
    await page.addInitScript(() => {
        window.tracksAtStart = [];
        document.addEventListener("loadstart", (event) => { if (event.target.localName === "video") window.tracksAtStart.push(event.target.querySelectorAll("track").length); }, true);
    });
    // a film that never answers
    await page.route(/\?slow$/, () => {});
    const { example, psu } = await openInPsu(page, "/media/video/", "what-is-in-the-server-room", "video");
    const film = example.locator("video");
    const tracks = () => film.evaluate((el) => el.textTracks.length);
    await expect.poll(tracks).toBe(2);
    const source = await film.getAttribute("src");
    await psu("set", { source: `${source}?slow` });
    await expect.poll(tracks).toBe(0);
    await psu("set", { source });
    await expect.poll(tracks).toBe(2);
    const atStart = await page.evaluate(() => window.tracksAtStart);
    expect(atStart.length).toBeGreaterThan(1);
    expect(atStart.every((count) => count === 0)).toBe(true);
});

test("Media: the subtitles stand above the player's controls", async ({ page, browserName }) => {
    await openPage(page, "/media/video/");
    const film = page.locator('[data-example="what-is-in-the-server-room"] video');
    await expect.poll(() => film.evaluate((el) => el.textTracks.length)).toBe(2);
    await film.evaluate((el) => { el.textTracks[0].mode = "showing"; });
    await expect.poll(() => film.evaluate((el) => el.textTracks[0].cues?.length ?? 0)).toBeGreaterThan(0);
    await page.locator('[data-example="what-is-in-the-server-room"] video-skin').hover();
    if (browserName === "firefox") await expect.poll(() => film.evaluate((el) => el.textTracks[0].cues[0].line)).toBeLessThan(-3);
    else await expect.poll(() => film.evaluate((el) => getComputedStyle(el).getPropertyValue("--media-caption-track-y"))).toContain("-16");
});
