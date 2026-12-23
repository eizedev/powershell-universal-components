/*
 * The answers as the scripts get them: those of the visible fields only, by the names the author gave.
 */
/** A plain copy as PSU sends it on; SurveyJS's arrays are its own observable ones. */
const plain = (value) => JSON.parse(JSON.stringify(value));
const isEmpty = (value) => value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);

/** The answers of a row: its visible cells and detail fields, and what `record` holds that is no field of the table. */
function rowAnswers(table, row, record, options) {
    const given = Object.entries(record ?? {});
    const isGiven = (field) => given.some(([name]) => name.toLowerCase() === field.getValueName().toLowerCase());
    // SurveyJS makes the detail fields when the reader opens them; what is given for them already follows their conditions
    if (row.hasPanel && table.detailPanel.questions.some(isGiven)) row.ensureDetailPanel();
    const fields = [...row.cells.map((cell) => cell.question), ...(row.detailPanel?.questions ?? [])];
    const names = new Set(fields.flatMap((field) => [field.getValueName(), `${field.getValueName()}-Comment`]).map((name) => name.toLowerCase()));
    return { ...Object.fromEntries(given.filter(([name]) => !names.has(name.toLowerCase()))), ...collect(fields, options) };
}

/** The value of one visible question, or undefined. */
function valueOf(question, options) {
    const { value } = question;
    switch (question.getType()) {
        case "signaturepad":
            return options.signatures ? value : undefined;
        case "paneldynamic":
            return question.panels.length ? question.panels.map((panel) => collect(panel.questions, options)) : undefined;
        case "matrixdynamic":
            return isEmpty(value) ? undefined : question.allRows.slice(0, value.length).map((row, index) => rowAnswers(question, row, value[index], options));
        case "matrixdropdown":
            return isEmpty(value) ? undefined : Object.fromEntries(question.allRows.filter((row) => row.isVisible && Object.hasOwn(value, row.rowName)).map((row) => [row.rowName, rowAnswers(question, row, value[row.rowName], options)]));
        default:
            return isEmpty(value) ? undefined : value;
    }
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
