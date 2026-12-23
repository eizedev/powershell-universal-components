import { callEndpoint, isFailure } from "./answer.js";
import { HIDE_EMPTY } from "./definition.js";
import { entryAnswers, visibleAnswers } from "./snapshot.js";

/*
 * The lists of a form: -LoadOptions scripts, and choices from a web address (urlLists.js). Each field with
 * a list, in a repeating group each entry's, is in one of four states:
 *
 *   waiting   an answer it depends on is missing
 *   loading   the script runs; the newest request counts, late answers of older ones are dropped
 *   failed    the script failed; the reader can try again
 *   loaded    the options are there, possibly none
 *
 * Only "loaded and empty" hides a field. `update` brings all states in line with the answers. It runs
 * after every change, and Next runs it itself, so it never acts on an older state.
 */
const sameText = (a, b) => String(a) === String(b);

/** Whether an element is shown as far as conditions go, its list aside. */
function isShown(element) {
    for (let e = element; e; e = e.parent ?? e.parentQuestion) if (!e.visible) return false;
    return true;
}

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

/** The fields a list depends on, of the form and of its own entry in a repeating group. */
const parentsOf = (survey, { source, panel }) => [
    ...(source.dependsOn ?? []).map((name) => survey.getQuestionByName(name)),
    ...(source.itemDependsOn ?? []).map((name) => panel?.getQuestionByName(name))
].filter(Boolean);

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
            if (!entries.has(question)) entries.set(question, { source, panel, state: "waiting", key: null, turn: 0, count: 0, choices: null });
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

/**
 * @param {object} survey the model
 * @param {{ sources: object[], clearDependent: boolean, endpoint: (prop: string) => Function, urls: { stateOf: (question: object) => object | null }, onChange: () => void }} options
 */
export function createLists(survey, { sources, clearDependent, endpoint, urls, onChange }) {
    /** @type {Map<object, { source: object, panel: object | null, state: string, key: string | null, turn: number, count: number }>} */
    const entries = new Map();
    let handed = {};
    let scheduled = false;
    const waiters = createWaiters();

    /** A list field's state: { state, address? } or null for a field without a list. */
    const stateOf = (question) => entries.get(question) ?? urls.stateOf(question);
    const isHiddenEmpty = (question) => Boolean(question[HIDE_EMPTY]) && stateOf(question)?.state === "loaded" && stateOf(question).count === 0;

    /** What the list needs from one parent: { wait } while that is open, else { value }. */
    function need(parent) {
        if (!isShown(parent) || isHiddenEmpty(parent)) return { value: null };
        const list = stateOf(parent);
        if (list && list.state !== "loaded") return { wait: "list" };
        if (!parent.isEmpty()) return { value: parent.value };
        // an empty list can never be answered
        if (list ? list.count > 0 : parent.isRequired) return { wait: "answer" };
        return { value: parent.getType() === "boolean" ? false : null };
    }

    /** Whether a list is on its way: it loads, or it waits for one that does. */
    function isPending(question) {
        const list = stateOf(question);
        if (!list || !isShown(question)) return false;
        if (list.state === "loading") return true;
        return list.state === "waiting" && Boolean(list.source) && !parentsOf(survey, list).some((p) => need(p).wait === "answer") && parentsOf(survey, list).some(isPending);
    }

    function notify() {
        waiters.check();
        onChange();
    }

    function show(question, entry, choices) {
        entry.state = "loaded";
        entry.choices = choices;
        entry.count = choices.length;
        question.choices = choices;
        if (question.isEmpty() || question.allowCustomChoices) return;
        const rest = stillOffered(question.value, choices, specialValues(question));
        if (JSON.stringify(rest) === JSON.stringify(question.value)) return;
        if (rest === undefined) question.clearValue();
        else question.value = rest;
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
            if (isFailure(answer)) entry.state = "failed";
            else show(question, entry, (Array.isArray(answer) ? answer : [answer]).filter((c) => c !== null && c !== undefined));
            update();
        });
    }

    function updateEntry(question, entry) {
        if (!isShown(question)) return false;
        const needs = parentsOf(survey, entry).map(need);
        // an unanswered parent decides, also while another parent's list loads
        const open = needs.find((n) => n.wait === "answer") ?? needs.find((n) => n.wait);
        if (open) {
            // the parent was emptied: the answer belonged to what was chosen there
            const wasAsked = entry.key !== null;
            if (open.wait === "answer" && wasAsked && !question.isEmpty()) question.clearValue();
            if (entry.state === "waiting") return false;
            // while a parent's own list loads again, the key stays: the same answer needs no new request
            Object.assign(entry, { state: "waiting", key: open.wait === "answer" ? null : entry.key, turn: entry.turn + 1 });
            return true;
        }
        const key = JSON.stringify(needs.map((n) => n.value));
        if (key === entry.key && entry.state !== "waiting") return false;
        if (key === entry.key && entry.choices) {
            show(question, entry, entry.choices);
            return true;
        }
        if (clearDependent && entry.key !== null && key !== entry.key && !question.isEmpty()) question.clearValue();
        load(question, entry, key);
        return true;
    }

    /** Brings every list in line with the answers; one list may clear an answer another one depends on. */
    function update() {
        for (let round = 0, changed = true; changed && round <= entries.size + 1; round++) {
            syncEntries(survey, sources, entries);
            changed = false;
            for (const [question, entry] of entries) if (updateEntry(question, entry)) changed = true;
        }
        for (const question of survey.getAllQuestions(false, false, true)) if (question[HIDE_EMPTY]) question.hideIfChoicesEmpty = isHiddenEmpty(question);
        notify();
    }

    /** `update` once after everything that happens in this task, such as the conditions of a change. */
    function schedule() {
        if (scheduled) return;
        scheduled = true;
        queueMicrotask(() => {
            scheduled = false;
            update();
        });
    }

    const events = ["onValueChanged", "onQuestionVisibleChanged", "onPanelVisibleChanged", "onPageVisibleChanged", "onDynamicPanelAdded", "onDynamicPanelRemoved"];
    for (const name of events) survey[name].add(schedule);

    return {
        update,
        schedule,
        stateOf,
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
        /** What a remount needs so that no loaded list is asked for again. */
        keep: () => Object.fromEntries([...entries.values()].filter((e) => e.state === "loaded").map((e) => [handKey(survey, e), { key: e.key, choices: e.choices }])),
        take(kept) {
            handed = { ...kept };
        }
    };
}
