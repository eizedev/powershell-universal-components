import { computedNames } from "./snapshot.js";

/*
 * Answers that come from outside: -Context, a saved draft, Set-UDSurvey. Names match in any case, values
 * take the form their field has, and what no field of the form holds is left out.
 */
const DATE_LENGTH = { date: 10, "datetime-local": 16 };

function valueFor(question, value) {
    if (value === null || value === undefined) return value;
    if (question.getType() === "paneldynamic") {
        const entries = Array.isArray(value) ? value : [value];
        return entries.map((entry) => answersFor(question.template.questions, entry));
    }
    const length = question.getType() === "text" && DATE_LENGTH[question.inputType];
    // a date column of SQL arrives as 2026-12-24T00:00:00, which a date field does not show
    if (length && typeof value === "string") return length === 16 && value.length === 10 ? `${value}T00:00` : value.slice(0, length);
    const isList = ["checkbox", "tagbox", "ranking"].includes(question.getType());
    return isList && !Array.isArray(value) ? [value] : value;
}

function answersFor(questions, given) {
    const answers = {};
    if (!given || typeof given !== "object") return answers;
    const byName = new Map(questions.map((q) => [q.getValueName().toLowerCase(), q]));
    for (const [key, value] of Object.entries(given)) {
        const isComment = key.endsWith("-Comment");
        const question = byName.get((isComment ? key.slice(0, -8) : key).toLowerCase());
        if (!question) continue;
        answers[question.getValueName() + (isComment ? "-Comment" : "")] = isComment ? value : valueFor(question, value);
    }
    return answers;
}

/** The answers of a context that fit this form, by the names the form uses. */
export function fittingAnswers(survey, context) {
    const answers = answersFor(survey.getAllQuestions(false, false, false), context);
    for (const name of computedNames(survey)) if (context && Object.hasOwn(context, name)) answers[name] ??= context[name];
    return answers;
}
