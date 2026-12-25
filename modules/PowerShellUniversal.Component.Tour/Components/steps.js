import { asHtml } from "./text.js";
import { eventsOf, isKey, valueRule } from "./rules.js";
import { findTarget, isSilent, isShown, isUsable, OPENED_LISTS, valueOf, valuesOf } from "./target.js";

/*
 * The props of New-UDTour, New-UDTourStep and New-UDHighlight as driver.js' options. Only what the app set is
 * passed on, so driver.js keeps its own defaults and a step falls back to its tour.
 */
const lower = (value) => (value === undefined || value === null ? undefined : String(value).toLowerCase());
const listOf = (value) => (value === undefined || value === null ? undefined : [value].flat().map(lower));
const given = (values) => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined && value !== null));

const INTERACTION = {
    element: { disableActiveInteraction: false, allowPageInteraction: false },
    hover: { disableActiveInteraction: "clicks", allowPageInteraction: false },
    none: { disableActiveInteraction: true, allowPageInteraction: false },
    page: { disableActiveInteraction: false, allowPageInteraction: true }
};

const MISSING = {
    show: { skipMissingElement: false, onElementMissing: "stay" },
    skip: { skipMissingElement: true, onElementMissing: "stay" },
    previous: { skipMissingElement: false, onElementMissing: "previous" },
    previousaction: { skipMissingElement: false, onElementMissing: "previousAction" }
};

const scrollOf = (block) => (block === undefined ? undefined : block === "none" ? false : { block });

/** Lists that PSU opens elsewhere on the page, and what -AllowElement names. */
function allowed(names) {
    return () => [...document.querySelectorAll(OPENED_LISTS), ...(names ?? []).map(findTarget)].filter((element) => element && isShown(element));
}

/** The options a tour and a step share. */
export function sharedOptions(props) {
    return given({
        ...INTERACTION[lower(props.interaction)],
        ...MISSING[lower(props.whenMissing)],
        focus: lower(props.focus),
        scrollIntoView: scrollOf(lower(props.scrollTo)),
        waitForElement: props.waitForElement,
        advanceDelay: props.advanceDelay
    });
}

/** The popover options a tour, a step and a highlight share. */
export function popoverOptions(props, labels) {
    return given({
        side: lower(props.side),
        align: lower(props.align),
        showButtons: listOf(props.buttons),
        disableButtons: listOf(props.disabledButtons),
        nextBtnText: props.nextText && asHtml(props.nextText),
        prevBtnText: props.previousText && asHtml(props.previousText),
        doneBtnText: props.doneText && asHtml(props.doneText),
        closeBtnLabel: labels?.close
    });
}

/** When the reader has done an action step, and what a wrong value answers. */
function advanceOf(step, onWrong) {
    const events = eventsOf(step);
    if (!events.length) return {};
    const isRight = valueRule(step);
    return {
        advanceOn: {
            event: events,
            strict: Boolean(step.strict),
            when: (element, _step, { event }) => {
                if (event.type === "keydown" && !isKey(event.key, step.key)) return false;
                if (isRight(valuesOf(element))) return true;
                // while someone still types, a half-written value is no mistake
                if (event.type !== "input" && event.type !== "keydown") onWrong();
                return false;
            }
        }
    };
}

const expectsValue = (step) => (step.expectedValue !== undefined || step.expectedPattern !== undefined) && eventsOf(step).some((event) => event === "change" || event === "input");

/** Whether what the element holds is still wrong for a step that asks for a value. */
export const isWrong = (element, step) => Boolean(element) && expectsValue(step) && !valueRule(step)(valuesOf(element));

/** Whether the reader can put a wrong value right: not where -Interaction keeps them from the element. */
export const canCorrect = (element, { interaction }) => isUsable(element) && !/^(none|hover)$/i.test(interaction ?? "");

/** Whether the reader has nothing left to do in a step: did it before in this tour, or the right value is there already. */
export function isReady(element, step, { wasDone, buttons }) {
    // nobody can do a step whose element did not come
    if (!element && step.element) return true;
    // without the button Next, only the action leads on
    if (!element || (buttons && !listOf(buttons).includes("next"))) return false;
    return (wasDone || expectsValue(step)) && !isWrong(element, step);
}

/** Next always leads on from a step whose element is missing. The step's own buttons come back with its element. */
export function offerNext(popover, buttons, isMissing) {
    const own = (popover.own ??= { showButtons: popover.showButtons, disableButtons: popover.disableButtons });
    const shown = own.showButtons ?? listOf(buttons);
    Object.assign(popover, own);
    if (!isMissing) return;
    if (shown) popover.showButtons = [...new Set([...shown, "next"])];
    if (own.disableButtons) popover.disableButtons = own.disableButtons.filter((name) => name !== "next");
}

/** Whether a choice may be over: not while somebody types into a list's field, nor before the button OK of a picker that has one. */
function endsChoice({ type, key, target }) {
    const ok = target.closest?.(".MuiPickersLayout-root")?.querySelector(".MuiPickersLayout-actionBar button:last-of-type");
    if (ok) return type === "click" && ok.contains(target);
    return type === "click" || key === "Enter";
}

/**
 * Follows a list or a picker, whose choice fires no event on the page: `done` runs once its value changed
 * to a right one, `onWrong` when it changed to another. `current` gives the element as it is on the page now.
 */
export function watchSilent(current, step, signal, { done, onWrong }) {
    if (!eventsOf(step).includes("change") || !isSilent(current())) return;
    const isRight = valueRule(step);
    let last = valueOf(current());
    const look = (event) => endsChoice(event) && setTimeout(() => {
        const value = valueOf(current());
        if (signal.aborted || value === last) return;
        last = value;
        if (isRight(valuesOf(current()))) done();
        else onWrong();
    }, 0);
    for (const type of ["click", "keyup"]) document.addEventListener(type, look, { signal, capture: true });
}

/**
 * One step for driver.js.
 * @param {object} step what New-UDTourStep returned
 * @param {{ labels: object, onWrong: (step: object, isValue: boolean) => void }} context
 */
export function driveStep(step, { labels, onWrong }) {
    const wrong = (isValue) => onWrong(step, isValue);
    return {
        ...sharedOptions(step),
        ...advanceOf(step, () => wrong(true)),
        ...(step.element ? { element: () => findTarget(step.element) } : {}),
        allowedElements: allowed(step.allowElement),
        // a click beside the element of an action step is a wrong turn
        ...(step.instruction ? { onInteraction: (_element, _step, { region, event }) => void (region === "outside" && !event.target.closest?.(OPENED_LISTS) && wrong(false)) } : {}),
        data: step,
        popover: {
            ...popoverOptions(step),
            ...given({ title: step.title && asHtml(step.title), description: step.text && asHtml(step.text), instruction: step.instruction && asHtml(step.instruction) }),
            closeBtnLabel: labels.close
        }
    };
}
