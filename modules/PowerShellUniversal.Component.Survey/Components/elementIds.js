/*
 * The ids inside a form. PSU knows the form itself by the -Id of its author, whatever characters it has;
 * the elements in it get ids that are made of it here.
 */

/**
 * What the ids of a form's elements start with: SurveyJS counts them from 0 in every form of a page. It
 * looks some up as "#<id>", and aria attributes separate ids with spaces. So the prefix starts with a letter,
 * and a character of `id` that is no letter, digit or hyphen becomes its code: every form keeps its own.
 * @param {string} id the component's id: a GUID, or what the author chose
 */
export const elementPrefix = (id) => `udsv-${String(id).replace(/[^A-Za-z0-9-]/gu, (char) => `_${char.codePointAt(0).toString(16)}_`)}-`;

/** The id of the line under a field that says what its list does (QuestionStatus.jsx). */
export const statusId = (question) => `${question.survey.elementIdPrefix}${question.id}-status`;
