import { findTarget } from "./target.js";
import { watchPage } from "./watchPage.js";

/*
 * driver.js waits only for the element of a tour's step, not for that of a highlight.
 */

/**
 * Runs open() once the element is on the page, at the latest after `patience` milliseconds, and tells it whether
 * the element is there. The page stays as it is until then, so the reader can go on in it. Returns the function
 * that ends the wait.
 */
export function whenThere(name, patience, open) {
    const isThere = () => !name || Boolean(findTarget(name));
    if (isThere() || !patience) {
        open(isThere());
        return () => {};
    }
    const stop = () => {
        stopWatching();
        clearTimeout(timer);
    };
    const go = () => {
        stop();
        open(isThere());
    };
    const stopWatching = watchPage(() => isThere() && go());
    const timer = setTimeout(go, patience);
    return stop;
}
