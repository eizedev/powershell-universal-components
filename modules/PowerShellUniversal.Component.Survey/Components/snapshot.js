/*
 * The answers as the scripts get them: those of the visible fields only, by the names the author gave.
 */
/** A plain copy as PSU sends it on; SurveyJS's arrays are its own observable ones. */
const plain = (value) => JSON.parse(JSON.stringify(value));
const isEmpty = (value) => value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);

/** The value of one visible question, or undefined; a switch nobody touched is off. */
function valueOf(question, options) {
    if (question.getType() === "signaturepad" && !options.signatures) return undefined;
    if (question.getType() === "paneldynamic") {
        const entries = question.panels.map((panel) => collect(panel.questions, options));
        return entries.length ? entries : undefined;
    }
    const value = question.value;
    if (isEmpty(value)) return question.getType() === "boolean" ? (question.valueFalse ?? false) : undefined;
    return value;
}

function collect(questions, options) {
    const answers = {};
    for (const question of questions) {
        if (!question.isVisibleInSurvey) continue;
        const name = question.getValueName();
        const value = valueOf(question, options);
        if (value !== undefined) answers[name] = value;
        const comment = question.comment;
        if (comment) answers[`${name}-Comment`] = comment;
    }
    return answers;
}

/** The names of values a definition computes into the result: calculatedValues and triggers. */
export const computedNames = (survey) => [
    ...survey.calculatedValues.filter((c) => c.includeIntoResult).map((c) => c.name),
    ...survey.triggers.map((t) => t.setToName).filter(Boolean)
];

/**
 * $EventData.Context.
 * @param {{ signatures?: boolean }} options signatures are large: only -OnFinish gets them
 */
export function visibleAnswers(survey, options = {}) {
    const answers = collect(survey.getAllQuestions(false, false, false), options);
    const { data } = survey;
    for (const name of computedNames(survey)) {
        const value = data[name];
        if (!survey.getQuestionByValueName(name) && !isEmpty(value)) answers[name] = value;
    }
    return plain(answers);
}

/** The answers of the entry of a repeating group a question stands in: $EventData.Item. */
export const entryAnswers = (panel) => plain(collect(panel.questions, {}));

/** The answers of the visible fields up to and including one step. */
export const answersUpTo = (survey, page) => plain(collect(survey.pages.slice(0, survey.pages.indexOf(page) + 1).flatMap((p) => p.questions), {}));

/** The steps the reader sees, in order. */
export const visibleSteps = (survey) => survey.pages.filter((page) => page.isVisible);

/** The step the reader is on; the review and a form on one page belong to the last step. */
export function currentStep(survey) {
    const page = survey.currentPage;
    return survey.pages.includes(page) && !survey.isShowingPreview ? page : (visibleSteps(survey).at(-1) ?? survey.pages[0] ?? null);
}
