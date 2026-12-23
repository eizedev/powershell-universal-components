import { isShown, parentsOf } from "./listStates.js";

/*
 * What a list means for the answer of its field: what the list does not offer is dropped, and an answer
 * that was given before the list can load is held back until then, so the reader and the scripts see the
 * same. When that happens is the job of lists.js.
 */
const sameText = (a, b) => String(a) === String(b);

/** What of a value the options still offer, in their spelling; undefined when nothing is left. */
export function stillOffered(value, choices, special = []) {
    const offered = [...choices.map((c) => (c !== null && typeof c === "object" ? c.value : c)), ...special];
    const find = (v) => offered.find((o) => sameText(o, v));
    if (!Array.isArray(value)) return find(value);
    const rest = value.map(find).filter((v) => v !== undefined);
    return rest.length ? rest : undefined;
}

/** The values a field offers besides its list: other, none, and so on. */
const specialValues = (question) => ["Other", "None", "Refuse", "DontKnow"].filter((name) => question[`show${name}Item`]).map((name) => question[`${name[0].toLowerCase()}${name.slice(1)}Item`]?.value);

/** What of a field's answer these options offer. */
function offeredOf(question, choices) {
    const { value, valuePropertyName: property } = question;
    // SurveyJS shows any other value as the reader's own option, or as the text for Other
    if (question.isEmpty() || question.allowCustomChoices || (question.showOtherItem && !question.getStoreOthersAsComment())) return value;
    const special = specialValues(question);
    if (!property || !Array.isArray(value)) return stillOffered(value, choices, special);
    const rest = value.filter((one) => stillOffered(one?.[property], choices, special) !== undefined);
    return rest.length ? rest : undefined;
}

/** Drops what a list does not offer; true when that changed the answer. */
export function dropUnoffered(question, choices) {
    const rest = offeredOf(question, choices);
    if (JSON.stringify(rest) === JSON.stringify(question.value)) return false;
    if (rest === undefined) question.clearValue();
    else question.value = rest;
    return true;
}

/**
 * @param {object} survey the model
 * @param {{ need: (parent: object) => object, waitsForAnswer: (question: object) => boolean }} states of listStates.js
 */
export function createHolding(survey, { need, waitsForAnswer }) {
    /** Puts an answer that waited for the list back into its field. */
    function giveBack(question, entry) {
        const { held } = entry;
        entry.held = undefined;
        if (held !== undefined && question.isEmpty()) question.value = held;
    }

    /** Holds back an answer the field cannot show before the reader has answered another one. */
    function holdBack(question, entry) {
        if (question.isEmpty() || !isShown(question) || !waitsForAnswer(question)) return false;
        // the parent was emptied: the answer belonged to what was chosen there
        const isOver = entry.key !== null && parentsOf(survey, entry).some((parent) => need(parent).wait === "answer");
        const shown = isOver ? undefined : offeredOf(question, question.choices);
        if (JSON.stringify(shown) === JSON.stringify(question.value)) return false;
        // a copy: SurveyJS empties its own list
        entry.held = isOver ? undefined : JSON.parse(JSON.stringify(question.value));
        question.clearValue(!isOver);
        return true;
    }

    return { giveBack, holdBack };
}
