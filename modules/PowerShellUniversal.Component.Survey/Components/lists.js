import { callEndpoint, isFailure, notRun } from "./answer.js";
import { HIDE_EMPTY } from "./definition.js";
import { createDependents } from "./dependents.js";
import { createHolding, dropUnoffered } from "./listAnswers.js";
import { createListStates, isShown, parentsOf } from "./listStates.js";
import { withoutReserved } from "./reserved.js";
import { entryAnswers, visibleAnswers } from "./snapshot.js";

/*
 * The lists of a form: -LoadOptions scripts, and choices from a web address (urlLists.js). Each field with
 * a list, in a repeating group each entry's, is in one of four states:
 *
 *   waiting   an answer it depends on is missing
 *   loading   the script runs; the newest request counts, late answers of older ones are dropped
 *   failed    the script failed, or PSU no longer knows the page (isPageGone); the reader can try again
 *   loaded    the options are there, possibly none
 *
 * An answer the field does not show is none (listAnswers.js).
 *
 * Only "loaded and empty" hides a field. `update` brings all states in line with the answers. It runs
 * after every change, and Next runs it itself, so it never acts on an older state.
 */

/** What a list is handed over under at a remount: "cluster", or "disks[0].store". */
const handKey = (survey, { source, panel }) => (panel ? `${source.group}[${survey.getQuestionByName(source.group).panels.indexOf(panel)}].` : "") + source.field;

/** Gives every field with a list its entry, and forgets those of removed entries of a repeating group. */
function syncEntries(survey, sources, entries) {
    const current = new Set();
    for (const source of sources) {
        const panels = source.group ? (survey.getQuestionByName(source.group)?.panels ?? []) : [null];
        for (const panel of panels) {
            const question = (panel ?? survey).getQuestionByName(source.field);
            if (!question) continue;
            current.add(question);
            if (!entries.has(question)) entries.set(question, { source, panel, state: "waiting", key: null, turn: 0, count: 0, choices: null, held: undefined, own: [...question.choices], hasLoaded: false });
        }
    }
    for (const question of entries.keys()) if (!current.has(question)) entries.delete(question);
}

/** Promises that resolve once their test holds; `check` asks all of them. */
function createWaiters() {
    const waiters = new Set();
    return {
        until: (test) => new Promise((resolve) => {
            if (test()) resolve();
            else waiters.add({ test, resolve });
        }),
        check() {
            for (const waiter of [...waiters]) if (waiter.test()) waiters.delete(waiter) && waiter.resolve();
        }
    };
}

/** Runs something once after everything that happens in this task, such as the conditions of a change. */
function onceAfterTask(run) {
    let scheduled = false;
    return () => {
        if (scheduled) return;
        scheduled = true;
        queueMicrotask(() => {
            scheduled = false;
            run();
        });
    };
}

/**
 * @param {object} survey the model
 * @param {{ sources: object[], clearDependent: boolean, endpoint: (prop: string) => Function, urls: { stateOf: (question: object) => object | null }, onChange: () => void }} options
 */
