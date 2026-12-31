// The event calendar on the documentation site, in a real browser: what a reader sees and does. Build the site first
// (see site.spec.mjs).
import { test, expect } from "@playwright/test";
import { collectErrors, openPage } from "./site-page.mjs";
import { focusRingProblems, decodePng } from "./focus-ring.mjs";
import { remounted } from "./remount.mjs";

test("Event calendar: a click opens the panel and shows the $EventData of -OnEventClick; the calendar follows the switch", async ({ page }) => {
    const errors = collectErrors(page);
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"]');
    const patch = example.locator(".udec-event", { hasText: "Patch window Ring 0" });
    await patch.click();
    await expect(example.locator(".udec-panel")).toContainText("Team Windows");
    await expect(page.locator(".psu-event")).toContainText("-OnEventClick");
    await expect(page.locator(".psu-event pre")).toContainText('"title": "Patch window Ring 0"');
    const color = () => example.locator(".udec").evaluate((el) => getComputedStyle(el).color);
    const before = await color();
    await page.locator("[data-md-component=palette] label:visible").first().click();
    await expect.poll(color).not.toBe(before);
    expect(errors).toEqual([]);
});

test("Event calendar: every control shows its whole focus ring, light and dark, wide and narrow; the calendar does not overflow", async ({ page }) => {
    for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await openPage(page, "/eventcalendar/");
        // the site's "Back to top" button floats over the page while it scrolls up: not the calendar's. The
        // line of the current time crosses an event only at some hours of the day
        await page.addStyleTag({ content: ".md-top, .udec-ec-now { display: none !important; }" });
        const calendar = '[data-example="which-maintenance-windows-overlap-this-week"] .udec';
        await page.locator(`${calendar} .udec-event`).first().click();
        for (const mode of ["light", "dark"]) {
            if ((await page.evaluate(() => document.documentElement.dataset.theme)) !== mode) {
                await page.locator("[data-md-component=palette] label:visible").first().click();
                await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).toBe(mode);
            }
            const { problems, checked } = await focusRingProblems(page, calendar);
            expect(problems, `${width}px ${mode}`).toEqual([]);
            expect(checked).toBeGreaterThan(8);
        }
    }
    // the month's links sit flush in its scrolling box
    const { frame, show } = await openMonth(page);
    await page.addStyleTag({ content: ".md-top { display: none !important; }" });
    await frame({ "--psu-calendar-height": "680px" });
    await show(["2026-08-03", "2026-08-31"], 25);
    const month = await focusRingProblems(page, '[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    expect(month.problems, "month").toEqual([]);
});

test("Event calendar: Tab follows the toolbar's visual order, a view and Today work, and narrow buttons show their name as a tip", async ({ page, browserName }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-search input").focus();
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    const names = [];
    for (let i = 0; i < 13; i++) {
        names.push(await page.evaluate(() => { const e = document.activeElement; return e.getAttribute("aria-label") || e.innerText.trim() || e.tagName; }));
        await page.keyboard.press(tab);
    }
    const title = example.locator(".udec-title");
    const view = (name) => example.locator(".udec-views").getByRole("button", { name, exact: true });
    const week = await title.innerText();
    // Today is off while the shown week holds today (the site's pages show the current week)
    await expect(example.getByRole("button", { name: "Today" })).toBeDisabled();
    expect(names).toEqual(["INPUT", "Patch window", "Maintenance", "Backup", "Export", "Enlarge", "Full screen", "Previous week", "Next week", "Timeline", "Week", "Month", "List"]);
    // the views: the active one pressed; back and Today move the period and return to it
    await view("Month").click();
    await expect(view("Month")).toHaveAttribute("aria-pressed", "true");
    await expect(view("Week")).toHaveAttribute("aria-pressed", "false");
    await view("Week").click();
    await expect(title).toHaveText(week);
    await example.getByRole("button", { name: "Previous week" }).click();
    await expect(title).not.toHaveText(week);
    await expect(example.getByRole("button", { name: "Today" })).toBeEnabled();
    await example.getByRole("button", { name: "Today" }).click();
    await expect(title).toHaveText(week);
    // enlarged, the whole toolbar stays
    await example.getByRole("button", { name: "Enlarge" }).click();
    await expect(example.getByRole("group", { name: "Filter by type" })).toBeVisible();
    await expect(example.getByRole("button", { name: "Export" })).toBeVisible();
    await example.getByRole("button", { name: "Reduce" }).click();
    // narrow: only icons, the name as a tip on focus; Today keeps its text
    await page.setViewportSize({ width: 400, height: 900 });
    await expect(example.locator(".udec-today .udec-label")).not.toHaveCSS("position", "absolute");
    const month = view("Month");
    await expect(month.locator(".udec-label")).toHaveCSS("position", "absolute");
    await month.focus();
    await page.keyboard.press(tab);
    await page.keyboard.press(`Shift+${tab}`);
    await expect.poll(() => month.evaluate((e) => getComputedStyle(e, "::after").display)).toBe("block");
    expect(await month.evaluate((e) => getComputedStyle(e, "::after").content)).toMatch(/^"Month"/);
    // the tip is not read as part of the name
    await expect(view("Month")).toHaveAccessibleName("Month");
    // nothing covers the tip shown by the keyboard: it looks as the one shown by the mouse
    const box = await month.boundingBox();
    const below = { x: Math.max(0, box.x - 60), y: box.y + box.height + 4, width: box.width + 60, height: 28 };
    const focused = await page.screenshot({ clip: below, animations: "disabled" });
    await page.evaluate(() => document.activeElement.blur());
    await month.hover();
    await expect.poll(() => month.evaluate((e) => getComputedStyle(e, "::after").display)).toBe("block");
    expect((await page.screenshot({ clip: below, animations: "disabled" })).equals(focused)).toBe(true);
});

test("Event calendar: no toolbar button is narrower than its content, from 1024 to 2560 pixels, with the panel open and closed", async ({ page }) => {
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    // the buttons that cut their texts in WebKit: each smaller than what it holds, or past its row's
    // end; a visible label wider than its box (a compact row's labels are visually hidden)
    const cut = () => example.evaluate((root) => [...root.querySelectorAll(".udec-bar")].flatMap((bar) => {
        const end = bar.getBoundingClientRect().right;
        const label = (b) => b.querySelector(".udec-label");
        const clipped = (l) => l && getComputedStyle(l).position !== "absolute" && l.scrollWidth > l.clientWidth;
        return [...bar.querySelectorAll("button")]
            .filter((b) => b.checkVisibility() && (b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > end + 1 || clipped(label(b))))
            .map((b) => b.getAttribute("aria-label") || b.innerText.trim());
    }));
    // 1440: WebKit and Firefox cut the views there without the fix; 1700 and above: the rows show texts
    for (const width of [1024, 1440, 1700, 1920, 2560]) {
        await page.setViewportSize({ width, height: 900 });
        await openPage(page, "/eventcalendar/");
        expect(await cut(), `${width}px, panel open`).toEqual([]);
        await example.getByRole("button", { name: "Hide details" }).click();
        expect(await cut(), `${width}px, panel closed`).toEqual([]);
    }
});

test("Event calendar: a type of -ColorMap has its colour on its events, in the type filter and in the list, light and dark", async ({ page }) => {
    await page.goto("eventcalendar/themes/");
    const example = page.locator('[data-example="how-does-a-type-keep-its-colour-in-every-calendar"]');
    const backup = example.locator(".udec-event", { hasText: "Mail backup" });
    await expect(backup).toBeVisible();
    const colour = (locator) => locator.evaluate((el) => {
        const probe = el.appendChild(Object.assign(document.createElement("i"), { style: "color: var(--udec-type)" }));
        const { color } = getComputedStyle(probe);
        probe.remove();
        return { color, border: getComputedStyle(el).boxShadow };
    });
    for (const [theme, expected] of [["light", "rgb(23, 113, 190)"], ["dark", "rgb(113, 183, 255)"]]) {
        await page.evaluate((mode) => document.documentElement.setAttribute("data-theme", mode), theme);
        await expect.poll(async () => (await colour(backup)).color).toBe(expected);
        expect((await colour(backup)).border).toContain(expected);
        // Backup is the second type: without the map it had the second colour
        await expect(example.getByRole("button", { name: "Backup" }).locator(".udec-swatch")).toHaveCSS("background-color", expected);
    }
});

test("Event calendar: a colour name of -ColorMap the browser does not know leaves the type its position's colour", async ({ page }) => {
    await page.route("**/examples.json*", async (route) => {
        const examples = await (await route.fetch()).json();
        examples["how-does-a-type-keep-its-colour-in-every-calendar"].props.colorMap = [{ name: "Backup", light: "redd", dark: "redd" }];
        await route.fulfill({ json: examples });
    });
    await page.goto("eventcalendar/themes/");
    const swatch = page.locator('[data-example="how-does-a-type-keep-its-colour-in-every-calendar"]').getByRole("button", { name: "Backup" }).locator(".udec-swatch");
    await expect(swatch).toHaveCSS("background-color", "rgb(217, 125, 0)");
});

