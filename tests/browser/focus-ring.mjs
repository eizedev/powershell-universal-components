// Whether every control of a component shows its whole focus ring: Tab walks through the component, and
// for each control the ring's pixels are read from a screenshot at three points of each of its four edges.
// An ancestor that clips the ring (overflow), or a neighbour painted over it, shows another colour
// there. The component itself must not overflow. Used by the specs of the site and the PSU specs.
import { unzlibSync } from "fflate";

/** A PNG as { width, height, pixel(x, y) -> [r, g, b] }: 8-bit RGB or RGBA, not interlaced (Playwright's). */
export function decodePng(buffer) {
    const bytes = new Uint8Array(buffer);
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let width = 0;
    let height = 0;
    let channels = 0;
    const idat = [];
    for (let at = 8; at < bytes.length;) {
        const length = view.getUint32(at);
        const type = String.fromCharCode(...bytes.subarray(at + 4, at + 8));
        const data = bytes.subarray(at + 8, at + 8 + length);
        if (type === "IHDR") {
            width = view.getUint32(at + 8);
            height = view.getUint32(at + 12);
            if (data[8] !== 8 || data[12] !== 0) throw new Error("only 8-bit, not interlaced PNGs");
            channels = { 2: 3, 6: 4 }[data[9]];
            if (!channels) throw new Error(`PNG colour type ${data[9]}`);
        } else if (type === "IDAT") {
            idat.push(data);
        }
        at += 12 + length;
    }
    const raw = unzlibSync(Buffer.concat(idat.map((d) => Buffer.from(d))));
    const stride = width * channels;
    const out = new Uint8Array(height * stride);
    // undo the per-row filters (PNG specification, section 9)
    for (let y = 0; y < height; y++) {
        const filter = raw[y * (stride + 1)];
        const row = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
        for (let x = 0; x < stride; x++) {
            const a = x >= channels ? out[y * stride + x - channels] : 0;
            const b = y > 0 ? out[(y - 1) * stride + x] : 0;
            const c = x >= channels && y > 0 ? out[(y - 1) * stride + x - channels] : 0;
            const p = a + b - c;
            const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c;
            const add = [0, a, b, (a + b) >> 1, paeth][filter];
            out[y * stride + x] = (row[x] + add) & 0xff;
        }
    }
    return { width, height, pixel: (x, y) => [...out.subarray(y * stride + x * channels, y * stride + x * channels + 3)] };
}

/** The focused element's ring: its box, the outline's colour, and where the ring's middle lies from the box. */
function ringOf(rootSelector) {
    const el = document.activeElement;
    const root = document.querySelector(rootSelector);
    if (!el || !root || !root.contains(el) || el === root) return null;
    const own = getComputedStyle(el);
    // an event draws it on a layer of its own box, over its texts
    const layer = getComputedStyle(el, "::after");
    const cs = own.outlineStyle === "none" && layer.content !== "none" && layer.inset === "0px" ? layer : own;
    const r = el.getBoundingClientRect();
    const width = parseFloat(cs.outlineWidth) || 0;
    const name = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("placeholder") || el.tagName).trim().slice(0, 40);
    return {
        name: `${el.className && typeof el.className === "string" ? el.className.split(" ")[0] : el.tagName} "${name}"`,
        visible: el.matches(":focus-visible") && cs.outlineStyle !== "none" && width > 0,
        colour: (cs.outlineColor.match(/\d+(\.\d+)?/g) || []).slice(0, 3).map(Number),
        // how far apart a dashed ring's dashes can be: a dash and a gap, each up to three times its width
        dashes: cs.outlineStyle === "dashed" ? 6 * width : 0,
        // the ring's middle line, from the border box: outside for a positive offset, inside for a negative one
        middle: (parseFloat(cs.outlineOffset) || 0) + width / 2,
        box: { x: r.x, y: r.y, width: r.width, height: r.height },
        // the corners' radius, at most half the shorter side (a chip's round ends): the ring follows it
        radius: Math.min(parseFloat(own.borderTopLeftRadius) || 0, r.width / 2, r.height / 2),
        view: scrollView(el, root),
        scroller: !el.matches("button, input, a[href], [tabindex]") && /(auto|scroll)/.test(cs.overflowX + cs.overflowY)
    };
    // the visible part of the nearest scrolling box, without its scroll padding (a sticky header or
    // column covers that): an event longer than the view, or one that starts before the shown range,
    // has edges no ring can show
    function scrollView(node, stop) {
        for (let a = node.parentElement; a && a !== stop; a = a.parentElement) {
            const s = getComputedStyle(a);
            if (/(auto|scroll)/.test(s.overflowX + s.overflowY)) {
                const b = a.getBoundingClientRect();
                const top = parseFloat(s.scrollPaddingTop) || 0;
                const left = parseFloat(s.scrollPaddingLeft) || 0;
                return { left: b.left + left, top: b.top + top, right: b.left + a.clientWidth, bottom: b.top + a.clientHeight };
            }
        }
        return null;
    }
}

