/*
 * The answers as the scripts get them: those of the visible fields only, by the names the author gave.
 */
/** A plain copy as PSU sends it on; SurveyJS's arrays are its own observable ones. */
const plain = (value) => JSON.parse(JSON.stringify(value));
/** Nothing, an empty text, a list or an object without anything in it. */
const isEmpty = (value) => value === undefined || value === null || value === "" || (typeof value === "object" && (Array.isArray(value) ? value : Object.keys(value)).length === 0);
/** Answers by the name of their row, without the rows that hold none. */
const byRow = (rows) => Object.fromEntries(rows.filter(([, answer]) => !isEmpty(answer)));

/** The names a field answers under, in small letters. */
const namesOf = (field) => [field.getValueName(), `${field.getValueName()}-Comment`].map((name) => name.toLowerCase());

/** What the value of a table holds for one of its rows. */
function recordOf(table, row, index) {
    if (table.getType() === "matrixdynamic") return table.value?.[index];
    return Object.hasOwn(table.value ?? {}, row.rowName) ? table.value[row.rowName] : undefined;
}

/**
 * SurveyJS makes the detail fields of a row when the reader opens them. Those a value is given for are made
 * here, so that their conditions and options decide about it.
 */
export function makeDetails(table) {
    const names = new Set(table.detailPanel.questions.flatMap(namesOf));
    const closed = table.allRows.filter((row, index) => row.hasPanel && !row.detailPanel && Object.keys(recordOf(table, row, index) ?? {}).some((name) => names.has(name.toLowerCase())));
    for (const row of closed) row.ensureDetailPanel();
    // SurveyJS does not run the condition of a panel among them by itself
    if (closed.length) table.survey.runConditions();
}

/** The fields of a row: its cells, and its detail fields once they are made. */
export const fieldsOf = (row) => [...row.cells.map((cell) => cell.question), ...(row.detailPanel?.questions ?? [])];

/** The answers of a row: its visible cells and detail fields, and what `record` holds that is no field of the table. */
function rowAnswers(row, record, options) {
    const fields = fieldsOf(row);
    const names = new Set(fields.flatMap(namesOf));
    return { ...Object.fromEntries(Object.entries(record ?? {}).filter(([name]) => !names.has(name.toLowerCase()))), ...collect(fields, options) };
}

/** The answers of the visible rows of a table, as pairs of the row's name and its answers. */
function tableRows(table, options) {
    makeDetails(table);
    const rows = table.allRows.map((row, index) => [row, recordOf(table, row, index)]);
    return rows.filter(([row, record]) => row.isVisible && record !== undefined).map(([row, record]) => [row.rowName, rowAnswers(row, record, options)]);
}

/** The answers of a rating grid: the visible columns that SurveyJS shows as chosen in its visible rows. */
function gridAnswers(grid, value) {
    const chosen = (row) => {
        const given = value[row.name];
        if (Array.isArray(given)) return given.filter((one) => grid.visibleColumns.some((column) => grid.isTwoValueEquals(one, column.value)));
        const shown = grid.visibleColumns.filter((column) => grid.isCellChecked(row, column));
        return (shown.find((column) => column.value === given) ?? shown[0])?.value;
    };
    return byRow(grid.visibleRows.map((row) => [row.name, chosen(row)]));
}

/** What the visible parts of a question hold, for each type whose value has parts that can be hidden. */
const PARTS = {
    paneldynamic: (question, value, options) => question.panels.map((panel) => collect(panel.questions, options)),
    matrixdynamic: (question, value, options) => tableRows(question, options).map(([, answers]) => answers),
    matrixdropdown: (question, value, options) => byRow(tableRows(question, options)),
    matrix: gridAnswers
};

/** The value of one visible question, or undefined. */
function valueOf(question, options) {
    // an answer that nobody has compared with the options yet (dependents.js)
    if (question.keepIncorrectValues) return undefined;
    const { value } = question;
    const type = question.getType();
    // a repeating group can show entries before it has a value
    if ((isEmpty(value) && type !== "paneldynamic") || (type === "signaturepad" && !options.signatures)) return undefined;
    const shown = Object.hasOwn(PARTS, type) ? PARTS[type](question, value, options) : value;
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
