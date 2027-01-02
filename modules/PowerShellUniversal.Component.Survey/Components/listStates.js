import { HIDE_EMPTY } from "./definition.js";

/*
 * What the state of one list means for the fields around it: whether it hides its field, what a list that
 * depends on it gets, and what the reader is told. Changing the states is the job of lists.js.
 */

/** Whether an element is shown as far as conditions go, its list aside. */
export function isShown(element) {
    for (let e = element; e; e = e.parent ?? e.parentQuestion) if (!e.visible) return false;
    return true;
}

/** The fields a list depends on, of the form and of its own entry in a repeating group. */
export const parentsOf = (survey, { source, panel }) => [
    ...(source.dependsOn ?? []).map((name) => survey.getQuestionByName(name)),
    ...(source.itemDependsOn ?? []).map((name) => panel?.getQuestionByName(name))
].filter(Boolean);

/**
 * @param {object} survey the model
 * @param {{ entries: Map<object, object>, urls: { stateOf: (question: object) => object | null } }} options
 * the lists of scripts by their field (lists.js), and those of web addresses (urlLists.js)
 */
export function createListStates(survey, { entries, urls }) {
    /** A list field's state: { state, address? } or null for a field without a list. */
    const stateOf = (question) => entries.get(question) ?? urls.stateOf(question);
    const isHiddenEmpty = (question) => Boolean(question[HIDE_EMPTY]) && stateOf(question)?.state === "loaded" && stateOf(question).count === 0;

    /** The field whose list a kept answer waits for (dependents.js), also through several fields; null for any other field. */
    function awaited(question, seen = new Set()) {
        if (!question?.keepIncorrectValues || seen.has(question)) return null;
        const source = question.data?.findQuestionByName(question.choicesFromQuestion);
        return source && stateOf(source) ? source : awaited(source, seen.add(question));
    }

    /** What the list needs from one parent: { wait } while that is open, else { value }. */
    function need(parent) {
        if (!isShown(parent) || isHiddenEmpty(parent)) return { value: null };
        const list = stateOf(parent);
        if ((list && list.state !== "loaded") || parent.keepIncorrectValues) return { wait: "list" };
        if (!parent.isEmpty()) return { value: parent.value };
        // an empty list can never be answered
        if (list ? list.count > 0 : parent.isRequired) return { wait: "answer" };
        return { value: null };
    }

    /** Whether a list cannot load before the reader has answered a field, one it depends on or one before that. */
    function waitsForAnswer(question) {
        const list = stateOf(question);
        if (!list?.source) return list?.state === "waiting";
        return parentsOf(survey, list).some((p) => need(p).wait === "answer" || (need(p).wait === "list" && waitsForAnswer(p)));
    }

    /** Whether the options of a field are on their way: its list loads, or waits for one that does. */
    function isPending(question, seen = new Set()) {
        // two that wait for each other wait for nothing
        if (seen.has(question)) return false;
        seen.add(question);
        const source = awaited(question);
        if (source) return isPending(source, seen);
        const list = stateOf(question);
        if (!list || !isShown(question)) return false;
        if (list.state === "loading") return true;
        return list.state === "waiting" && Boolean(list.source) && !parentsOf(survey, list).some((p) => need(p).wait === "answer") && parentsOf(survey, list).some((p) => isPending(p, seen));
    }

    /**
     * What the line under a field says about its list: { state, address? }, or null for nothing. A list that
     * waits for another one shows what that one does; when it failed, only the failed one speaks.
     */
    function statusOf(question) {
        const list = stateOf(question);
        if (!list || list.state === "loaded") return null;
        if (list.state !== "waiting" || !list.source) return list;
        const parents = parentsOf(survey, list);
        if (parents.some((p) => need(p).wait === "answer" || statusOf(p)?.state === "waiting")) return { state: "waiting" };
        return isPending(question) ? { state: "loading" } : null;
    }

    return { stateOf, statusOf, isHiddenEmpty, need, waitsForAnswer, isPending };
}
