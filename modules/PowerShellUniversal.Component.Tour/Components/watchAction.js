import { eventsOf, valueRule } from "./rules.js";
import { expectsValue } from "./steps.js";
import { isDatePicker, isSilent, valueOf, valuesOf } from "./target.js";

/*
 * What a reader does in a step with -AdvanceOn Change while the page has no change event for driver.js: a choice in
 * a list or a picker, and doing again what is right already.
 */
const CHOSEN_DAY = ".MuiPickersDay-root.Mui-selected, .ant-picker-date-panel .ant-picker-cell-selected";

// MUI chooses with Enter when the key goes down. Space only opens a list, and presses the day of a calendar as a click.
const isChoice = ({ type, key }) => type === "click" || (type === "keydown" && key === "Enter");

/** The button OK of the picker an event is in, where the picker has one: on a phone, and with a time. */
const okOf = ({ target }) => target.closest?.(".MuiPickersLayout-root")?.querySelector(".MuiPickersLayout-actionBar button:last-of-type");

/** Whether a choice may be over: not while somebody types into a list's field, nor before the OK of a picker. */
function endsChoice(event) {
    const ok = okOf(event);
    if (ok) return event.type === "click" && ok.contains(event.target);
    return event.type === "click" || (event.type === "keyup" && event.key === "Enter");
}

/** The entry of a list an event is about: the one it happened on, or the one an autocomplete marks for the keyboard. */
function entryOf({ key, target }) {
    const marked = key === "Enter" && target.getAttribute?.("aria-activedescendant");
    return marked ? document.getElementById(marked) : target.closest?.('[role="option"]');
}

/** Whether the event chooses once more what the element has chosen already. */
function choosesAgain(event, element) {
    if (!isChoice(event)) return false;
    if (isDatePicker(element)) return event.type === "click" && (okOf(event) ? endsChoice(event) && valueOf(element) !== "" : Boolean(event.target.closest?.(CHOSEN_DAY)));
    // the element itself has aria-expanded from driver.js, for the window
    if (!element.querySelector('[aria-expanded="true"]')) return false;
    // not every PSU version marks the chosen entry of an autocomplete, but its field shows the same text
    return valuesOf(element).includes(entryOf(event)?.textContent.trim());
}

function watchList(element, { signal, isAsked, isReal, isRight, done, onWrong }) {
    let last = valueOf(element);
    const look = (event) => {
        const isAgain = isAsked && choosesAgain(event, element);
        if (!isReal(event) || !(isAgain || endsChoice(event))) return;
        setTimeout(() => {
            const value = valueOf(element);
            if (signal.aborted || (value === last && !isAgain)) return;
            const isNew = value !== last;
            last = value;
            if (isRight()) done();
            else if (isNew) onWrong();
        }, 0);
    };
    for (const type of ["click", "keydown", "keyup"]) document.addEventListener(type, look, { signal, capture: true });
}

/** A text box that was typed in and left as it was, or a click on the radio button that is on. */
function watchField(element, { signal, isReal, isRight, done, mayRetype }) {
    // what the reader did since the last change event, which is for driver.js
    let since = null;
    const listen = (type, handle) => element.addEventListener(type, (event) => isReal(event) && handle(event), { signal, capture: true });
    const finish = (deed) => since === deed && !signal.aborted && isRight() && done();
    listen("change", () => (since = null));
    listen("input", () => (since = mayRetype ? "typed" : null));
    listen("focusout", () => finish("typed"));
    listen("click", ({ target }) => {
        if (!target.matches('input[type="radio"]')) return;
        since = "clicked";
        setTimeout(() => finish("clicked"), 0);
    });
}

/**
 * Follows a step until `signal` ends it.
 * @param {{ signal: AbortSignal, isAsked: boolean, done: Function, onWrong: Function }} context isAsked: the step still
 * waits for the reader, so doing it again counts
 */
export function watchAction(element, step, context) {
    if (!eventsOf(step).includes("change")) return;
    const isReal = (event) => !step.strict || event.isTrusted;
    const rule = valueRule(step);
    const watch = { ...context, isReal, isRight: () => rule(valuesOf(element)) };
    if (isSilent(element)) watchList(element, watch);
    // a step that neither asks for a value nor for -RequireAction needs a changed text
    else if (context.isAsked) watchField(element, { ...watch, mayRetype: step.requireAction || expectsValue(step) });
}
