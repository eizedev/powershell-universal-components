/**
 * Draws the line around the light, which a dark page needs: black, dimmed, is still black. It is a second path in
 * driver.js' overlay, so nothing of the page clips or covers it, and it goes with the overlay. The overlay's own
 * path is the window's edge first, then the light.
 */
export function drawRing() {
    const overlay = document.querySelector(".driver-overlay");
    const page = overlay?.querySelector("path");
    if (!page || overlay.querySelector(".udtour-ring")) return;
    const ring = document.createElementNS(overlay.namespaceURI, "path");
    ring.setAttribute("class", "udtour udtour-ring");
    const follow = () => {
        const line = page.getAttribute("d") ?? "";
        ring.setAttribute("d", line.slice(line.indexOf("M", 1)));
    };
    follow();
    new MutationObserver(follow).observe(page, { attributes: true, attributeFilter: ["d"] });
    overlay.append(ring);
}
