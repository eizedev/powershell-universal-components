import { valueFor } from "./restore.js";

/*
 * Fields that take their options from another field (choicesFromQuestion of a definition), also in the
 * entries of a repeating group. SurveyJS drops an answer of theirs that the other field does not offer at
 * that moment, and while the list of the other field loads, that is every answer. So SurveyJS keeps an
 * answer given from outside (keepIncorrectValues) until that list is there. Until then no script gets
 * it (snapshot.js), and Next and Finish wait for the list (listStates.js).
 */

/**
 * @param {object} survey the model
 * @param {{ stateOf: (question: object) => { state: string } | null, isPending: (question: object) => boolean }} states of listStates.js
 */
export function createDependents(survey, { stateOf, isPending }) {
    /** The fields whose given answer SurveyJS keeps for now. */
    const open = new Set();
    // a list of its own comes first
    const sourceOf = (question) => (question.choicesFromQuestion && !stateOf(question) ? question.data?.findQuestionByName(question.choicesFromQuestion) : null);
    const isComing = (source) => isPending(source) || (source.isVisibleInSurvey && stateOf(source)?.state === "failed");

    /** Whether the options of a field are on their way, also through several fields; two that name each other end it. */
    function isWaiting(question, seen = new Set()) {
        const source = sourceOf(question);
        if (!source || seen.has(question)) return false;
        return isComing(source) || isWaiting(source, seen.add(question));
    }

    /** The open fields, each after the one its options come from. */
    function inOrder() {
        const ordered = new Set();
        const visit = (question, seen) => {
            const source = sourceOf(question);
            if (source && !seen.has(question)) visit(source, seen.add(question));
            if (open.has(question)) ordered.add(question);
        };
        for (const question of open) visit(question, new Set());
        return ordered;
    }

    return {
        /** Runs `set`, which gives answers from outside, and keeps those of these fields until `update` has seen their options. */
        give(set) {
            survey.keepIncorrectValues = true;
            set();
            for (const question of survey.getAllQuestions(false, false, true)) {
                if (question.isEmpty() || !sourceOf(question)) continue;
                question.keepIncorrectValues = true;
                open.add(question);
            }
            survey.keepIncorrectValues = false;
        },
        /** Compares each kept answer with the options once they are there: it gets their spelling, or SurveyJS drops it. True when there was one. */
        update() {
            const before = open.size;
            for (const question of inOrder()) {
                if (isWaiting(question)) continue;
                open.delete(question);
                question.keepIncorrectValues = false;
                if (question.isEmpty()) continue;
                const spelled = valueFor(question, question.value);
                if (JSON.stringify(spelled) !== JSON.stringify(question.value)) question.value = spelled;
                question.clearIncorrectValues();
            }
            return open.size < before;
        }
    };
}