test("Event calendar: the ring of a selected event and the dashed line of a focused one lie over its texts in the week, on all four sides", async ({ page, browserName }) => {
    await page.goto("eventcalendar/themes/");
    const example = page.locator('[data-example="how-does-a-type-keep-its-colour-in-every-calendar"]');
    const event = example.locator(".udec-event", { hasText: "Mail backup" });
    // a gap wide enough to have a whole pixel of its own colour, where the event lies between pixels
    await page.evaluate(() => document.documentElement.style.setProperty("--psu-calendar-event-gap", "2px"));
    await event.scrollIntoViewIfNeeded();
    const colours = await example.locator(".udec").evaluate((root) => {
        const canvas = document.createElement("canvas").getContext("2d");
        return Object.fromEntries(["background", "selected", "text"].map((name) => {
            const probe = root.appendChild(Object.assign(document.createElement("i"), { style: `color: var(--udec-${name})` }));
            // a colour with alpha, as it looks on the calendar's background
            for (const fill of [getComputedStyle(root).backgroundColor, getComputedStyle(probe).color]) { canvas.fillStyle = fill; canvas.fillRect(0, 0, 1, 1); }
            probe.remove();
            return [name, [...canvas.getImageData(0, 0, 1, 1).data.slice(0, 3)]];
        }));
    });
    const near = (a, b) => a.every((c, i) => Math.abs(c - b[i]) < 40);
    /** What each side shows `d` px inside its edge, as the names of the colours along its middle. */
    const sides = async (d) => {
        const png = decodePng(await event.screenshot({ scale: "css" }));
        const [w, h] = [png.width, png.height];
        const along = (size, at) => Array.from({ length: size - 24 }, (_, i) => at(i + 12)).map((c) => Object.keys(colours).find((name) => near(c, colours[name])));
        const lines = [along(w, (i) => png.pixel(i, d)), along(w, (i) => png.pixel(i, h - 1 - d)), along(h, (i) => png.pixel(d, i)), along(h, (i) => png.pixel(w - 1 - d, i))];
        // the pixels where a dash ends are a mix
        return lines.map((line) => [...new Set(line.filter(Boolean))].sort().join(" and "));
    };
    // the event lies between whole pixels, so a line two wide can show whole in only one of its two
    const expectSides = async (depths, name) => expect.poll(async () => {
        const seen = await Promise.all(depths.map(sides));
        return seen[0].map((_, side) => (seen.some((lines) => lines[side] === name) ? name : seen.map((lines) => lines[side])));
    }).toEqual([name, name, name, name]);
    await event.focus();
    // the keyboard's focus, not the script's
    const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
    await page.keyboard.press(tab.replace("Tab", "Shift+Tab"));
    await page.keyboard.press(tab);
    await expect(event).toBeFocused();
    const dashed = "background and text";
    await expectSides([0, 1], dashed);
    await expectSides([2, 3], "background");
    await event.evaluate((el) => el.classList.add("udec-selected"));
    await expectSides([1, 2], "background and selected");
    // forced colours drop the shadows: the ring is an outline there
    const line = () => event.evaluate((el) => getComputedStyle(el, "::after").outlineStyle);
    await page.emulateMedia({ forcedColors: "active" });
    const forced = await page.evaluate(() => matchMedia("(forced-colors: active)").matches);
    if (forced) expect(await line()).toBe("dashed");
    await event.evaluate((el) => el.blur());
    if (forced) expect(await line()).toBe("solid");
    await page.emulateMedia({ forcedColors: "none" });
    await expectSides([1], "selected");
    await expectSides([3, 4], "background");
});

test("Event calendar: no view draws an event without visible text", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    for (const example of await page.locator("[data-example] .udec").all()) {
        const views = example.locator(".udec-views button");
        for (let i = 0; i < await views.count(); i++) {
            await views.nth(i).click();
            const empty = await example.evaluate((root) => [...root.querySelectorAll(".udec-event")]
                .filter((e) => e.checkVisibility({ visibilityProperty: true }) && e.innerText.trim() === "").map((e) => e.title));
            expect(empty, `${await views.nth(i).innerText()}`).toEqual([]);
        }
    }
});

test("Event calendar: the event the panel shows is marked in every view, as aria-current, until the panel is cleared", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-event", { hasText: "Patch window Ring 0" }).first().click();
    for (const name of ["Week", "Month", "List", "Timeline"]) {
        await example.locator(".udec-views").getByRole("button", { name, exact: true }).click();
        const marked = example.locator(".udec-event.udec-selected");
        // in the month it may sit behind "+n more"
        await expect.poll(() => marked.count(), name).toBeGreaterThan(0);
        expect(await marked.evaluateAll((els) => els.every((e) => e.getAttribute("aria-current") === "true" && e.textContent.includes("Patch window Ring 0"))), name).toBe(true);
        await expect(example.locator('.udec-event[aria-current="true"]:not(.udec-selected)')).toHaveCount(0);
        // a ring, not only a colour
        expect(await marked.first().evaluate((e) => getComputedStyle(e).boxShadow), name).toContain("inset");
    }
    await example.getByRole("button", { name: "Close" }).click();
    await expect(example.locator(".udec-event.udec-selected")).toHaveCount(0);
    await expect(example.locator('.udec-event[aria-current]')).toHaveCount(0);
});

test("Event calendar: a list row brought into view, by Tab or a script, scrolls clear of the sticky day head", async ({ page, browserName }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-views").getByRole("button", { name: "List", exact: true }).click();
    const row = example.locator(".udec-event").nth(3);
    // the row's top under the day head; scrollIntoView is what focusing it does in Chromium and WebKit
    await row.evaluate((r) => {
        const main = r.closest(".udec-ec-main");
        main.scrollTop += r.getBoundingClientRect().top - main.getBoundingClientRect().top - 5;
        r.scrollIntoView({ block: "nearest" });
    });
    const covered = () => row.evaluate((r) => { const b = r.getBoundingClientRect(); return !r.contains(document.elementFromPoint(b.left + 30, b.top + 3)); });
    await expect.poll(covered, browserName).toBe(false);
});

test("Event calendar: a run history is one Tab stop; the arrow keys, Home and End move its tip", async ({ page }) => {
    await openPage(page, "/eventcalendar/panel/");
    const example = page.locator('[data-example="what-does-a-backup-job-cover-and-how-long-did-its-last-runs-take"] .udec');
    await example.locator(".udec-event", { hasText: "Backup databases" }).first().click();
    const runs = example.locator(".udec-history-run");
    await expect(runs).toHaveCount(5);
    const count = await runs.count();
    // one stop, on the newest run
    await expect(example.locator('.udec-history-run[tabindex="0"]')).toHaveCount(1);
    await runs.nth(count - 1).focus();
    const tip = example.locator(".udec-history").getByRole("tooltip");
    const last = await tip.textContent();
    await page.keyboard.press("ArrowLeft");
    await expect(runs.nth(count - 2)).toBeFocused();
    await expect(tip).not.toHaveText(last);
    await page.keyboard.press("Home");
    await expect(runs.first()).toBeFocused();
    await expect(example.locator('.udec-history-run[tabindex="0"]')).toHaveCount(1);
    await page.keyboard.press("End");
    await expect(runs.nth(count - 1)).toBeFocused();
    await expect(tip).toHaveText(last);
    await page.keyboard.press("Escape");
    await expect(tip).toHaveCount(0);
});

test("Event calendar: a search or type filter that hides every event says so in a status line", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    const status = example.getByRole("status").first();
    await expect(status).toHaveText("");
    await example.locator(".udec-search input").fill("no such event anywhere");
    await expect(status).toHaveText(/^No events match the search or the type filter \(\d+ hidden\)\.$/);
    await example.locator(".udec-search input").fill("");
    await expect(status).toHaveText("");
    const chips = example.getByRole("group", { name: "Filter by type" }).getByRole("button");
    for (let i = 0; i < await chips.count(); i++) await chips.nth(i).click();
    await expect(status).toHaveText(/\(\d+ hidden\)/);
});

test("Event calendar: every view draws an event without an end that starts at the first shown hour", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const calendar = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec-calendar');
    const event = calendar.locator(".udec-event", { hasText: "Certificate expires" });
    // midnight of the shown week's first day: the hours start at 00:00
    const day = await calendar.evaluateHandle((el) => {
        const start = el.calendar.getView().currentStart;
        el.calendar.addEvent({ id: "no-end", title: "Certificate expires", start, resourceIds: ["ring0"], classNames: ["udec-event"] });
        return start;
    });
    for (const view of ["timeGridWeek", "timeGridDay", "resourceTimelineWeek", "resourceTimelineDay", "dayGridMonth", "listWeek"]) {
        await calendar.evaluate((el, [name, date]) => {
            el.calendar.setOption("view", name);
            el.calendar.setOption("date", date);
        }, [view, day]);
        await expect(event, view).toHaveCount(1);
        await event.scrollIntoViewIfNeeded();
        await expect(event, view).toBeInViewport();
    }
});

