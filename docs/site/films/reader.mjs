// The reader in a film: moves the mouse at a pace people can follow, and marks each click with a ring.

/** The pointer after a jump of the page starts where it was: below the middle of the window. */
const START = { x: 720, y: 840 };

/** @param {number} t 0 to 1 @returns {number} the same way, slow at both ends */
const ease = (t) => t * t * (3 - 2 * t);

/** Draws a ring at a place of the page and removes it again. Runs in the page. */
function drawRing({ x, y }) {
    const ring = document.createElement("div");
    ring.style.cssText = `position:fixed;left:${x - 22}px;top:${y - 22}px;width:44px;height:44px;border-radius:50%;
        border:3px solid #1976d2;background:#1976d233;box-sizing:border-box;z-index:2147483647;pointer-events:none`;
    document.documentElement.append(ring);
    const frames = [
        { transform: "scale(.4)", opacity: 1 },
        { transform: "scale(1)", opacity: 1, offset: 0.6 },
        { transform: "scale(1.15)", opacity: 0 },
    ];
    ring.animate(frames, { duration: 650, fill: "forwards" }).finished.then(() => ring.remove());
}

/** Shows which keys are pressed, at the lower edge. Runs in the page. */
function drawKeys(keys) {
    // one key at a time: the label of the key before would cover this one
    document.querySelector("#film-keys")?.remove();
    const label = document.createElement("div");
    label.id = "film-keys";
    label.textContent = keys;
    label.style.cssText = `position:fixed;left:50%;bottom:96px;transform:translateX(-50%);padding:10px 22px;min-width:72px;text-align:center;border-radius:10px;
        background:#1976d2;color:#fff;font:600 24px/1.3 system-ui;z-index:2147483647;pointer-events:none`;
    document.documentElement.append(label);
    label.animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1300, fill: "forwards" }).finished.then(() => label.remove());
}

/** What is printed on a key. */
const PRINTED = { Control: "Ctrl", ArrowDown: "\u2193", ArrowUp: "\u2191", ArrowRight: "\u2192", ArrowLeft: "\u2190" };

/** Scrolls until an element is `top` pixels below the upper edge. Runs in the page. */
function scrollSmoothly(element, top) {
    const from = scrollY;
    const way = element.getBoundingClientRect().top - top;
    const start = performance.now();
    return new Promise((done) => {
        const step = (now) => {
            const t = Math.min(1, (now - start) / 1300);
            scrollTo(0, from + way * t * t * (3 - 2 * t));
            if (t < 1) requestAnimationFrame(step);
            else done();
        };
        requestAnimationFrame(step);
    });
}

export class Reader {
    /** @param {import("@playwright/test").Page} page */
    constructor(page) {
        this.page = page;
        this.at = { ...START };
    }

    /** @param {number} ms */
    wait(ms) {
        return this.page.waitForTimeout(ms);
    }

    /** The exact button with this name. */
    button(name) {
        return this.page.getByRole("button", { name, exact: true });
    }

    /** The middle of an element, or `dx` pixels from its left edge. */
    async placeOf(locator, dx) {
        await locator.scrollIntoViewIfNeeded();
        const box = await locator.boundingBox();
        if (!box) throw new Error(`not on the page: ${locator}`);
        return { x: box.x + (dx ?? box.width / 2), y: box.y + box.height / 2 };
    }

    /** Moves the pointer to a place, then waits. */
    async move(x, y, wait = 0) {
        const from = this.at;
        const duration = Math.min(1300, 450 + Math.hypot(x - from.x, y - from.y));
        const start = Date.now();
        for (let t = 0; t < 1; ) {
            t = Math.min(1, (Date.now() - start) / duration);
            this.at = { x: from.x + (x - from.x) * ease(t), y: from.y + (y - from.y) * ease(t) };
            await this.page.mouse.move(this.at.x, this.at.y);
            await this.wait(25);
        }
        await this.wait(wait);
    }

    async moveTo(locator, wait = 0) {
        const { x, y } = await this.placeOf(locator);
        await this.move(x, y, wait);
    }

    /** Clicks where the pointer is. */
    async clickHere(wait = 0) {
        await this.page.evaluate(drawRing, this.at);
        await this.wait(250);
        await this.page.mouse.click(this.at.x, this.at.y);
        await this.wait(wait);
    }

    /** Goes to an element, hesitates so that people see what comes, and clicks. */
    async click(locator, { wait = 600, before = 300 } = {}) {
        await this.moveTo(locator, before);
        await this.clickHere(wait);
    }

    /** Clicks into a field and types; `replace` overwrites what stands there. */
    async type(locator, text, { replace = false, wait = 400 } = {}) {
        await this.moveTo(locator, 250);
        await this.page.mouse.click(this.at.x, this.at.y, { clickCount: replace ? 3 : 1 });
        await this.wait(200);
        await this.page.keyboard.type(text, { delay: 65 });
        await this.wait(wait);
    }

    /** Presses keys such as Control+K, or one after the other such as "g s", and shows them. */
    async press(keys, wait = 600) {
        const steps = keys.split(" ");
        await this.page.evaluate(drawKeys, steps.map((step) => step.split("+").map((key) => PRINTED[key] ?? key).join(" + ")).join(" then "));
        await this.wait(250);
        for (const step of steps) await this.page.keyboard.press(step);
        await this.wait(wait);
    }

    /** Types into the field that has the focus. */
    async write(text, wait = 400) {
        await this.page.keyboard.type(text, { delay: 110 });
        await this.wait(wait);
    }

    /** Presses the button, moves over the places and lets go. */
    async drag(from, places, { wait = 900 } = {}) {
        await this.move(from.x, from.y, 400);
        await this.page.mouse.down();
        await this.wait(200);
        for (const { x, y } of places) await this.move(x, y, 500);
        await this.page.mouse.up();
        await this.wait(wait);
    }

    async escape(times = 1) {
        for (let i = 0; i < times; i++) {
            await this.page.keyboard.press("Escape");
            await this.wait(200);
        }
    }

    async scrollTo(locator, top = 40) {
        await locator.evaluate(scrollSmoothly, top);
        await this.wait(600);
    }

    /** Clicks an entry that saves a file, and fails when no file comes. */
    async download(locator) {
        const file = this.page.waitForEvent("download");
        await this.click(locator, { wait: 2400, before: 600 });
        await file;
    }
}
