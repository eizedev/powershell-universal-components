import { Helpers, ItemValue } from "survey-core";
import { computedNames, fieldsOf, makeDetails } from "./snapshot.js";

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

/** Finds what a name or a value from outside means: what is spelled just so, else the one that differs only in its case. */
function finder(items, spellingOf, isSame) {
    return (given) => {
        const exact = items.find((item) => spellingOf(item) === given);
        if (exact !== undefined) return exact;
        const alike = items.filter((item) => isSame(spellingOf(item), given));
        return alike.length === 1 ? alike[0] : undefined;
    };
}
const nameFinder = (items, nameOf) => finder(items, (item) => String(nameOf(item)), (a, b) => a.toLowerCase() === b.toLowerCase());

/** The rows of a table by the names the form uses; a row under its exact name wins. */
function rowsFor(table, value, read) {
    if (typeof value !== "object" || Array.isArray(value)) return null;
    const find = nameFinder(table.rows, (row) => row.value);
    const rows = Object.entries(value).map(([key, row]) => [String(find(key)?.value ?? key), key, read(row)]);
    return Object.fromEntries(rows.sort((a, b) => (a[0] === a[1]) - (b[0] === b[1])).map(([name, , row]) => [name, row]));
}

/** A chosen value, or a list of them, as the options spell it: SurveyJS shows an option as chosen only then. */
function chosenFor(options, value, property) {
    const find = finder(options, (option) => option.value, (a, b) => Helpers.isTwoValueEquals(a, b, false, false, true));
    const own = (one) => find(one)?.value ?? one;
    const read = (one) => (property && one && typeof one === "object" ? { ...one, [property]: own(one[property]) } : own(one));
    return Array.isArray(value) ? [...new Map(value.map(read).map((one) => [JSON.stringify(one), one])).values()] : read(value);
}

/** Which side of a switch a value means: its own two values in any case, true and false, 1 and 0; undefined for any other. */
function sideOf(question, value) {
    const own = [question.getValueTrue(), question.getValueFalse()];
    const spelled = (one) => (typeof one === "object" ? "" : String(one).trim().toLowerCase());
    const given = spelled(value);
    return own[[own.map(spelled), ["true", "false"], ["1", "0"]].map((pair) => pair.indexOf(given)).find((side) => side >= 0)];
}

/** The options of a field; a cell without its own has those of its table. */
function optionsOf(question, table) {
    if (question.getType() === "rating") return question.rateValues.length ? question.rateValues : question.visibleChoices;
    const own = question.activeChoices ?? [];
    return own.length || !question.activeChoices ? own : (table?.choices ?? own);
}

/** One row of a table; what is no field there, such as the id of a record, stays. */
const rowFor = (table, row) => answersFor([...table.columns.map((column) => column.templateQuestion), ...table.detailPanel.questions], row, { table });

/** How the types whose value has named parts take it; what has no parts is no answer to them. */
const PARTS = {
    matrixdynamic: (table, value) => (typeof value === "object" ? [value].flat().map((row) => rowFor(table, row)) : null),
    matrixdropdown: (table, value) => rowsFor(table, value, (row) => rowFor(table, row)),
    matrix: (grid, value) => rowsFor(grid, value, (chosen) => chosenFor(grid.columns, chosen)),
    multipletext: (question, value) => (typeof value === "object" ? answersFor(question.items.map((item) => item.editor), value, { table: question }) : null)
};