test.describe("on a touch screen", () => {
    test.use({ hasTouch: true });

    test("Event calendar: a held event becomes the selected one; a move reports -OnChange, holding alone does not", async ({ page, browserName }) => {
        test.skip(browserName !== "chromium", "only Chromium's protocol can hold and move a finger");
        await openPage(page, "/eventcalendar/events/");
        const example = page.locator('[data-example="which-room-is-free-when-today"]');
        const event = (title) => example.locator(".udec-event:not(.ec-preview)", { hasText: title });
        const selected = example.locator(".udec-event.udec-selected");
        const held = example.locator(".udec-event.ec-selected");
        const touch = await page.context().newCDPSession(page);
        // holds an event longer than EventCalendar's delay, then moves the finger by dx and lifts it
        const hold = async (title, dx) => {
            const box = await event(title).boundingBox();
            const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
            await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
            // while the finger is down EventCalendar draws the event twice: in its old place and under the finger
            await expect(held.first()).toContainText(title);
            for (let step = 1; dx && step <= 4; step++) {
                await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x + (dx * step) / 4, y }] });
            }
            await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        };
        await event("Interview").scrollIntoViewIfNeeded();
        await event("Interview").tap();
        await expect(selected).toContainText("Interview");

        await hold("Planning", 0);
        await expect(selected).toHaveCount(1);
        await expect(selected).toContainText("Planning");
        await expect(page.locator(".psu-event")).toHaveCount(0);
        // the handles lie over the ring of the selected event
        const layers = await selected.evaluate((el) => [getComputedStyle(el.querySelector(".udec-ec-resizer")).zIndex, getComputedStyle(el, "::after").zIndex].map(Number));
        expect(layers[0]).toBeGreaterThan(layers[1]);

        const hour = await example.locator(".udec").evaluate((el) => parseFloat(getComputedStyle(el).getPropertyValue("--udec-slot-width")));
        await hold("Change board", hour);
        await expect(selected).toHaveCount(1);
        await expect(selected).toContainText("Change board");
        await expect(held).toContainText("Change board");
        const report = page.locator(".psu-event pre");
        await expect(report).toContainText('"kind": "move"');
        await expect(report).toContainText(/"start": "[^"]+T11:00:00"/);
        await expect(report).toContainText(/"oldStart": "[^"]+T10:00:00"/);
    });

    test("Event calendar: holding an event while the message of a failed delete stands selects that event", async ({ page, browserName }) => {
        test.skip(browserName !== "chromium", "only Chromium's protocol can hold a finger");
        const { example, event, status, title, remove, finish, send } = await openWithDelete(page);
        await example.locator(".udec-views").getByRole("button", { name: "Timeline", exact: true }).click();
        // -OnChange switches holding on; six events at the same time stand under each other in one row
        await remounted(example, () => page.evaluate(() => window.deletes.editable()));
        await send(`["A", "B", "C", "D", "E", "F"].map((id) => ({ ...events[0], id, title: "Job " + id }))`);
        await event("Job A").tap();
        await remove.tap();
        await finish("A", true);
        await expect(status).toContainText("Job A");
        await event("Job D").scrollIntoViewIfNeeded();
        const box = await event("Job D").boundingBox();
        const touch = await page.context().newCDPSession(page);
        await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }] });
        await expect(example.locator(".udec-event.ec-selected").first()).toContainText("Job D");
        await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
        await expect(title).toHaveText("Job D");
        // also after a click the browser sends for the touch
        await page.evaluate(() => new Promise((done) => { setTimeout(done, 400); }));
        await expect(title).toHaveText("Job D");
    });
});

// the upgrade guard's DOM side (tests/js/eventcalendar-upstream.test.js has the options): every class the
// module adds through EventCalendar's theme option (theme.js) is on an element in each kind of view, and
// EventCalendar still sets the size variables the stylesheet uses for the scroll padding
test("Event calendar: EventCalendar puts the module's theme classes and its size variables where the module uses them", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    const common = [".udec-ec", ".udec-ec-toolbar", ".udec-ec-main", ".udec-event", ".udec-ec-event-body"];
    const kinds = {
        Timeline: ["timeline", ".udec-ec-header", ".udec-ec-sidebar", ".udec-ec-now", ".udec-ec-expander .udec-ec-button", ".udec-ec-today"],
        Week: ["time-grid", ".udec-ec-header", ".udec-ec-sidebar", ".udec-ec-now", ".udec-ec-all-day", ".udec-ec-today"],
        Month: ["day-grid", ".udec-ec-header", ".udec-ec-day-head", ".udec-ec-today"],
        List: ["list", ".udec-ec-day-head", ".udec-ec-event-tag"]
    };
    for (const [name, [kind, ...hooks]] of Object.entries(kinds)) {
        await example.locator(".udec-views").getByRole("button", { name, exact: true }).click();
        await expect(example.locator(`.udec-ec.udec-view-${kind}`)).toHaveCount(1);
        const gone = await example.evaluate((root, selectors) => selectors.filter((s) => !root.querySelector(s)), [...common, ...hooks]);
        expect(gone, `${name}: classes EventCalendar no longer puts where theme.js adds them`).toEqual([]);
        if (kind === "day-grid") {
            // the days before and after the month, where the month view shows any
            const spills = await example.locator(".udec-calendar").evaluate((el) => el.calendar.getView().activeStart < el.calendar.getView().currentStart);
            if (spills) {
                // their numbers in the muted colour, not EventCalendar's 30 % opacity
                const day = example.locator(".udec-ec-other-month .udec-ec-day-head time").first();
                await expect(day).toHaveCSS("opacity", "1");
                expect(await day.evaluate((t) => getComputedStyle(t).color)).toBe(await example.evaluate((r) => { const p = document.createElement("span"); p.style.color = "var(--udec-muted)"; r.append(p); const c = getComputedStyle(p).color; p.remove(); return c; }));
            }
        }
        if (kind === "timeline" || kind === "time-grid") {
            const sizes = await example.locator(".udec-ec-main").evaluate((el) => ["--ec-header-height", "--ec-sidebar-width"].map((v) => el.style.getPropertyValue(v)));
            for (const size of sizes) expect(size, `${name}: EventCalendar no longer sets --ec-header-height or --ec-sidebar-width (eventcalendar.css scroll padding)`).toMatch(/^\d+(\.\d+)?px$/);
        }
    }
});

// a chip is as high as its event is long: what does not fit is left out line by line, never cut in half,
// and a time that does not fit in width is not cut either
test("Event calendar: events in the week show whole lines, the title first, and never half a time", async ({ page }) => {
    // wide enough for a range such as "18:00 – 19:00" on one line in every browser
    await page.setViewportSize({ width: 1800, height: 900 });
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-views").getByRole("button", { name: "Week", exact: true }).click();
    await expect(example.locator(".udec-ec.udec-view-time-grid")).toHaveCount(1);
    await example.locator(".udec-calendar").evaluate((el) => {
        const first = el.calendar.getView().currentStart;
        const at = (day, minutes) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + day, 18, minutes);
        const event = (id, day, minutes, title = "Job") => ({
            id, title, start: at(day, 0), end: at(day, minutes), classNames: ["udec-event", "udec-type-1"], extendedProps: { subtitle: "Team" }
        });
        el.calendar.setOption("events", [
            event("quarter", 0, 15), event("half", 1, 30), event("hour", 2, 60), event("two", 3, 180),
            event("long", 4, 60, "A title that needs far more lines than an hour has room for"),
            ...["a", "b", "c", "d"].map((id) => event(id, 5, 120, "Firewall"))
        ]);
    });
    await expect(example.locator(".udec-event")).toHaveCount(9);
    const chips = await example.locator(".udec-event").evaluateAll((events) => events.map((el) => {
        const body = el.querySelector(".udec-ec-event-body");
        const box = body.getBoundingClientRect();
        const lines = box.height / parseFloat(getComputedStyle(body).lineHeight);
        // a part is shown when it starts inside the body's box, and out of sight otherwise
        const shown = [...body.children].filter((c) => {
            const r = c.getBoundingClientRect();
            return r.width > 1 && r.top < box.bottom - 1 && r.left < box.right - 1;
        });
        const time = shown.find((c) => c.matches(".udec-event-time"));
        return {
            text: shown.map((c) => (c === time ? "time" : c.textContent)).join("|"),
            time: time ? [...time.children].filter((c) => c.getBoundingClientRect().width > 1).map((c) => c.textContent).join("|") : "",
            timeCut: Boolean(time) && (time.scrollWidth > time.clientWidth || time.getBoundingClientRect().right > box.right + 1),
            wholeLines: Math.abs(lines - Math.round(lines)) < 0.05 && box.bottom <= el.getBoundingClientRect().bottom + 0.5,
            titleLines: Math.round(body.firstElementChild.getBoundingClientRect().height / parseFloat(getComputedStyle(body).lineHeight)),
            sizes: new Set([...body.children].map((c) => getComputedStyle(c).fontSize)).size
        };
    }));
    for (const chip of chips) expect({ ...chip, first: /^(Job|A title|Firewall)/.test(chip.text) }, JSON.stringify(chip)).toMatchObject({ timeCut: false, wholeLines: true, sizes: 1, first: true });
    const [quarter, half, hour, two, long, ...beside] = chips;
    // one line: the start beside the title, not the range
    for (const chip of [quarter, half]) {
        expect(chip.text).toMatch(/^Job\|time/);
        expect(chip.time).toMatch(/^\d{1,2}:00(\s[AP]M)?$/);
    }
    expect(hour.text).toBe("Job|time");
    expect(two.text).toBe("Job|time|Team");
    expect(long.text).toMatch(/^A title that/);
    // four side by side: one line each, not a column of letters
    for (const chip of beside) expect(chip.titleLines, JSON.stringify(chip)).toBe(1);
    // what a chip leaves out stays in its accessible name
    await expect(example.getByRole("button", { name: /^Firewall 18:00\s?\u2013\s?20:00 Team$/ })).toHaveCount(4);
    await expect(example.getByRole("button", { name: /^Job 18:00\s?\u2013\s?18:15 Team$/ })).toHaveCount(1);
});

