import { goToStep, findStep } from "./model.js";
import { clearUnseen, fittingAnswers } from "./restore.js";
import { parseAnswer } from "./answer.js";

/** Sets each answer the form does not hold, one after the other; returns their names. */
function setDiffering(survey, lists, answers) {
    const names = [];
    lists.give(() => {
        for (const [name, value] of answers) {
            if (JSON.stringify(survey.getValue(name) ?? null) === JSON.stringify(value)) continue;
            survey.setValue(name, value);
            names.push(name);
        }
    });
    return names;
}

/*
 * Set-UDSurvey: PSU publishes the changed properties of an element on the topic of its id. They are read
 * there and not from the props, so two calls in a row both take effect.
 */
function setAnswers(survey, lists, context) {
    lists.release();
    const answers = Object.entries(fittingAnswers(survey, context));
    // Setting one answer may clear another one (-ClearOn, -ClearDependent), and the values come in any order: so
    // again until nothing is left to set, or the same as before, which the form refuses. Each round settles one
    // more field of a chain, so there are never more rounds than values, and one to see that it is done
    for (let round = 0, before = null, set = null; round <= answers.length && set !== "[]" && (round === 0 || set !== before); round++) {
        before = set;
        set = JSON.stringify(setDiffering(survey, lists, answers));
        // before the lists ask their scripts, which get the answers
        clearUnseen(survey, lists.fieldsWithList());
        lists.update({ isGiven: true });
    }
}

/** Carries out one command: { context, activeStep, fieldError, reloadOptions }. */
export function runCommand(command, { survey, lists, urls, report }) {
    const given = parseAnswer(command);
    if (!given || typeof given !== "object") return;
    const context = parseAnswer(given.context);
    if (context && typeof context === "object") setAnswers(survey, lists, context);
    if (given.reloadOptions) {
        urls.reload();
        lists.reload();
    }
    const step = given.activeStep && findStep(survey, given.activeStep);
    if (step) goToStep(survey, step);
    else if (given.activeStep) console.warn(`Set-UDSurvey: the form shows no step "${given.activeStep}".`);
    if (given.fieldError) report([given.fieldError].flat());
}

/** Listens for Set-UDSurvey; returns the function that ends it. */
export function answerCommands(pubsub, id, run) {
    if (!id || typeof pubsub?.subscribe !== "function") return () => {};
    const token = pubsub.subscribe(id, (_topic, event) => {
        if (event?.type === "setState" && event.state?.command) run(event.state.command);
    });
    return () => pubsub.unsubscribe?.(token);
}