/** A value as its field holds it; undefined when it says nothing to the field, which then stays as it is. */
export function valueFor(question, value, table) {
    if (value === null && isSwitch(question)) return question.getValueFalse();
    if (question.getType() === "paneldynamic" && (value || question.minPanelCount > 0)) return entriesFor(question, value);
    if (value === null || value === undefined) return value;
    if (question.getType() === "boolean") return sideOf(question, value);
    const read = PARTS[question.getType()];
    if (read) return read(question, value);
    const length = question.getType() === "text" && DATE_LENGTH[question.inputType];
    // a date column of SQL arrives as 2026-12-24T00:00:00, which a date field does not show
    if (length && typeof value === "string") return length === 16 && value.length === 10 ? `${value}T00:00` : value.slice(0, length);
    const isList = ["checkbox", "tagbox", "ranking"].includes(question.getType());
    const options = optionsOf(question, table);
    const given = Array.isArray(value) ? value.filter((one) => one !== null) : value;
    const chosen = options.length ? chosenFor(options, given, question.valuePropertyName) : given;
    return isList && !Array.isArray(chosen) ? [chosen] : chosen;
}

/**
 * What is given for some fields, by their names; a field under its exact name wins.
 * @param {{ table?: object }} options the table the fields stand in: its rows keep what is no field
 */
function answersFor(questions, given, { table } = {}) {
    if (!given || typeof given !== "object") return {};
    const find = nameFinder(questions, (q) => q.getValueName());
    const answers = [];
    for (const [key, value] of Object.entries(given)) {
        const question = find(key);
        const commented = !question && /-comment$/i.test(key) && find(key.slice(0, -"-Comment".length));
        const name = question ? question.getValueName() : commented && `${commented.getValueName()}-Comment`;
        const answer = question ? valueFor(question, value, table) : value;
        if (name && answer !== undefined) answers.push([name, key, answer]);
        else if (!name && table) answers.push([key, key, value]);
    }
    return Object.fromEntries(answers.sort((a, b) => (a[0] === a[1]) - (b[0] === b[1])).map(([name, , value]) => [name, value]));
}

/**
 * The answers of a context that fit this form, by the names the form uses.
 * @param {{ isChecked?: boolean }} options -Context comes without what the form does not use: what is no
 * field there is read by a condition. Set-UDSurvey does not know the form, and changes only such a name
 * that -Context has set.
 */
export function fittingAnswers(survey, context, { isChecked = false } = {}) {
    const questions = survey.getAllQuestions(false, false, false);
    const answers = answersFor(questions, context);
    const fields = questions.map((q) => q.getValueName());
    for (const name of computedNames(survey)) if (context && Object.hasOwn(context, name) && !fields.includes(name)) answers[name] = context[name];
    const taken = new Set([...Object.keys(answers), ...fields].map((name) => name.toLowerCase()));
    for (const [name, value] of Object.entries(context && typeof context === "object" ? context : {})) {
        if (!taken.has(name.toLowerCase()) && (isChecked || Object.hasOwn(survey.data, name))) answers[name] = value;
    }
    return answers;
}

/** Questions with those of their entries and rows; SurveyJS itself lists none of a hidden row. */
export function withInner(questions) {
    return questions.flatMap((question) => {
        if (question.getType() === "paneldynamic") return [question, ...withInner(question.panels.flatMap((panel) => panel.questions))];
        if (!["matrixdynamic", "matrixdropdown"].includes(question.getType())) return [question];
        makeDetails(question);
        return [question, ...withInner(question.allRows.flatMap(fieldsOf))];
    });
}

/** Whether a rating holds a value it does not offer: SurveyJS itself leaves that. */
const isUnseenRating = (question) => question.getType() === "rating" && !question.isEmpty() && !ItemValue.getItemByValue(question.visibleChoices, question.value);

/**
 * Empties fields whose given option the reader does not see, as SurveyJS does when it hides an option: so
 * the field looks empty, and -Required asks for it. Fields with a list are left to lists.js: theirs may
 * still be on its way, and until it is there they have no options.
 * @param {(question: object) => boolean} hasList
 */
export function clearUnseen(survey, hasList) {
    for (const question of withInner(survey.getAllQuestions(false, false, false))) {
        if (hasList(question)) continue;
        if (isUnseenRating(question)) question.clearValue();
        else if (question.activeChoices?.length) question.clearIncorrectOwnValue();
    }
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
