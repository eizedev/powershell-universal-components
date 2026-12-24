/*
 * What a step, a highlight or a hint points at: the -Id of a PSU component, or a CSS selector.
 */

/*
 * PSU gives the -Id of an input to the bare <input>, which for a checkbox or a switch is invisible: the
 * reader sees the control around it, with its label.
 */
const CONTROLS = ".MuiFormControlLabel-root, .MuiSwitch-root, .MuiFormControl-root";

function widen(element) {
    return element.matches("input, textarea, select") ? element.closest(CONTROLS) || element : element;
}

function bySelector(text) {
    try {
        return document.querySelector(text);
    } catch {
        return null;
    }
}

/** An element counts once it takes up space: one in a closed tab or panel does not. */
export function isShown(element) {
    const { width, height } = element.getBoundingClientRect();
    return width > 0 && height > 0;
}

/** The element, or undefined while it is not on the page. A bare word is always an id. */
export function findTarget(name) {
    if (!name) return undefined;
    const found = document.getElementById(name) || (/[#.[\]>:\s]/.test(name) ? bySelector(name) : null);
    const element = found && widen(found);
    return element && isShown(element) ? element : undefined;
}

const FIELDS = "input, textarea, select";

/** What the reader entered in the element, as text: "true" or "false" for a checkbox. */
export function valueOf(element) {
    const field = element.matches(FIELDS) ? element : element.querySelector(FIELDS);
    if (!field) return element.textContent.trim();
    return /^(checkbox|radio)$/.test(field.type) ? String(field.checked) : field.value;
}

/** The value, and for a list also the text it shows: an app may expect either. */
export const valuesOf = (element) => [valueOf(element), element.querySelector(".MuiSelect-select")?.textContent.trim()].filter((value) => value !== undefined);

/** Whether the element changes its value without a DOM event: MUI's lists, and pickers such as PSU's dates. */
export const isSilent = (element) => Boolean(element.matches(".MuiFormControl-root:has(.MuiSelect-root, .MuiSelect-select), .MuiFormControl-root:has(.MuiAutocomplete-input)") || element.querySelector(".MuiSelect-select, .MuiAutocomplete-input, .ant-picker-input"));

/** Lists and pickers PSU opens at the end of the page. They stay usable during a step. */
export const OPENED_LISTS = ".MuiPopover-root, .MuiPopper-root, .MuiAutocomplete-popper, .ant-picker-dropdown, .ant-select-dropdown";