/**
 * Tabs from the first focusable control inside `rootSelector` until the focus leaves it (or `max`
 * stops), and returns what failed: a control without a visible ring, a ring edge whose pixels are not
 * the outline's colour, the root wider than its box.
 */
export async function focusRingProblems(page, rootSelector, { max = 80, tolerance = 72 } = {}) {
    // WebKit on macOS tabs only to fields and links unless Option is held, as Safari does
    const tab = page.context().browser()?.browserType().name() === "webkit" ? "Alt+Tab" : "Tab";
    const problems = [];
    const overflow = await page.evaluate((sel) => { const r = document.querySelector(sel); return r.scrollWidth - r.clientWidth; }, rootSelector);
    if (overflow > 0) problems.push(`the component is ${overflow}px wider than its box`);
    // no smooth scrolling (a site may set it): the box read must be the box painted
    await page.addStyleTag({ content: "html, * { scroll-behavior: auto !important; }" });
    // the component near the top of the window, below the room an app's or a site's fixed bar takes
    await page.evaluate((sel) => { document.querySelector(sel).scrollIntoView({ block: "start", behavior: "instant" }); window.scrollBy({ top: -120, behavior: "instant" }); }, rootSelector);
    await page.evaluate((sel) => {
        const first = [...document.querySelector(sel).querySelectorAll('button, input, a[href], [tabindex="0"]')].find((e) => !e.disabled && e.getClientRects().length > 0);
        first?.focus({ focusVisible: true });
    }, rootSelector);
    // a programmatic focus may not count as keyboard focus: one Tab back and forth makes it so
    await page.keyboard.press(`Shift+${tab}`);
    await page.keyboard.press(tab);
    const seen = new Set();
    for (let i = 0; i < max; i++) {
        await waitForSidewaysScroll(page);
        // the browser scrolls the control into the window, not its ring: a ring at the window's edge
        // is not clipped by the component
        await page.evaluate(() => {
            const r = document.activeElement.getBoundingClientRect();
            if (r.bottom + 24 > innerHeight) window.scrollBy({ top: r.bottom + 24 - innerHeight, behavior: "instant" });
            else if (r.top < 120) window.scrollBy({ top: r.top - 120, behavior: "instant" });
        });
        await settled(page);
        const ring = await page.evaluate(ringOf, rootSelector);
        if (!ring) break;
        const key = `${ring.name}@${Math.round(ring.box.x)},${Math.round(ring.box.y)}`;
        if (seen.has(key)) break;
        seen.add(key);
        if (ring.scroller) {
            // Firefox makes a scrolling box a tab stop of its own; the frame clips the sides of its
            // ring, and it is not one of the component's controls
        } else if (!ring.visible) {
            problems.push(`${ring.name}: no focus ring`);
        } else {
            problems.push(...(await edgeProblems(page, ring, tolerance)));
        }
        await page.keyboard.press(tab);
    }
    return { problems, checked: seen.size };
}

/**
 * Waits until the browser has scrolled sideways to the focused control: a busy WebKit can do so some
 * frames after the focus moved. edgeProblems reports a control
 * that is still outside the window.
 */
async function waitForSidewaysScroll(page) {
    await page.waitForFunction(() => {
        const r = document.activeElement.getBoundingClientRect();
        return r.right > 0 && r.left < innerWidth;
    }, null, { timeout: 3000 }).catch((error) => { if (error.name !== "TimeoutError") throw error; });
}

