import { goToStep, findStep } from "./model.js";
import { clearUnseen, fittingAnswers } from "./restore.js";
import { parseAnswer } from "./answer.js";

/*
 * Set-UDSurvey: PSU publishes the changed properties of an element on the topic of its id. They are read
 * there and not from the props, so two calls in a row both take effect.
 */
function setAnswers(survey, lists, context) {
    lists.release();
    const answers = Object.entries(fittingAnswers(survey, context));
    // twice: the first pass may clear an answer that follows another one (-ClearOn, -ClearDependent)
    for (let pass = 0; pass < 2; pass++) {
        lists.give(() => {
            // one after the other: setting one may clear the next (-ClearOn)
            for (const [name, value] of answers) {
                if (JSON.stringify(survey.getValue(name) ?? null) !== JSON.stringify(value)) survey.setValue(name, value);
            }
        });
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