test("Event calendar: an event over midnight shows no start of the day before; a long event's lines pass behind its title", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-views").getByRole("button", { name: "Week", exact: true }).click();
    await example.locator(".udec-calendar").evaluate((el) => {
        const first = el.calendar.getView().currentStart;
        const at = (day, hour, minutes = 0) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + day, hour, minutes);
        const event = (id, title, start, end) => ({ id, title, start, end, classNames: ["udec-event", "udec-type-1"], extendedProps: { subtitle: "Team" } });
        el.calendar.setOption("events", [event("night", "Night", at(1, 23), at(2, 0, 15)), event("late", "Late", at(4, 23, 30), at(5, 0)), event("day", "Day", at(3, 1), at(3, 22))]);
    });
    // the part after midnight starts at 0:00, not at the event's 23:00
    await expect(example.locator(".udec-event", { hasText: "Night" })).toHaveCount(2);
    for (const text of await example.locator(".udec-event", { hasText: "Night" }).last().locator(".udec-event-time").allTextContents()) expect(text).not.toContain("23:00");
    // an event that ends at midnight lies within its day
    await expect(example.locator(".udec-event", { hasText: "Late" }).locator(".udec-event-start")).toHaveText("23:30");
    // scrolled until the title sticks under the header and covers the subtitle
    const long = example.locator(".udec-event", { hasText: "Day" });
    const covered = await long.evaluate((el) => {
        const [title, subtitle] = [".udec-event-title", ".udec-subtitle"].map((s) => el.querySelector(s));
        const scroller = el.closest(".udec-ec-main");
        for (scroller.scrollTop = 0; title.getBoundingClientRect().top < subtitle.getBoundingClientRect().top - 2; scroller.scrollTop += 2) if (scroller.scrollTop > 900) return "never";
        const r = title.getBoundingClientRect();
        return document.elementFromPoint(r.left + 4, r.top + r.height / 2) === title && getComputedStyle(title).backgroundColor === getComputedStyle(el).backgroundColor;
    });
    expect(covered).toBe(true);
    // sideways in the timeline the title and the time stay side by side beside the row names, up to the
    // event's end; the subtitle stays with them while there is room for it, then goes as a whole
    await example.locator(".udec-views").getByRole("button", { name: "Timeline", exact: true }).click();
    for (const subtitle of ["Team", "A team with a name far too long for this event"]) {
        await example.locator(".udec-calendar").evaluate((el, subtitle) => {
            const ec = el.calendar;
            const first = ec.getView().currentStart;
            const at = (minute) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + 3, 0, minute);
            const minutes = (300 / ec.getOption("slotWidth")) * (ec.getOption("slotDuration").seconds / 60);
            const [{ children, id }] = ec.getOption("resources");
            ec.setOption("events", [{ id: "long", title: "Day", start: at(60), end: at(60 + minutes), resourceIds: [children?.[0]?.id ?? id], classNames: ["udec-event", "udec-type-1"], extendedProps: { subtitle } }]);
        }, subtitle);
        await expect(long.locator(".udec-subtitle")).toHaveText(subtitle);
        const scrolled = (by) => long.evaluate(async (el, by) => {
            const main = el.closest(".udec-ec-main");
            const names = main.querySelector(".udec-ec-sidebar").getBoundingClientRect().right;
            main.scrollLeft += el.getBoundingClientRect().left - names + by;
            // the scroll event, and with it the subtitle, comes with the next frame
            await new Promise((done) => { requestAnimationFrame(() => requestAnimationFrame(done)); });
            const [title, time, subtitle] = [".udec-event-title", ".udec-event-time", ".udec-subtitle"].map((s) => el.querySelector(s));
            const [a, b, c] = [title, time, subtitle].map((e) => e.getBoundingClientRect());
            const y = a.top + a.height / 2;
            const seen = (x) => document.elementFromPoint(x, y);
            return { chip: Math.round(el.getBoundingClientRect().left - names), title: Math.round(a.left - names), gap: Math.round(b.left - a.right), row: Math.round(b.top - a.top),
                onTop: seen(a.left + 3) === title && seen(b.left + 3) === time && seen(b.right - 3) === time, beside: seen(names + 1).closest(".udec-subtitle") !== null,
                subtitle: getComputedStyle(subtitle).opacity === "1" && c.left >= b.right && seen(c.left + 2) === subtitle && seen(c.right - 2) === subtitle,
                gone: getComputedStyle(subtitle).opacity === "0" };
        }, by);
        const { gap, row, subtitle: fits } = await scrolled(-50);
        expect(gap).toBeGreaterThan(1);
        expect(fits).toBe(subtitle === "Team");
        // 220 leaves 80 pixels of the event: little more than the line needs
        for (const by of [30, 60, 120, 220]) {
            const at = await scrolled(by);
            expect(at.chip, `${by}`).toBeLessThan(5 - by);
            expect(at, `${by}`).toMatchObject({ gap, row, onTop: true, beside: false, subtitle: fits && by < 220, gone: !fits || by >= 220 });
            expect(at.title, `${by}`).toBeGreaterThanOrEqual(0);
            expect(at.title, `${by}`).toBeLessThan(12);
        }
    }
    // texts wider than a narrow timeline: the subtitle would never show whole there, so it goes too
    const shown = () => long.locator(".udec-subtitle").evaluate((el) => getComputedStyle(el).opacity);
    await example.locator(".udec-calendar").evaluate((el) => {
        const [event] = el.calendar.getEvents().filter((e) => e.id === "long");
        el.calendar.setOption("events", [{ ...event, end: new Date(event.start.getTime() + 20 * 3600000), extendedProps: { subtitle: "A team with a name far too long for this event" } }]);
    });
    await expect.poll(shown).toBe("1");
    const resize = (width) => example.locator(".udec-calendar").evaluate((el, width) => { Object.assign(el.style, { width, flex: width && "none" }); }, width);
    await resize("360px");
    await expect.poll(shown).toBe("0");
    await resize("");
    await expect.poll(shown).toBe("1");
    // an all-day event has no time, and its title stays too
    await example.locator(".udec-calendar").evaluate((el) => {
        const [event] = el.calendar.getEvents().filter((e) => e.id === "long");
        el.calendar.setOption("events", [{ ...event, allDay: true }]);
    });
    await expect(long.locator(".udec-event-time")).toHaveCount(0);
    expect(await long.evaluate((el) => {
        const main = el.closest(".udec-ec-main");
        const names = main.querySelector(".udec-ec-sidebar").getBoundingClientRect().right;
        main.scrollLeft += el.getBoundingClientRect().left - names + 200;
        return Math.round(el.querySelector(".udec-event-title").getBoundingClientRect().left - names);
    })).toBe(4);
});

