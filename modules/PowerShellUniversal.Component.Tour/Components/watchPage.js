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
