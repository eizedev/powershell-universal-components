/** Runs look() once per frame in which the page changed or grew; returns the function that ends it. */
export function watchPage(look) {
    let frame = 0;
    const later = () => {
        frame ||= requestAnimationFrame(() => {
            frame = 0;
            look();
        });
    };
    // placing a beacon is a change too, and must not call for the next one
    const changes = new MutationObserver((records) => {
        if (records.some(({ target }) => !target.closest?.(".udtour, .driver-layer"))) later();
    });
    changes.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "style", "class"] });
    const size = new ResizeObserver(later);
    size.observe(document.body);
    return () => {
        cancelAnimationFrame(frame);
        changes.disconnect();
        size.disconnect();
    };
}

/** Keeps the light and the window at their element while the page around it grows or shrinks. */
export function followElement(driver, signal) {
    let last = "";
    const stop = watchPage(() => {
        const element = driver.getActiveElement();
        if (!element) return;
        const { x, y, width, height } = element.getBoundingClientRect();
        // hidden, or PSU draws it again: the light stays where it was
        if (!width && !height) return;
        const now = [x, y, width, height].join();
        if (now !== last && driver.isActive()) driver.refresh();
        last = now;
    });
    signal.addEventListener("abort", stop);
}