test("Event calendar: in the timeline a short event covers no other one, and its spacer is counted, exported and reached nowhere", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    const calendar = example.locator(".udec-calendar");
    await example.locator(".udec-views").getByRole("button", { name: "Timeline", exact: true }).click();
    await calendar.evaluate((el) => {
        const ec = el.calendar;
        const first = ec.getView().currentStart;
        const at = (minutes) => new Date(first.getFullYear(), first.getMonth(), first.getDate(), 9, minutes);
        const [{ children, id }] = ec.getOption("resources");
        const event = (n, title, start, end) => ({ id: title, layoutGroup: n, title, start: at(start), end: at(end), resourceIds: [children?.[0]?.id ?? id], classNames: ["udec-event", "udec-type-1"], extendedProps: { type: "Backup", subtitle: "", search: title.toLowerCase() } });
        el.updates = 0;
        const updated = ec.getOption("eventAllUpdated");
        ec.setOption("eventAllUpdated", (info) => { el.updates++; updated(info); });
        ec.setOption("events", [event("0", "Restart", 0, 5), event("1", "Check", 5, 10), event("2", "Backup", 10, 400), event("3", "Report", 700, 705)]);
    });
    const chips = example.locator(".udec-event");
    await expect(chips).toHaveCount(4);
    // pairs of chips drawn over each other, and the lines they stand on
    const drawn = () => chips.evaluateAll((els) => {
        const boxes = els.map((e) => ({ title: e.querySelector(".udec-event-title").textContent, box: e.getBoundingClientRect() }));
        const over = boxes.flatMap((a, i) => boxes.slice(i + 1).filter((b) => a.box.left < b.box.right - 3 && b.box.left < a.box.right - 3 && a.box.top < b.box.bottom - 1 && b.box.top < a.box.bottom - 1).map((b) => `${a.title}+${b.title}`));
        return { over, lines: new Set(boxes.map((b) => Math.round(b.box.top))).size };
    });
    await expect.poll(drawn).toEqual({ over: [], lines: 3 });
    // the calendar settles: a spacer that stays does not make it draw again and again
    const updates = await calendar.evaluate((el) => new Promise((done) => { setTimeout(() => done(el.updates), 500); }));
    expect(updates).toBeLessThan(6);
    await expect(example.locator(".udec-spacer").first()).toBeHidden();
    // moved away, the short event needs no room
    await calendar.evaluate((el) => {
        const event = el.calendar.getEventById("Check");
        const day = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, d.getHours(), d.getMinutes());
        el.calendar.updateEvent({ ...event, start: day(event.start), end: day(event.end) });
    });
    await expect.poll(drawn).toEqual({ over: [], lines: 2 });
    // the count of hidden events names the reader's events only
    await example.getByRole("searchbox").fill("nothing like this");
    await expect(example.locator(".udec-status")).toContainText("4");
    await example.getByRole("searchbox").fill("");
    // events before the shown range take no room in it; two without a length at one time stand apart
    await calendar.evaluate((el) => {
        const ec = el.calendar;
        const first = ec.getView().currentStart;
        const at = (day, minutes) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + day, 9, minutes);
        const [{ children, id }] = ec.getOption("resources");
        const event = (n, title, start, end) => ({ id: title, layoutGroup: String(n), title, start, end, resourceIds: [children?.[0]?.id ?? id], classNames: ["udec-event", "udec-type-1"], extendedProps: { type: "Backup", subtitle: "", search: "" } });
        const old = Array.from({ length: 30 }, (_, i) => event(i, `Old ${i}`, at(-1 - i, 0), at(-1 - i, 5)));
        ec.setOption("events", [...old, event(30, "Long", at(0, 0), at(0, 300)), event(31, "Note", at(0, 0), at(0, 0)), event(32, "Mark", at(0, 0), at(0, 0)), event(33, "Next", at(1, 0), at(1, 60))]);
    });
    await expect(chips).toHaveCount(4);
    await expect.poll(drawn).toEqual({ over: [], lines: 3 });
    // other views have no spacers
    await example.locator(".udec-views").getByRole("button", { name: "List", exact: true }).click();
    await expect(example.locator(".udec-spacer")).toHaveCount(0);
    await expect(chips).toHaveCount(4);
});

// the month of the first example, with `count` events on each of `days` and the font size of a PSU app
async function openMonth(page) {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-views").getByRole("button", { name: "Month", exact: true }).click();
    const frame = (style) => example.evaluate((el, s) => Object.entries(s).forEach(([k, v]) => el.style.setProperty(k, v)), style);
    await frame({ "--psu-calendar-font-size": "14px" });
    const show = (days, count) => example.locator(".udec-calendar").evaluate((el, [dates, n]) => {
        const event = (day, i) => ({ id: `${day}-${i}`, title: `Backup ${i}`, start: `${day}T08:${String(i).padStart(2, "0")}`, end: `${day}T09:30`, resourceIds: [], classNames: ["udec-event", "udec-type-1"], extendedProps: { type: "Backup", subtitle: "", search: "" } });
        el.calendar.setOption("date", dates[0]);
        el.calendar.setOption("events", dates.flatMap((day) => Array.from({ length: n }, (_, i) => event(day, i))));
    }, [days, count]);
    const more = (n) => example.getByRole("button", { name: `+${n} more`, exact: true });
    const scrolls = () => example.locator(".udec-ec-main").evaluate((e) => e.scrollHeight - e.clientHeight > 1);
    // the events drawn whole between the day's number and its link
    const drawn = (date) => example.evaluate((el, day) => {
        const cell = el.querySelector(`time[datetime="${day}"]`).closest(".udec-ec-day");
        const top = cell.querySelector(".udec-ec-day-head").getBoundingClientRect().bottom;
        const bottom = cell.querySelector(".udec-ec-day-foot").getBoundingClientRect().top;
        return [...el.querySelectorAll(".udec-event")].filter((e) => getComputedStyle(e).visibility !== "hidden").map((e) => e.getBoundingClientRect())
            .filter((r) => r.top >= top - 1 && r.bottom <= bottom + 1).length;
    }, date);
    return { example, frame, show, more, scrolls, drawn };
}

