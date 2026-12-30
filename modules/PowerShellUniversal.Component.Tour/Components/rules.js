/*
 * When an action step is done. PowerShell sends no functions, so a step names the event, and the value it expects.
 */
export const EVENTS = Object.freeze({
    click: "click", doubleclick: "dblclick", rightclick: "contextmenu", input: "input", change: "change", focus: "focusin", leave: "focusout", keypress: "keydown", submit: "submit"
});

function matcherOf(pattern) {
    try {
        return new RegExp(pattern, "i");
    } catch {
        // no value is right then: a check that lets everything pass would hide the mistake
        console.warn(`New-UDTourStep: the browser cannot read -ExpectedPattern "${pattern}".`);
        return { test: () => false };
    }
}

/** The check of -ExpectedValue or -ExpectedPattern; without one, every value is right. It takes valuesOf() of target.js. */
export function valueRule({ expectedValue, expectedPattern }) {
    const expected = [expectedValue ?? []].flat().map((v) => String(v).toLowerCase());
    if (expected.length) return (values) => values.some((value) => expected.includes(String(value).trim().toLowerCase()));
    const pattern = expectedPattern ? matcherOf(expectedPattern) : null;
    return pattern ? (values) => values.some((value) => pattern.test(value)) : () => true;
}

// keys that move the focus or belong to others: without -Key they do not count as "a key"
const SILENT_KEYS = new Set(["tab", "shift", "control", "alt", "meta", "escape", "capslock"]);

/** Whether a key counts for -AdvanceOn KeyPress. */
export const isKey = (pressed, wanted) => (wanted ? pressed.toLowerCase() === String(wanted).toLowerCase() : !SILENT_KEYS.has(pressed.toLowerCase()));

/** The DOM events of -AdvanceOn. */
export const eventsOf = (step) => [step.advanceOn ?? []].flat().map((name) => EVENTS[String(name).toLowerCase()]).filter(Boolean);
