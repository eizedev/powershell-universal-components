import { changesOf, linkChanges } from "./formValues.js";
import { givenLinks, keyOf } from "./given.js";
import { closesCircle } from "./links.js";
import { below } from "./tasks.js";

/*
 * Saving the task form (TaskForm.jsx): a new task goes to -OnCreate, a changed one takes the way of every
 * edit in the chart (planEdits.js). The form stays open until the scripts ran, so a failure loses no input.
 */

/** What -OnCreate gets: the task asked for, with the values of the form. */
function wishOf(form, { title, start, end, kind, type, below }) {
    const { target, place, copyOf, notLoaded } = form;
    // another parent than that of the task it was asked for: below it, as its child
    const at = below === form.below ? { parent: form.parent, target, place } : below ? { parent: below, target: below, place: "child" } : { parent: null, target: null, place: null };
    return { title, start, end, kind, type: type || null, ...at, copyOf, notLoaded };
}

/** Whether a dependency the form adds closes a circle with the plan's others, without those the form deletes. */
function closing(plan, changes) {
    const { given, links } = plan.read();
    const gone = new Set(changes.filter(([action]) => action === "delete-link").map(([, { id }]) => keyOf(links.find((l) => l.id === id))));
    const all = givenLinks(given).filter((l) => !gone.has(keyOf(l)));
    return changes.some(([action, { link }]) => {
        if (action !== "add-link") return false;
        const closes = closesCircle(all, link.source, link.target);
        all.push(link);
        return closes;
    });
}

/**
 * @param {object} plan plan.js
 * @param {{text: (key: string, values?: object) => string, types: object[]}} context
 * @returns {Promise<string>} what went wrong, for the form; empty when it is saved
 */
export function saveForm(plan, form, values, { text, types, makeRoom }) {
    const there = (id) => !id || Boolean(plan.task(id));
    const gone = Promise.resolve(text("taskGone"));
    if (form.isNew) return there(values.below) ? plan.create(wishOf(form, values), true) : gone;
    // new rows can have come while the form was open
    const links = linkChanges(form, values, plan.read().links);
    if (!there(form.id) || !links.every(([, data]) => there(data.link?.source))) return gone;
    if (closing(plan, links)) return Promise.resolve(text("linkCircle"));
    const changes = changesOf(form, values, types);
    if (changes?.type && (plan.task(form.id).lazy || below(plan.read().tasks, form.id).length)) return Promise.resolve(text("kindFixed"));
    return plan.run(() => {
        // the dependencies first: a task's edit is reported once the reader's action is over
        links.forEach(([action, data]) => plan.api().exec(action, data));
        if (changes?.start) makeRoom([{ ...plan.task(form.id), ...changes }]);
        if (changes) plan.api().exec("update-task", { id: form.id, task: changes });
    }, true);
}