/** Waits until the focused control stands still for two frames (the browser's own focus scroll). */
async function settled(page) {
    await page.evaluate(() => new Promise((done) => {
        let last = "";
        let still = 0;
        const step = () => {
            const r = document.activeElement.getBoundingClientRect();
            const now = `${r.x},${r.y},${r.width},${r.height},${scrollX},${scrollY}`;
            still = now === last ? still + 1 : 0;
            last = now;
            if (still >= 2) done(); else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    }));
}

/** The problems of the focused control's ring alone (a menu's item, which Tab does not reach). */
export async function focusedRingProblems(page, rootSelector, { tolerance = 72 } = {}) {
    await settled(page);
    const ring = await page.evaluate(ringOf, rootSelector);
    if (!ring) return ["the focus is not inside the component"];
    return ring.visible ? edgeProblems(page, ring, tolerance) : [`${ring.name}: no focus ring`];
}

async function edgeProblems(page, ring, tolerance) {
    const { box, middle } = ring;
    const pad = Math.ceil(Math.abs(middle)) + 4;
    const viewport = page.viewportSize();
    const clip = { x: Math.max(0, Math.floor(box.x - pad)), y: Math.max(0, Math.floor(box.y - pad)) };
    clip.width = Math.min(viewport.width - clip.x, Math.ceil(box.x + box.width + pad) - clip.x);
    clip.height = Math.min(viewport.height - clip.y, Math.ceil(box.y + box.height + pad) - clip.y);
    if (clip.width <= 0 || clip.height <= 0) return [`${ring.name}: out of the window, at ${Math.round(box.x)},${Math.round(box.y)} (${Math.round(box.width)} x ${Math.round(box.height)})`];
    const png = decodePng(await page.screenshot({ clip, animations: "disabled", caret: "hide" }));
    // a screenshot has the device's pixels (WebKit on a Retina screen: two per CSS pixel)
    const scale = png.width / clip.width;
    // a quarter, the middle and three quarters along each edge: a clipped edge loses at least two of
    // them, while a thin line drawn across the ring (EventCalendar's current-time line) takes one.
    // The points lie on the straight part between rounded corners; a round end has only its middle.
    const r = ring.radius || 0;
    const along = (from, length) => (length - 2 * r > 4 ? [0.25, 0.5, 0.75].map((f) => from + r + f * (length - 2 * r)) : [from + length / 2]);
    const edges = {
        top: along(box.x, box.width).map((x) => [x, box.y - middle]),
        bottom: along(box.x, box.width).map((x) => [x, box.y + box.height + middle]),
        left: along(box.y, box.height).map((y) => [box.x - middle, y]),
        right: along(box.y, box.height).map((y) => [box.x + box.width + middle, y])
    };
    const out = [];
    for (const [edge, points] of Object.entries(edges)) {
        const v = ring.view;
        const shown = points.filter(([x, y]) => !v || (x >= v.left && x <= v.right && y >= v.top && y <= v.bottom));
        if (shown.length === 0) continue;
        const misses = [];
        for (const [x, y] of shown) {
            const px = Math.floor((x - clip.x) * scale);
            const py = Math.floor((y - clip.y) * scale);
            if (px < 0 || py < 0 || px >= png.width || py >= png.height) {
                misses.push("outside the window");
                continue;
            }
            // a box on a half pixel (a wrapped row of 22.5 px) has its ring snapped to whole pixels: the
            // pixel next to the point, across the edge, may hold the ring instead
            const across = edge === "top" || edge === "bottom" ? [[0, 0], [0, -1], [0, 1]] : [[0, 0], [-1, 0], [1, 0]];
            // between two dashes the next dash along the edge counts
            const reach = Math.ceil((ring.dashes * scale) / 2);
            const steps = Array.from({ length: 2 * reach + 1 }, (_, i) => i - reach);
            const near = across.flatMap(([dx, dy]) => steps.map((s) => (edge === "top" || edge === "bottom" ? [px + dx + s, py + dy] : [px + dx, py + dy + s]))).filter(([qx, qy]) => qx >= 0 && qy >= 0 && qx < png.width && qy < png.height);
            const off = (q) => Math.max(...png.pixel(...q).map((c, i) => Math.abs(c - ring.colour[i])));
            if (near.every((q) => off(q) > tolerance)) misses.push(`rgb(${png.pixel(px, py)})`);
        }
        if (misses.length * 2 > shown.length) {
            out.push(`${ring.name}: the ring's ${edge} edge is ${misses.join(", ")} instead of rgb(${ring.colour})`);
        }
    }
    return out;
}
