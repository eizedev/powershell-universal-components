/*
 * The answers as the scripts get them: those of the visible fields only, by the names the author gave.
 */
/** A plain copy as PSU sends it on; SurveyJS's arrays are its own observable ones. */
const plain = (value) => JSON.parse(JSON.stringify(value));
const isEmpty = (value) => value === undefined || value === null || value === "" || (Array.isArray(value) && value.length === 0);

/** The names a field answers under, in small letters. */
const namesOf = (field) => [field.getValueName(), `${field.getValueName()}-Comment`].map((name) => name.toLowerCase());

/**
 * SurveyJS makes the detail fields of a row when the reader opens them. Those a value is given for are made
 * here, so that their conditions decide about it.
 */
function makeDetails(table, records) {
    const names = new Set(table.detailPanel.questions.flatMap(namesOf));
    const closed = table.allRows.filter((row, index) => row.hasPanel && !row.detailPanel && Object.keys(records(row, index) ?? {}).some((name) => names.has(name.toLowerCase())));
    for (const row of closed) row.ensureDetailPanel();
    // SurveyJS does not run the condition of a panel among them by itself
    if (closed.length) table.survey.runConditions();
}

/** The answers of a row: its visible cells and detail fields, and what `record` holds that is no field of the table. */
function rowAnswers(row, record, options) {
    const fields = [...row.cells.map((cell) => cell.question), ...(row.detailPanel?.questions ?? [])];
    const names = new Set(fields.flatMap(namesOf));
    return { ...Object.fromEntries(Object.entries(record ?? {}).filter(([name]) => !names.has(name.toLowerCase()))), ...collect(fields, options) };
}

/** The answers of the visible rows of a table, as pairs of the row's name and its answers. */
function tableRows(table, records, options) {
    makeDetails(table, records);
    const rows = table.allRows.map((row, index) => [row, records(row, index)]);
    return rows.filter(([row, record]) => row.isVisible && record !== undefined).map(([row, record]) => [row.rowName, rowAnswers(row, record, options)]);
}

/** The answers of a rating grid: its visible rows, of each the visible columns chosen. */
function gridAnswers(grid, value) {
    const isShown = (chosen) => grid.visibleColumns.some((column) => String(column.value) === String(chosen));
    const rows = grid.visibleRows.map((row) => [row.name, value[row.name]]);
    return Object.fromEntries(rows.map(([name, chosen]) => [name, Array.isArray(chosen) ? chosen.filter(isShown) : chosen]).filter(([, chosen]) => !isEmpty(chosen) && (Array.isArray(chosen) || isShown(chosen))));
}

/** A list without the options the reader does not see; what is no option of the field stays. */
function shownOptions(question, value) {
    const hidden = new Set((question.activeChoices ?? []).filter((choice) => !choice.isVisible).map((choice) => String(choice.value)));
    return value.filter((one) => !hidden.has(String(one)));
}

/** What the visible parts of a question hold, for each type whose value has parts that can be hidden. */
const PARTS = {
    paneldynamic: (question, value, options) => question.panels.map((panel) => collect(panel.questions, options)),
    matrixdynamic: (question, value, options) => tableRows(question, (row, index) => value[index], options).map(([, answers]) => answers),
    matrixdropdown: (question, value, options) => Object.fromEntries(tableRows(question, (row) => (Object.hasOwn(value, row.rowName) ? value[row.rowName] : undefined), options)),
    matrix: gridAnswers
};

/** The value of one visible question, or undefined. */
function valueOf(question, options) {
    const { value } = question;
    const type = question.getType();
    // a repeating group can show entries before it has a value
    if ((isEmpty(value) && type !== "paneldynamic") || (type === "signaturepad" && !options.signatures)) return undefined;
    const shown = PARTS[type]?.(question, value, options) ?? (Array.isArray(value) ? shownOptions(question, value) : value);
    return isEmpty(shown) ? undefined : shown;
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
