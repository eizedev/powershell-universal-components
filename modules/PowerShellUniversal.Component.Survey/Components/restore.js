import { computedNames } from "./snapshot.js";

/*
 * Answers that come from outside: -Context, a saved draft, Set-UDSurvey. Names match in any case, values
 * take the form their field has, and what no field of the form holds is left out.
 */
const DATE_LENGTH = { date: 10, "datetime-local": 16 };

/** Whether a field is a switch that is on or off from the start; without a value of its own SurveyJS leaves it open. */
const isSwitch = (question) => question.getType() === "boolean" && question.getDefaultValue() !== undefined;

/** One entry of a repeating group: a switch that is not named starts as in a new entry. */
function entryFor(questions, entry) {
    const switches = questions.filter(isSwitch).map((q) => [q.getValueName(), q.getDefaultValue()]);
    return { ...Object.fromEntries(switches), ...answersFor(questions, entry) };
}

/** An entry nobody has given: as SurveyJS starts a new one. */
function newEntry(group) {
    const values = group.template.questions.map((q) => [q.getValueName(), q.getDefaultValue()]);
    return { ...Object.fromEntries(values.filter(([, value]) => value !== undefined)), ...group.defaultPanelValue };
}

/** The entries of a repeating group, at least as many as it has to have. */
function entriesFor(group, value) {
    const entries = [value ?? []].flat().map((entry) => entryFor(group.template.questions, entry));
    while (entries.length < group.minPanelCount) entries.push(newEntry(group));
    return entries;
}

/** An object whose keys are the names of parts, such as the rows of a table, by the names the form uses. */
function byNames(names, value, read) {
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    const own = new Map(names.map((name) => [String(name).toLowerCase(), String(name)]));
    return Object.fromEntries(Object.entries(value).map(([key, one]) => [own.get(key.toLowerCase()) ?? key, read(one)]));
}

/** One row of a table; what is no field there, such as the id of a record, stays. */
const rowFor = (table, row) => answersFor([...table.columns.map((column) => column.templateQuestion), ...table.detailPanel.questions], row, { others: true });

/** How the types whose value has named parts take it. */
const PARTS = {
    matrixdynamic: (table, value) => [value].flat().map((row) => rowFor(table, row)),
    matrixdropdown: (table, value) => byNames(table.rows.map((row) => row.value), value, (row) => rowFor(table, row)),
    matrix: (grid, value) => byNames(grid.rows.map((row) => row.value), value, (chosen) => chosen),
    multipletext: (question, value) => answersFor(question.items.map((item) => item.editor), value, { others: true })
};

function valueFor(question, value) {
    if (value === null && isSwitch(question)) return question.getValueFalse();
    if (question.getType() === "paneldynamic" && (value || question.minPanelCount > 0)) return entriesFor(question, value);
    if (value === null || value === undefined) return value;
    const read = PARTS[question.getType()];
    if (read) return read(question, value);
    const length = question.getType() === "text" && DATE_LENGTH[question.inputType];
    // a date column of SQL arrives as 2026-12-24T00:00:00, which a date field does not show
    if (length && typeof value === "string") return length === 16 && value.length === 10 ? `${value}T00:00` : value.slice(0, length);
    const isList = ["checkbox", "tagbox", "ranking"].includes(question.getType());
    return isList && !Array.isArray(value) ? [value] : value;
}

/** What is given for some fields, by their names; `others` keeps what is no field. */
function answersFor(questions, given, { others = false } = {}) {
    const answers = {};
    if (!given || typeof given !== "object") return answers;
    const byName = new Map(questions.map((q) => [q.getValueName().toLowerCase(), q]));
    for (const [key, value] of Object.entries(given)) {
        const isComment = key.endsWith("-Comment");
        const question = byName.get((isComment ? key.slice(0, -8) : key).toLowerCase());
        if (!question && others) answers[key] = value;
        if (!question) continue;
        answers[question.getValueName() + (isComment ? "-Comment" : "")] = isComment ? value : valueFor(question, value);
    }
    return answers;
}

/**
 * The answers of a context that fit this form, by the names the form uses.
 * @param {{ isChecked?: boolean }} options -Context comes without what the form does not use: what is no
 * field there is read by a condition. Set-UDSurvey does not know the form, and changes only such a name
 * that -Context has set.
 */
export function fittingAnswers(survey, context, { isChecked = false } = {}) {
    const answers = answersFor(survey.getAllQuestions(false, false, false), context);
    for (const name of computedNames(survey)) if (context && Object.hasOwn(context, name)) answers[name] ??= context[name];
    const taken = new Set(Object.keys(answers).map((name) => name.toLowerCase()));
    for (const [name, value] of Object.entries(context && typeof context === "object" ? context : {})) {
        if (!taken.has(name.toLowerCase()) && (isChecked || Object.hasOwn(survey.data, name))) answers[name] = value;
    }
    return answers;
}

/**
 * Takes over what the reader has typed into a control that still has the focus: SurveyJS does so only when
 * they leave it, and a remount removes it before.
 * @param {Element | null | undefined} control
 */
export function takeTyping(survey, control) {
    if (!control?.id || survey.isDisposed) return;
    const question = survey.getAllQuestions(false, false, true).find((q) => q.inputId === control.id || q.commentId === control.id);
    if (!question) return;
    if (question.commentId === control.id) question.comment = control.value;
    else if (question.getType() === "text") question.inputValue = control.value;
    else if (question.getType() === "comment") question.value = control.value;
}
