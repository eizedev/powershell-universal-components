import { eventsOf, valueRule } from "./rules.js";
import { isSilent, valueOf, valuesOf } from "./target.js";

/*
 * A step with -RequireAction whose element holds the right value already: a reader who does it again changes
 * nothing, and the page has no event for that.
 */
const ENTRY = '[role="option"], .ant-picker-cell';

/** Whether the event chooses an entry of an open list or picker, with the mouse or the keyboard. */
const isChoice = ({ type, key, target }) => (type === "click" || key === "Enter" || key === " ") && Boolean(target.closest?.(ENTRY) || (key === "Enter" && target.getAttribute?.("aria-activedescendant")));

/**
 * Runs done() when the reader did it again: chose the same entry or radio button, or typed and left the field with
 * the right value. A real change is for driver.js and watchSilent().
 */
export function watchRedo(element, step, signal, done) {
    if (!eventsOf(step).includes("change")) return;
    const isRight = () => !signal.aborted && valueRule(step)(valuesOf(element));
    if (isSilent(element)) {
        const look = (event) => {
            const before = valueOf(element);
            if (isChoice(event)) setTimeout(() => valueOf(element) === before && isRight() && done(), 0);
        };
        for (const type of ["click", "keydown"]) document.addEventListener(type, look, { signal, capture: true });
        return;
    }
    // what the reader did since the last change event
    let since = null;
    const listen = (type, handle) => element.addEventListener(type, handle, { signal, capture: true });
    listen("change", () => (since = null));
    listen("input", () => (since = "typed"));
    listen("focusout", () => since === "typed" && isRight() && done());
    listen("click", ({ target }) => {
        if (!target.matches('input[type="radio"]')) return;
        since = "clicked";
        setTimeout(() => since === "clicked" && isRight() && done(), 0);
    });
}