export function createLists(survey, { sources, clearDependent, endpoint, urls, onChange }) {
    /** @type {Map<object, { source: object, panel: object | null, state: string, key: string | null, turn: number, count: number, choices: object[] | null, held: unknown, own: object[], hasLoaded: boolean }>} `held` is an answer that waits for the list, `own` the field's options without it, `hasLoaded` whether the field shows those of the list */
    const entries = new Map();
    let handed = {};
    const waiters = createWaiters();

    const states = createListStates(survey, { entries, urls });
    const { stateOf, statusOf, isHiddenEmpty, need, waitsForAnswer, isPending } = states;
    const { giveBack, holdBack } = createHolding(survey, states);
    const dependents = createDependents(survey, states);

    function notify() {
        waiters.check();
        onChange();
    }

    function show(question, entry, choices) {
        entry.state = "loaded";
        entry.choices = choices;
        entry.count = choices.length;
        entry.hasLoaded = true;
        question.choices = choices;
        dropUnoffered(question, choices);
    }

    function load(question, entry, key) {
        const turn = ++entry.turn;
        entry.key = key;
        const kept = handed[handKey(survey, entry)];
        delete handed[handKey(survey, entry)];
        if (kept?.key === key) {
            show(question, entry, kept.choices);
            return;
        }
        entry.state = "loading";
        entry.choices = null;
        const payload = { Context: visibleAnswers(survey), ...(entry.panel ? { Item: entryAnswers(entry.panel) } : {}) };
        callEndpoint(endpoint(entry.source.prop), payload).then((answer) => {
            if (turn !== entry.turn || entries.get(question) !== entry) return;
            if (isFailure(answer) || notRun(answer)) Object.assign(entry, { state: "failed", isPageGone: notRun(answer) });
            else show(question, entry, withoutReserved((Array.isArray(answer) ? answer : [answer]).filter((c) => c !== null && c !== undefined)));
            update();
        });
    }

    function updateEntry(question, entry, isGiven) {
        if (!isShown(question)) return false;
        const isHeld = holdBack(question, entry);
        const needs = parentsOf(survey, entry).map(need);
        // an unanswered parent decides, also while another parent's list loads
        const open = needs.find((n) => n.wait === "answer") ?? needs.find((n) => n.wait);
        if (open) {
            // the options belonged to what was chosen in the parent, or in one before that
            if (entry.hasLoaded && waitsForAnswer(question)) {
                question.choices = entry.own;
                Object.assign(entry, { hasLoaded: false, key: null, choices: null });
            }
            if (entry.state === "waiting") return isHeld;
            // while a parent's own list loads again, the key stays: the same answer needs no new request
            Object.assign(entry, { state: "waiting", key: open.wait === "answer" ? null : entry.key, turn: entry.turn + 1 });
            return true;
        }
        const key = JSON.stringify(needs.map((n) => n.value));
        if (key === entry.key && entry.state !== "waiting") return isGiven && entry.state === "loaded" && dropUnoffered(question, entry.choices);
        giveBack(question, entry);
        if (key === entry.key && entry.choices) {
            show(question, entry, entry.choices);
            return true;
        }
        if (clearDependent && entry.key !== null && key !== entry.key && !question.isEmpty()) question.clearValue();
        load(question, entry, key);
        return true;
    }

    /**
     * Brings every list in line with the answers; one list may clear an answer another one depends on.
     * @param {{ isGiven?: boolean }} options answers were given from outside, so loaded lists look at them again
     */
    function update({ isGiven = false } = {}) {
        for (let round = 0, changed = true; changed && round <= entries.size + 2; round++) {
            syncEntries(survey, sources, entries);
            changed = false;
            // all of them first: a script that loads a list gets the answers
            for (const [question, entry] of entries) if (holdBack(question, entry)) changed = true;
            for (const [question, entry] of entries) if (updateEntry(question, entry, isGiven)) changed = true;
            // a list may depend on an answer that is free now
            if (dependents.update()) changed = true;
        }
        for (const question of survey.getAllQuestions(false, false, true)) if (question[HIDE_EMPTY]) question.hideIfChoicesEmpty = isHiddenEmpty(question);
        notify();
    }

    const schedule = onceAfterTask(update);
    const events = ["onValueChanged", "onQuestionVisibleChanged", "onPanelVisibleChanged", "onPageVisibleChanged", "onDynamicPanelAdded", "onDynamicPanelRemoved"];
    for (const name of events) survey[name].add(schedule);

    return {
        update,
        schedule,
        stateOf,
        /** Tells which fields have a list now, those of new entries and those nobody has asked for yet included. */
        fieldsWithList() {
            syncEntries(survey, sources, entries);
            return (question) => Boolean(stateOf(question));
        },
        statusOf,
        isPending,
        /** Resolves as soon as `test` holds; it is asked again after every change of a list. */
        until: waiters.until,
        retry(question) {
            const entry = entries.get(question);
            if (!entry) return;
            load(question, entry, entry.key);
            notify();
        },
        /** Loads every list again; answers stay while the new list offers them. */
        reload() {
            for (const [question, entry] of entries) {
                entry.choices = null;
                if (entry.key !== null && entry.state !== "waiting") load(question, entry, entry.key);
            }
            update();
        },
        /** Puts back all answers that are held, for a remount or before new ones are given; `update` holds them again. */
        release() {
            for (const [question, entry] of entries) giveBack(question, entry);
        },
        /** Runs what gives answers from outside; `update` comes after it (dependents.js). */
        give: dependents.give,
        /** What a remount needs so that no loaded list is asked for again. */
        keep: () => Object.fromEntries([...entries.values()].filter((e) => e.state === "loaded").map((e) => [handKey(survey, e), { key: e.key, choices: e.choices }])),
        take(kept) {
            handed = { ...kept };
        }
    };
}