test("Event calendar: a full day of the month shows three events above its link, two in a month of six weeks and in a narrow calendar", async ({ page }) => {
    const { example, frame, show, more, scrolls, drawn } = await openMonth(page);
    await frame({ "--psu-calendar-height": "680px" });
    await show(["2026-12-09"], 25);
    await expect.poll(() => drawn("2026-12-09"), "five weeks").toBe(3);
    await expect(more(22)).toBeVisible();
    expect(await scrolls()).toBe(false);
    await more(22).click();
    await expect(example.getByRole("dialog").locator(".udec-event")).toHaveCount(25);
    await page.keyboard.press("Escape");

    await show(["2026-08-12"], 25);
    await expect.poll(() => drawn("2026-08-12"), "six weeks").toBe(2);
    await expect(more(23)).toBeVisible();
    expect(await scrolls()).toBe(false);
    await show(["2026-08-12"], 3);
    await expect.poll(() => drawn("2026-08-12"), "three events need no link").toBe(3);

    await show(["2026-08-12"], 25);
    await frame({ width: "340px" });
    await expect.poll(() => drawn("2026-08-12"), "a narrow calendar").toBe(2);
    // the word is out of sight, the name keeps it
    await expect(more(23)).toHaveText("+23 more");
    const word = more(23).locator(".udec-more-word");
    expect(await word.evaluate((e) => e.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
    // the calendar is narrow beside a wide panel, in a frame that is not
    await frame({ width: "780px", "--psu-calendar-panel-width": "380px" });
    await expect.poll(() => example.locator(".udec-calendar").evaluate((e) => e.clientWidth)).toBeLessThan(420);
    expect(await word.evaluate((e) => e.getBoundingClientRect().width)).toBeLessThanOrEqual(1);
});

test("Event calendar: a height that follows the content (-Height auto) shows the whole month", async ({ page }) => {
    const { example, frame, show, scrolls, drawn } = await openMonth(page);
    await frame({ "--psu-calendar-height": "auto" });
    await show(["2026-08-12"], 25);
    await expect.poll(() => drawn("2026-08-12")).toBeGreaterThanOrEqual(2);
    expect(await scrolls()).toBe(false);
    await expect(example.locator('time[datetime="2026-08-31"]')).toBeVisible();
});

test("Event calendar: a low month scrolls and keeps two events a day; the day's list and what the keyboard reaches stay in sight", async ({ page, browserName }) => {
    const { example, frame, show, more, scrolls, drawn } = await openMonth(page);
    await frame({ "--psu-calendar-height": "360px" });
    await show(["2026-08-12", "2026-08-31"], 25);
    await expect.poll(() => drawn("2026-08-12")).toBe(2);
    expect(await scrolls()).toBe(true);
    const inSight = (locator) => locator.evaluate((e) => {
        const main = e.closest(".udec-ec-main");
        const r = e.getBoundingClientRect();
        return r.top >= main.querySelector(".udec-ec-header").getBoundingClientRect().bottom - 1 && r.bottom <= main.getBoundingClientRect().bottom + 1;
    });
    // the first and the last week: the list opens above and below what is in sight
    for (const link of [more(23).first(), more(23).last()]) {
        await link.click();
        await expect.poll(() => inSight(example.getByRole("dialog"))).toBe(true);
        const last = example.getByRole("dialog").locator(".udec-event").last();
        await last.scrollIntoViewIfNeeded();
        expect(await inSight(last), "the list scrolls to its last event").toBe(true);
        await page.keyboard.press("Escape");
        await expect(example.getByRole("dialog")).toHaveCount(0);
    }
    // back from the last link to the one above; Firefox leaves out the scroll padding when it moves the focus
    await more(23).last().focus();
    await page.keyboard.press(browserName === "webkit" ? "Alt+Shift+Tab" : "Shift+Tab");
    await expect(more(23).first()).toBeFocused();
    if (browserName !== "firefox") expect(await inSight(more(23).first())).toBe(true);
});

test.describe("in a time zone with daylight-saving time", () => {
    test.use({ timezoneId: "Europe/Berlin" });
    test("Event calendar: a short event beside the repeated hour does not make the timeline draw without end", async ({ page }) => {
        await openPage(page, "/eventcalendar/");
        const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
        await example.locator(".udec-views").getByRole("button", { name: "Timeline", exact: true }).click();
        const updates = await example.locator(".udec-calendar").evaluate((el) => new Promise((done) => {
            const ec = el.calendar;
            const [{ children, id }] = ec.getOption("resources");
            const event = (n, start, end) => ({ id: n, layoutGroup: n, title: n, start: `2027-10-31T${start}`, end: `2027-10-31T${end}`, resourceIds: [children?.[0]?.id ?? id], classNames: ["udec-event"], extendedProps: { type: "", subtitle: "", search: "" } });
            ec.setOption("date", "2027-10-31");
            ec.setOption("events", [event("0", "01:40", "01:50"), event("1", "01:50", "05:00")]);
            let count = 0;
            const updated = ec.getOption("eventAllUpdated");
            ec.setOption("eventAllUpdated", (info) => { count++; updated(info); });
            setTimeout(() => done(count), 1000);
        }));
        await expect(example.locator(".udec-spacer")).toHaveCount(1);
        expect(updates).toBeLessThan(6);
    });
});

test("Event calendar: the divider moves with the arrow keys, Home, End and a drag, and is gone while the panel is collapsed", async ({ page }) => {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    const divider = example.getByRole("separator");
    // its value is the panel's share, the pane it controls
    const share = async () => Number(await divider.getAttribute("aria-valuenow"));
    await expect(example.locator(`#${await divider.getAttribute("aria-controls")}`)).toHaveClass(/udec-panel/);
    const calendarWidth = () => example.locator(".udec-calendar").evaluate((e) => e.getBoundingClientRect().width);
    await divider.focus();
    const start = await share();
    const before = await calendarWidth();
    await page.keyboard.press("ArrowLeft");
    await expect.poll(share).toBe(start + 2);
    await expect.poll(calendarWidth).toBeLessThan(before);
    const panelWidth = () => example.locator(".udec-panel").evaluate((e) => e.getBoundingClientRect().width);
    await page.keyboard.press("Home");
    await expect.poll(share).toBe(Number(await divider.getAttribute("aria-valuemin")));
    const least = await panelWidth();
    await page.keyboard.press("End");
    await expect.poll(share).toBe(Number(await divider.getAttribute("aria-valuemax")));
    await expect.poll(panelWidth).toBeGreaterThan(least);
    // a drag to the middle of the frame, near the divider's top, which is in the window
    await divider.scrollIntoViewIfNeeded();
    const box = await divider.boundingBox();
    const frame = await example.locator(".udec-body").boundingBox();
    const y = box.y + 40;
    await page.mouse.move(box.x + box.width / 2, y);
    await page.mouse.down();
    await page.mouse.move(frame.x + frame.width / 2, y, { steps: 6 });
    await page.mouse.up();
    await expect.poll(share).toBeGreaterThanOrEqual(48);
    await expect.poll(share).toBeLessThanOrEqual(52);
    const dragged = await share();
    await example.getByRole("button", { name: "Hide details" }).click();
    await expect(example.getByRole("separator")).toHaveCount(0);
    await example.getByRole("button", { name: "Show details" }).click();
    await expect.poll(share).toBe(dragged);
    // collapsed again, a click on an event opens the panel with it, the divider where it was
    await example.getByRole("button", { name: "Hide details" }).click();
    await example.locator(".udec-event", { hasText: "Patch window Ring 0" }).click();
    await expect(example.locator(".udec-panel-title")).toHaveText("Patch window Ring 0");
    await expect(page.locator(".psu-event pre")).toContainText('"title": "Patch window Ring 0"');
    await expect.poll(share).toBe(dragged);
    // and Enter on a focused event does the same
    await example.getByRole("button", { name: "Hide details" }).click();
    await example.locator(".udec-event", { hasText: "Patch window Ring 1" }).focus();
    await page.keyboard.press("Enter");
    await expect(example.locator(".udec-panel-title")).toHaveText("Patch window Ring 1");
});

// opens the calendar with an -OnDelete whose script answers when the test says so: `finish(id, failed)`
// answers as PSU does. The page passes setState back as props, as PSU does (charts.jsx WithState):
// `send(change)` is Set-UDEventCalendarData with the changed rows, `remount` a mount with the same props.
async function openWithDelete(page) {
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.evaluate((root) => {
        const calls = {};
        const failed = '[{"errorRecords":[{"location":""}],"type":"error","refreshInterval":0}]';
        let fiber = root[Object.keys(root).find((k) => k.startsWith("__reactFiber$"))];
        while (!fiber.memoizedProps?.setState) fiber = fiber.return;
        const { setState, events } = fiber.memoizedProps;
        const outer = fiber.return.memoizedProps;
        window.deletes = {
            finish: (id, fails) => calls[id](fails ? failed : "[]"),
            // -OnChange, which switches moving on
            editable: () => {
                setState({ onChange: () => {} });
                window.deletes.remount();
            },
            // -LoadEvents, used from a mount on; `loadFails` makes its script fail
            load: () => {
                setState({ loadEvents: async () => window.deletes.loadFails ? failed : JSON.stringify(events) });
                window.deletes.remount();
            },
            send: (change) => setState({ events: new Function("events", `return ${change}`)(events) }),
            remount: () => {
                const { Component } = outer;
                outer.Component = (props) => Component(props);
                setState({});
            }
        };
        setState({ onDelete: ({ id }) => new Promise((resolve) => { calls[id] = resolve; }) });
    });
    const event = (name) => example.locator(".udec-event", { hasText: name });
    return {
        example,
        event,
        status: example.locator(".udec-status"),
        title: example.locator(".udec-panel-title"),
        remove: example.getByRole("button", { name: "Delete" }),
        finish: (id, fails) => page.evaluate(([id, fails]) => window.deletes.finish(id, fails), [id, fails]),
        send: (change) => page.evaluate((change) => window.deletes.send(change), change),
        // all the calendar knows, in its order: what the grid draws and an export writes
        events: () => example.locator(".udec-calendar").evaluate((e) => JSON.stringify(e.calendar.getEvents()))
    };
}

test("Event calendar: an event comes back to its place when the -OnDelete script fails, and the status line names it", async ({ page }) => {
    const errors = collectErrors(page);
    const { example, event, status, title, remove, finish, events } = await openWithDelete(page);
    const [first, second] = ["Patch window Ring 0", "Patch window Ring 1"];
    await event(first).click();
    // in the grid, which the status line moves down
    const box = () => event(first).evaluate((e) => {
        const grid = e.closest(".udec-calendar").getBoundingClientRect();
        const { left, top, width } = e.getBoundingClientRect();
        return [left - grid.left, top - grid.top, width].map(Math.round).concat(e.className);
    });
    await expect(event(first)).toHaveClass(/udec-selected/);
    const before = { box: await box(), events: await events() };
    await remove.click();
    await expect(event(first)).toHaveCount(0);
    await expect(example.locator(".udec-panel")).toContainText("Deleted.");
    await finish("p0", true);
    await expect(status).toContainText(first);
    await expect(status).toBeInViewport();
    await expect(title).toHaveText(first);
    await expect(example.locator(".udec-panel")).toContainText("Team Windows");
    await expect.poll(box).toEqual(before.box);
    expect(await events()).toBe(before.events);
    // the focus is back in the panel, on the title: a Space to scroll does not delete the event again
    await expect(title).toBeFocused();
    await page.keyboard.press("Space");
    await expect(event(first)).toHaveCount(1);
    await remove.click();
    await expect(event(first)).toHaveCount(0);
    await expect(status).toBeEmpty();
    // another event opened before the script fails stays open; its selection takes "Deleted." away
    await event(second).click();
    await finish("p0", true);
    await expect(event(first)).toHaveCount(1);
    await expect(status).toContainText(first);
    await expect(title).toHaveText(second);
    // the next selection clears the line; a script that ran leaves the event out, without a message
    await event(first).click();
    await expect(status).toBeEmpty();
    await remove.click();
    await finish("p0", false);
    await expect(event(first)).toHaveCount(0);
    await expect(status).toBeEmpty();
    await expect(example.locator(".udec-panel")).toContainText("Deleted.");
    expect(errors).toEqual([]);
});

test("Event calendar: two deletes that fail are both named, both events are back in their order", async ({ page }) => {
    const { event, status, title, remove, finish, events } = await openWithDelete(page);
    const [first, second] = ["Patch window Ring 0", "Patch window Ring 1"];
    const before = await events();
    await event(first).click();
    await remove.click();
    await event(second).click();
    await remove.click();
    // the one the panel does not speak of comes back without a selection
    await finish("p0", true);
    await expect(status).toContainText(first);
    await expect(title).toHaveCount(0);
    await finish("p1", true);
    await expect(status).toContainText(first);
    await expect(status).toContainText(second);
    await expect(title).toHaveText(second);
    expect(await events()).toBe(before);
    // the later event deleted first, and its script fails first
    await remove.click();
    await event(first).click();
    await remove.click();
    await finish("p1", true);
    await finish("p0", true);
    await expect(status).toContainText(second);
    await expect(title).toHaveText(first);
    expect(await events()).toBe(before);
});

test("Event calendar: a failed delete does not hide that a search matches nothing or that the events could not be loaded", async ({ page }) => {
    const { example, event, status, remove, finish } = await openWithDelete(page);
    const name = "Patch window Ring 0";
    await event(name).click();
    await remove.click();
    await finish("p0", true);
    await expect(status).toContainText(name);
    const search = example.getByRole("searchbox");
    await search.fill("no such event");
    await expect(status).toHaveText(/^No events match.*Patch window Ring 0.*deleted\.$/);
    await search.fill("");
    await expect(status).toHaveText(/^"Patch window Ring 0/);
    // with -LoadEvents, in a range whose load fails
    await remounted(example, () => page.evaluate(() => window.deletes.load()));
    await event(name).click();
    await remove.click();
    await finish("p0", true);
    await expect(status).toHaveText(/^"Patch window Ring 0/);
    await page.evaluate(() => { window.deletes.loadFails = true; });
    await example.getByRole("button", { name: /^Next/ }).click();
    await expect(status).toHaveText(/^The events could not be loaded\..*Patch window Ring 0.*deleted\.$/);
});

test("Event calendar: a failed delete shows with the panel collapsed, and at phone width with long details", async ({ page }) => {
    const { example, event, status, title, remove, finish, send } = await openWithDelete(page);
    const name = "Patch window Ring 0";
    await event(name).click();
    await remove.click();
    await example.getByRole("button", { name: "Hide details" }).click();
    await finish("p0", true);
    await expect(status).toContainText(name);
    await expect(status).toBeInViewport();
    await page.setViewportSize({ width: 390, height: 700 });
    await send('events.map((e) => ({ ...e, details: [{ label: "Plan", kind: "list", items: Array.from({ length: 80 }, (_, i) => `Step ${i}`) }] }))');
    await expect(status).toBeEmpty();
    await event(name).click();
    await remove.click();
    await finish("p0", true);
    await expect(title).toHaveText(name);
    await expect(status).toContainText(name);
    await expect(status).toBeInViewport();
});

test("Event calendar: rows PowerShell sends while -OnDelete runs win over the event put back", async ({ page }) => {
    const { example, event, status, title, remove, finish, send } = await openWithDelete(page);
    const name = "Patch window Ring 0";
    const panel = example.locator(".udec-panel");
    // refused without an error: the stored rows bring the event back, and "Deleted." goes
    await event(name).click();
    await remove.click();
    await expect(panel).toContainText("Deleted.");
    await send("[...events]");
    await expect(event(name)).toHaveCount(1);
    await expect(panel).not.toContainText("Deleted.");
    await finish("p0", false);
    await expect(event(name)).toHaveCount(1);
    // the rows leave it out, then the script fails at something else: it is deleted
    await event(name).click();
    await remove.click();
    await send('events.filter((e) => e.id !== "p0")');
    await finish("p0", true);
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
    await expect(event(name)).toHaveCount(0);
    await expect(status).toBeEmpty();
    await expect(title).toHaveCount(0);
});

test("Event calendar: in the timeline a deleted short event takes its spacer away, and gets it back when the script fails", async ({ page }) => {
    const { example, event, status, remove, finish, send } = await openWithDelete(page);
    const calendar = example.locator(".udec-calendar");
    await example.locator(".udec-views").getByRole("button", { name: "Timeline", exact: true }).click();
    // three events after each other in one row, the first two shorter than their chips
    await send(`[["Restart", "09:00", "09:05"], ["Check", "09:05", "09:10"], ["Backup", "09:10", "15:00"]].map(([title, from, to]) => {
        const day = events[0].start.slice(0, 10);
        return { ...events[0], id: title, title, start: day + "T" + from + ":00", end: day + "T" + to + ":00" };
    })`);
    const listed = () => calendar.evaluate((e) => e.calendar.getEvents().map((x) => (x.id.startsWith("udec-spacer:") ? "spacer" : x.id)).join(" "));
    // the lines the chips stand on: one that covers no other needs none of its own
    const lines = () => example.locator(".udec-event").evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
    await expect.poll(listed).toBe("Restart Check Backup spacer spacer");
    await expect.poll(lines).toBe(3);
    await event("Restart").click();
    await remove.click();
    await expect.poll(listed).toBe("Check Backup spacer");
    await expect.poll(lines).toBe(2);
    // the first delete still runs when the second fails: only the second is back
    await event("Check").click();
    await remove.click();
    await expect.poll(listed).toBe("Backup");
    await finish("Check", true);
    await expect.poll(listed).toBe("Check Backup spacer");
    await finish("Restart", true);
    await expect.poll(listed).toBe("Restart Check Backup spacer spacer");
    await expect.poll(lines).toBe(3);
    // the message and the count name the reader's events only
    await expect(status).toHaveText('"Check" could not be deleted. "Restart" could not be deleted.');
    await example.getByRole("searchbox").fill("nothing like this");
    await expect(status).toContainText("3");
});

test("Event calendar: a remount while -OnDelete runs, as PSU does on a theme switch, keeps the message", async ({ page }) => {
    const { example, event, status, remove, finish } = await openWithDelete(page);
    const name = "Patch window Ring 0";
    await event(name).click();
    await remove.click();
    await remounted(example, () => page.evaluate(() => window.deletes.remount()));
    await finish("p0", true);
    await expect(event(name)).toHaveCount(1);
    await expect(status).toContainText(name);
    // and a remount after the failure
    await remounted(example, () => page.evaluate(() => window.deletes.remount()));
    await expect(status).toContainText(name);
});

test("Event calendar: the first move of the divider starts at the panel's width, and the divider gets back to it", async ({ page }) => {
    // enlarged on a wide window, the panel's 340 px are less than 20 % of the width
    await page.setViewportSize({ width: 3000, height: 900 });
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    const divider = example.getByRole("separator");
    const panelWidth = () => example.locator(".udec-panel").evaluate((e) => e.getBoundingClientRect().width);
    const near = (width) => expect.poll(async () => Math.abs(await panelWidth() - width)).toBeLessThan(1.5);
    await example.getByRole("button", { name: "Enlarge" }).click();
    const first = await panelWidth();
    expect(first / 3000).toBeLessThan(0.2);
    // from the divider's edge, not its middle: it does not jump to the pointer either
    const box = await divider.boundingBox();
    const x = box.x + 1;
    const y = box.y + 40;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x - 5, y);
    await near(first + 5);
    await page.mouse.move(x - 400, y, { steps: 4 });
    await near(first + 400);
    await page.mouse.move(x + 200, y, { steps: 4 });
    await near(first);
    await page.mouse.up();
    // the keys: a step of 2 %, and Home is the first width
    await divider.focus();
    await page.keyboard.press("ArrowLeft");
    await near(first + 60);
    await page.keyboard.press("Home");
    await near(first);
    expect(await divider.getAttribute("aria-valuenow")).toBe(await divider.getAttribute("aria-valuemin"));
    // back at the first width the panel follows its token again, also in a smaller window
    await page.setViewportSize({ width: 1200, height: 900 });
    await near(first);
    // a panel that stays moved keeps its least share when the window gets smaller
    await page.setViewportSize({ width: 3000, height: 900 });
    await page.keyboard.press("ArrowLeft");
    await near(first + 60);
    await page.setViewportSize({ width: 1200, height: 900 });
    await expect.poll(async () => await panelWidth() / await example.locator(".udec-body").evaluate((e) => e.getBoundingClientRect().width)).toBeCloseTo(0.2, 2);
    await expect(divider).toHaveAttribute("aria-valuenow", "20");
});

// the panel's width token as an app may set it, and a right-to-left page; each in the enlarged calendar
for (const { name, token, dir, width } of [
    { name: "a token over 60 % of the frame", token: "900px", width: 1300 },
    { name: "a token that is a track size", token: "minmax(300px, 25%)", width: 1400 },
    { name: "a flexible token", token: "1fr", width: 1400 },
    { name: "a right-to-left page", dir: "rtl", width: 1400 }
]) {
    test(`Event calendar: the divider starts at the panel's width and gets back to it: ${name}`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await openPage(page, "/eventcalendar/");
        const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
        await example.evaluate((e, { token, dir }) => {
            if (token) e.style.setProperty("--psu-calendar-panel-width", token);
            if (dir) e.dir = dir;
        }, { token, dir });
        await example.getByRole("button", { name: "Enlarge" }).click();
        const divider = example.getByRole("separator");
        const widthOf = (part) => example.locator(part).evaluate((e) => e.getBoundingClientRect().width);
        const near = (px) => expect.poll(async () => Math.abs(await widthOf(".udec-panel") - px)).toBeLessThan(1.5);
        const announced = async () => expect.poll(async () => Number(await divider.getAttribute("aria-valuenow"))).toBe(Math.round(await widthOf(".udec-panel") / await widthOf(".udec-body") * 100));
        const first = await widthOf(".udec-panel");
        await announced();
        // towards the calendar: right on a right-to-left page, where the panel is on the left. The wide
        // panel is at its limit, so it goes the other way
        const box = await divider.boundingBox();
        const y = box.y + 40;
        const change = first / await widthOf(".udec-body") > 0.6 ? -50 : 50;
        const dx = dir === "rtl" ? change : -change;
        await page.mouse.move(box.x + 2, y);
        await page.mouse.down();
        await page.mouse.move(box.x + 2 + dx / 10, y);
        await near(first + change / 10);
        await page.mouse.move(box.x + 2 + dx, y);
        await near(first + change);
        await announced();
        // still beside the calendar, which fills the rest
        expect(await widthOf(".udec-main") + await widthOf(".udec-divider") + await widthOf(".udec-panel")).toBeCloseTo(await widthOf(".udec-body"), 0);
        await page.mouse.move(box.x + 2, y);
        await near(first);
        await page.mouse.up();
        await expect(example.locator(".udec-body")).not.toHaveAttribute("data-split");
        // an arrow key moves the divider where it points
        const x = async () => (await divider.boundingBox()).x;
        const from = await x();
        await divider.focus();
        await page.keyboard.press("ArrowRight");
        await expect.poll(x).toBeGreaterThan(from + 5);
        await page.keyboard.press("ArrowLeft");
        await near(first);
        await announced();
    });
}

test("Event calendar: after a resize the divider gets back to the width a relative token gives now, by a drag and by the arrow keys", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.evaluate((e) => e.style.setProperty("--psu-calendar-panel-width", "30%"));
    await example.getByRole("button", { name: "Enlarge" }).click();
    const divider = example.getByRole("separator");
    const body = example.locator(".udec-body");
    const share = () => example.locator(".udec-panel").evaluate((e) => e.getBoundingClientRect().width / e.parentElement.getBoundingClientRect().width * 100);
    await divider.focus();
    await page.keyboard.press("End");
    await page.setViewportSize({ width: 2000, height: 900 });
    await expect.poll(share).toBeCloseTo(60, 0);
    // the limits follow the token's width: 70 % of a frame that was half as wide
    await example.evaluate((e) => e.style.setProperty("--psu-calendar-panel-width", "70%"));
    await page.setViewportSize({ width: 1900, height: 900 });
    await expect(divider).toHaveAttribute("aria-valuemax", "70");
    await example.evaluate((e) => e.style.setProperty("--psu-calendar-panel-width", "30%"));
    await page.setViewportSize({ width: 2000, height: 900 });
    await expect(divider).toHaveAttribute("aria-valuemax", "60");
    // the token's width at the size before the resize is nothing special now
    const drag = async (to) => {
        const box = await divider.boundingBox();
        const frame = await body.boundingBox();
        await page.mouse.move(box.x + 1, box.y + 40);
        await page.mouse.down();
        await page.mouse.move(box.x + 1 - (to - await share()) / 100 * frame.width, box.y + 40, { steps: 4 });
        await page.mouse.up();
    };
    await drag(22);
    await expect.poll(share).toBeCloseTo(22, 0);
    await expect(body).toHaveAttribute("data-split");
    // a drag to a few pixels beside the token's width lands on it
    await drag(30.1);
    await expect(body).not.toHaveAttribute("data-split");
    await expect.poll(share).toBeCloseTo(30, 1);
    // from the least width the steps would pass it: 20, 22 ... 28, 30 at 30 %, so use an odd one
    await example.evaluate((e) => e.style.setProperty("--psu-calendar-panel-width", "24.7%"));
    await page.keyboard.press("Home");
    await expect.poll(share).toBeCloseTo(20, 1);
    for (const step of [22, 24, 24.7]) {
        await page.keyboard.press("ArrowLeft");
        await expect.poll(share).toBeCloseTo(step, 1);
    }
    await expect(body).not.toHaveAttribute("data-split");
    await page.keyboard.press("ArrowLeft");
    await expect.poll(share).toBeCloseTo(26.7, 1);
});

test("Event calendar: moving the divider leaves the panel's content and what is scrolled as they are, and other keys do nothing", async ({ page }) => {
    await page.setViewportSize({ width: 1400, height: 900 });
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.locator(".udec-event", { hasText: "Patch window Ring 0" }).click();
    // a form and a frame as -DetailContent can return them, long enough to scroll
    await example.locator(".udec-panel-body").evaluate((e) => {
        const content = document.createElement("div");
        content.innerHTML = '<input type="radio" name="when" value="a"><input type="radio" name="when" value="b"><iframe srcdoc="x"></iframe><div style="height: 1500px"></div>' + "Long text that wraps. ".repeat(80);
        window.loads = 0;
        content.querySelector("iframe").addEventListener("load", () => { window.loads += 1; });
        e.append(content);
        window.added = 0;
        new MutationObserver((records) => { window.added += records.flatMap((r) => [...r.addedNodes]).filter((n) => n.nodeType === 1).length; }).observe(e.closest(".udec"), { childList: true, subtree: true });
    });
    const divider = example.getByRole("separator");
    await expect.poll(() => page.evaluate(() => window.loads)).toBe(1);
    // a token as wide as the frame allows, and the calendar scrolled to its end: measuring the token's
    // width gives the calendar another width for a moment
    await example.evaluate((e) => e.style.setProperty("--psu-calendar-panel-width", "300px"));
    await divider.focus();
    await page.keyboard.press("End");
    await example.locator('input[value="b"]').check();
    const state = () => example.evaluate((e) => {
        const [panel, calendar] = [e.querySelector(".udec-panel-body"), e.querySelector(".udec-ec-main")];
        return { radio: e.querySelector("input[name=when]:checked")?.value, panel: Math.round(panel.scrollTop), calendar: Math.round(calendar.scrollLeft), loads: window.loads, added: window.added };
    });
    await example.evaluate((e) => {
        e.querySelector(".udec-panel-body").scrollTop = 1e6;
        e.querySelector(".udec-ec-main").scrollLeft = 1e6;
        window.added = 0;
    });
    await divider.focus();
    const before = await state();
    expect(before.panel).toBeGreaterThan(100);
    expect(before.calendar).toBeGreaterThan(100);
    // End at the end: measured, but nothing moves
    await page.keyboard.press("End");
    expect(await state()).toEqual(before);
    // the same for a press on the divider that moves by nothing
    const box = await divider.boundingBox();
    const y = Math.max(box.y, 0) + 40;
    await page.mouse.move(box.x + 1, y);
    await page.mouse.down();
    await page.mouse.up();
    expect(await state()).toEqual(before);
    // a step and a drag that do move: the content stays the same, and the calendar's place too, which has more room to scroll
    await example.evaluate((e) => { e.querySelector(".udec-panel-body").scrollTop = 200; e.querySelector(".udec-ec-main").scrollLeft = 300; });
    await page.keyboard.press("ArrowRight");
    await page.mouse.move(box.x + 30, y);
    await page.mouse.down();
    await page.mouse.move(box.x + 60, y, { steps: 3 });
    await page.mouse.up();
    expect(await state()).toMatchObject({ radio: "b", panel: 200, calendar: 300, loads: 1, added: 0 });
    // a key the divider does not take measures nothing
    const touched = await example.locator(".udec-body").evaluate(async (e) => {
        let count = 0;
        const observer = new MutationObserver((records) => { count += records.length; });
        observer.observe(e, { attributes: true, attributeFilter: ["data-split"] });
        e.querySelector("[role=separator]").dispatchEvent(new KeyboardEvent("keydown", { key: "Shift", bubbles: true }));
        await new Promise((done) => setTimeout(done, 50));
        observer.disconnect();
        return count;
    });
    expect(touched).toBe(0);
});

test("Event calendar: a panel token wider than the frame leaves the calendar 20 % once the divider moves", async ({ page }) => {
    await page.setViewportSize({ width: 1000, height: 900 });
    await openPage(page, "/eventcalendar/");
    const example = page.locator('[data-example="which-maintenance-windows-overlap-this-week"] .udec');
    await example.evaluate((e) => e.style.setProperty("--psu-calendar-panel-width", "1500px"));
    await example.getByRole("button", { name: "Enlarge" }).click();
    // announced as the whole width, not more
    await expect(example.getByRole("separator")).toHaveAttribute("aria-valuenow", "100");
    await example.getByRole("separator").focus();
    await page.keyboard.press("End");
    const share = () => example.locator(".udec-main").evaluate((e) => e.getBoundingClientRect().width / e.parentElement.getBoundingClientRect().width);
    await expect.poll(share).toBeCloseTo(0.2, 2);
});
