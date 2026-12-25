import { readTokens } from "./tokens.js";

/**
 * Draws the line around the light, which a dark page needs: black, dimmed, is still black. It is a second path in
 * driver.js' overlay, so nothing of the page clips or covers it, and it goes with the overlay. The overlay's own
 * path is the window's edge first, then the light. The line has the colour of the step's window.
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
        const line = page.getAttribute("d") ?? "";
        ring.setAttribute("d", line.slice(line.indexOf("M", 1)));
    };
    follow();
    new MutationObserver(follow).observe(page, { attributes: true, attributeFilter: ["d"] });
    overlay.append(ring);
    return ring;
}
