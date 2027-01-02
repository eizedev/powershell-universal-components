import { CustomError } from "survey-core";
import { goToStep } from "./model.js";
import { withInner } from "./restore.js";

/*
 * Errors that scripts return: each at its field, the form goes to the first one. SurveyJS takes them away
 * when the answer changes and when it checks the field again.
 */
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

/** The field an error names: "host", or "disks[0].gb" for one in the first entry of a repeating group. */
export function findField(survey, name) {
    const [, group, index, inner] = /^([^[\]]+)\[(\d+)\]\.(.+)$/.exec(name) ?? [];
    const top = survey.getAllQuestions(false, false, false);
    if (!group) return top.find((q) => same(q.name, name) || same(q.getValueName(), name)) ?? null;
    const panel = top.find((q) => same(q.name, group))?.panels?.[Number(index)];
    return panel?.questions.find((q) => same(q.name, inner)) ?? null;
}

/**
 * Shows errors at their fields.
 * @param {{ field: string, message: string }[]} errors
 * @param {(question: object) => void} focus
 * @returns {{ general: string[], shown: boolean }} the texts that belong to no visible field, and whether
 * a field shows an error
 */
export function showErrors(survey, errors, focus) {
    const general = [];
    const found = [];
    for (const { field, message } of errors) {
        const question = field ? findField(survey, field) : null;
        if (question?.isVisibleInSurvey) {
            found.push({ question, message });
            continue;
        }
        if (field) console.warn(`New-UDSurvey: an error names the field "${field}", which the form does not ${question ? "show" : "have"}.`);
        general.push(message);
    }
    if (found.length) {
        // the review shows no fields: back to the form first, which also builds the step's rows again
        if (survey.isShowingPreview) survey.cancelPreview();
        const step = survey.pages.find((page) => page.questions.includes(found[0].question) || page.getNestedQuestions?.(false)?.includes(found[0].question)) ?? found[0].question.page;
        if (step) goToStep(survey, step);
        for (const { question, message } of found) question.addError(new CustomError(message, question));
        focus(found[0].question);
    }
    return { general, shown: found.length > 0 };
}

/** The panels and the step an element stands in. */
const around = (element) => (element.parent ? [element.parent, ...around(element.parent)] : []);

/** Everything that can show a message: fields, those of entries, rows and lines included, and the panels and steps around them. The same form with the same answers has the same ones. */
function placesIn(survey) {
    const fields = withInner(survey.getAllQuestions(false, false, false)).flatMap((q) => (q.getType() === "multipletext" ? [q, ...q.items.map((item) => item.editor)] : [q]));
    return [...new Set(fields.flatMap((field) => [field, ...around(field)]))];
}

/** The messages the form shows, for a remount: each place, its name and its texts. */
export const keepErrors = (survey) => placesIn(survey)
    .map((element, place) => ({ place, name: element.name, texts: element.errors.map((error) => error.getText()) }))
    .filter(({ texts }) => texts.length);

/** Puts kept messages back at their places. */
export function restoreErrors(survey, kept = []) {
    const places = kept.length ? placesIn(survey) : [];
    for (const { place, name, texts } of kept) {
        const element = places[place];
        if (element?.name === name) element.errors = texts.map((text) => new CustomError(text, element));
    }
}
