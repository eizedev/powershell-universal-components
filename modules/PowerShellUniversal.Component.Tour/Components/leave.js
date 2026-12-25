import { isShown, OPENED_LISTS } from "./target.js";

// the browser's own way to say how the reader left; anything else is a script, another window or a page that went
export const LEFT = new Set(["close", "escape", "overlay"]);

/*
 * Escape ends a tour or a highlight wherever the focus is. driver.js does not hear it in a modal, where MUI
 * stops the key, and leaves it to a field that has the focus.
 */

/** Runs leave() on Escape there; an open list or picker closes first. `leave` says whether something ended. */
export function onEscape(signal, leave) {
    window.addEventListener("keydown", (event) => {
        if (event.key !== "Escape") return;
        // a tooltip is no list, and MUI keeps some closed lists on the page
        const hasOpenList = [...document.querySelectorAll(OPENED_LISTS)].some((opened) => isShown(opened) && !opened.matches('.MuiTooltip-popper, [aria-hidden="true"]'));
        if (hasOpenList || !leave()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
    }, { capture: true, signal });
}
