import { hideLight, LOST } from "./ring.js";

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

// how long PSU may take to draw an element again before the light goes out
const PATIENCE = 300;

/**
 * Keeps the light and the window at their element while the page around it grows or shrinks. While the element is
 * hidden or gone, driver.js would light the corner of the page at the next scroll: the class puts the window in the
 * middle of the dimmed page instead, as for an element that never came.
 */
export function followElement(driver, signal) {
    // a tour whose steps are all left out is over before it began
    if (signal.aborted) return;
    let last = "";
    let timer = 0;
    const setLost = (isLost) => {
        clearTimeout(timer);
        timer = 0;
        document.documentElement.classList.toggle(LOST, isLost);
    };
    const look = () => {
        const element = driver.getActiveElement();
        // driver.js' stand-in for a step without an element
        if (!element || element.id === "driver-dummy-element") return setLost(false);
        const { x, y, width, height } = element.getBoundingClientRect();
        if (!width && !height) {
            // a scroll meanwhile takes the light away, so it has to be lit again also at the same place
            last = "";
            timer ||= setTimeout(() => {
                setLost(true);
                driver.refresh();
                hideLight();
            }, PATIENCE);
            return;
        }
        setLost(false);
        const now = [x, y, width, height].join();
        if (now !== last && driver.isActive()) driver.refresh();
        last = now;
    };
    const stop = watchPage(look);
    signal.addEventListener("abort", () => {
        stop();
        setLost(false);
    });
}
