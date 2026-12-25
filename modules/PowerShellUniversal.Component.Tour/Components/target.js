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

/** The field of a component. Of several, such as in a form, the first one that is no secret. */
function fieldIn(element) {
    if (element.matches(FIELDS)) return element;
    const fields = [...element.querySelectorAll(FIELDS)];
    return fields.length > 1 ? fields.find(({ type }) => type !== "password" && type !== "hidden") : fields[0];
}

/** The radio button that is on in the group of the element's field, or null; undefined when the field is in no group. */
function chosenRadio(element) {
    const field = fieldIn(element);
    if (field?.type !== "radio") return undefined;
    const group = [...element.querySelectorAll('input[type="radio"]')].filter(({ name }) => name === field.name);
    return group.length > 1 ? (group.find(({ checked }) => checked) ?? null) : undefined;
}

/** What the reader entered in the element, as text: "true" or "false" for a checkbox. */
export function valueOf(element) {
    const radio = chosenRadio(element);
    if (radio !== undefined) return radio?.value ?? "";
    const field = fieldIn(element);
    // fields that are all secret say nothing, and neither do their labels
    if (!field) return element.querySelector(FIELDS) ? "" : element.textContent.trim();
    return /^(checkbox|radio)$/.test(field.type) ? String(field.checked) : field.value;
}

/** The value, and for a list or a radio group also the text it shows: an app may expect either. */
export function valuesOf(element) {
    // MUI draws a list as a box beside its field
    const list = fieldIn(element)?.parentElement?.querySelector(":scope > div.MuiSelect-select");
    const shown = list ?? chosenRadio(element)?.closest("label");
    return shown ? [valueOf(element), shown.textContent.trim()] : [valueOf(element)];
}

const EDITABLE = '[contenteditable]:not([contenteditable="false"])';

/** Whether the reader can change the value of the element: it is in sight, with a field that takes one. */
export function isUsable(element) {
    if (!isShown(element)) return false;
    if (element.matches(EDITABLE) || element.querySelector(EDITABLE)) return true;
    const fields = chosenRadio(element) === undefined ? [fieldIn(element)] : [...element.querySelectorAll('input[type="radio"]')];
    return fields.some((field) => field && !field.matches(":disabled") && (!field.readOnly || isDatePicker(element)));
}

/** Whether the element is a date or time picker, in any language: MUI's has an icon, or on a phone a read-only field that opens it. */
export const isDatePicker = (element) => Boolean(element.querySelector('.ant-picker-input, [data-testid="CalendarIcon"], [data-testid="ClockIcon"], .MuiInputBase-adornedEnd > input[readonly][aria-label]'));

/** Whether the element changes its value without a DOM event: MUI's lists, and pickers. */
export const isSilent = (element) => isDatePicker(element) || Boolean(element.matches(".MuiFormControl-root:has(.MuiSelect-root, .MuiSelect-select), .MuiFormControl-root:has(.MuiAutocomplete-input)") || element.querySelector(".MuiSelect-select, .MuiAutocomplete-input"));

/** Lists and pickers PSU opens at the end of the page, a date picker on a phone as a dialog. They stay usable during a step. */
export const OPENED_LISTS = ".MuiPopover-root, .MuiPopper-root, .MuiAutocomplete-popper, .ant-picker-dropdown, .ant-select-dropdown, .MuiDialog-root:has(.MuiDialogContent-root > .MuiPickersLayout-root)";
