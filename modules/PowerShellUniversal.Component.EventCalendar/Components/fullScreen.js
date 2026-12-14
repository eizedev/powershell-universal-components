// without React, so the unit tests import it as it is (tests/js/eventcalendar.test.js)

/** Whether the browser can put an element of the page on the full screen. */
export function fullScreenSupported(doc = globalThis.document) {
    return Boolean(doc?.fullscreenEnabled) && typeof globalThis.HTMLElement?.prototype.requestFullscreen === "function";
}
