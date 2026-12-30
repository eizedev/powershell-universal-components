import { driver } from "driver.js";
import { checklist } from "driver.js/checklist";
import { hints } from "driver.js/hints";

/*
 * PSU runs the bundle once for each component on the page, and each run brings its own driver.js. Two
 * copies would not know of each other's open tour, so all runs share those of the first one, and with
 * them the controllers of the components on the page (keep.js).
 */
export function library() {
    window.__psuTour ??= { driver, hints, checklist, kept: new Map(), active: null, stopHighlight: null };
    return window.__psuTour;
}

/** One tour or highlight at a time: ends the one that runs, also while it still waits for its first window. */
export function stopRunning() {
    const { kept, active, stopHighlight } = library();
    kept.get(`tour|${active}`)?.controller.run({ action: "stop" });
    stopHighlight?.();
}
