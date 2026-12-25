import { readTokens } from "./tokens.js";

/** On the page's root while the element of the step is away, see followElement in watchPage.js. */
export const LOST = "udtour-lost";
const lightOf = (line) => line.slice(line.indexOf("M", 1));

/** While the element is away, takes the light out of the dimmed page: driver.js would draw it in the corner. */
export function hideLight(page = document.querySelector(".driver-overlay path")) {
    const line = page?.getAttribute("d") ?? "";
    if (line.lastIndexOf("M") > 0 && document.documentElement.classList.contains(LOST)) page.setAttribute("d", line.slice(0, line.indexOf("M", 1)));
}

/**
 * Draws the line around the light, which a dark page needs: black, dimmed, is still black. It is a second path in
 * driver.js' overlay, so nothing of the page clips or covers it, and it goes with the overlay. The overlay's own
 * path is the window's edge first, then the light, which hideLight() takes out while the element is away.
 * The ring has the colour of the step's window.
 */
export function drawRing() {
    const overlay = document.querySelector(".driver-overlay");
    const page = overlay?.querySelector("path");
    if (!page) return;
    const ring = overlay.querySelector(".udtour-ring") ?? addRing(overlay, page);
    const popover = document.querySelector(".driver-popover.udtour:not(.driver-hint-popover)");
    if (!popover) return;
    const { color, width } = readTokens(popover, { color: "--udtour-ring", width: "--udtour-ring-width" });
    ring.style.stroke = color;
    ring.style.strokeWidth = width;
}

function addRing(overlay, page) {
    const ring = document.createElementNS(overlay.namespaceURI, "path");
    ring.setAttribute("class", "udtour udtour-ring");
    const follow = () => {
        hideLight(page);
        const line = page.getAttribute("d") ?? "";
        ring.setAttribute("d", line.lastIndexOf("M") > 0 ? lightOf(line) : "");
    };
    follow();
    new MutationObserver(follow).observe(page, { attributes: true, attributeFilter: ["d"] });
    overlay.append(ring);
    return ring;
}
