import { callEndpoint, componentsIn, errorsIn, isFailure } from "./answer.js";
import { showErrors } from "./fieldErrors.js";
import { goToStep } from "./model.js";
import { currentStep, visibleAnswers, visibleSteps } from "./snapshot.js";

/*
 * The way through the form. A step may be left forwards when its lists have loaded, SurveyJS finds no
 * error and -OnValidateStep returns none. Finish checks every step and then runs -OnFinish.
 */

/**
 * @param {import("./model.js").FormModel} survey
 * @param {{ lists: object, endpoint: (name: string) => Function, labels: Record<string, string>, ui: { focusStatus: (question: object) => void, say: (text: string | null) => void, busy: (busy: boolean) => void, finishing: (finishing: boolean) => void, finished: (components: object[] | null) => void } }} options
 */
export function connectNavigation(survey, { lists, endpoint, labels, ui }) {
    let busy = false;
    const listsOf = (page) => page.getNestedQuestions ? page.getNestedQuestions(false) : page.questions;

    /** Shows errors at their fields, the rest above the step. */
    const report = (errors) => {
        const general = showErrors(survey, errors);
        if (general.length) ui.say(general.map((text) => text || labels.checkFailed).join(" "));
    };

    /** Waits until no list of a step loads any more; false when one failed. */
    async function listsReady(page) {
        lists.update();
        await lists.until(() => !listsOf(page).some(lists.isPending));
        const failed = listsOf(page).find((q) => q.isVisibleInSurvey && lists.stateOf(q)?.state === "failed");
        if (!failed) return true;
        goToStep(survey, page);
        ui.focusStatus(failed);
        return false;
    }

    /** -OnValidateStep for a step; asked again when the reader changed an answer meanwhile. */
    async function scriptAccepts(page) {
        const script = endpoint("onValidateStep");
        if (!script) return true;
        for (;;) {
            const Context = visibleAnswers(survey);
            const answer = await callEndpoint(script, { Context, CurrentStep: page.name });
            if (JSON.stringify(Context) !== JSON.stringify(visibleAnswers(survey))) {
                if (await stepIsValid(page)) continue;
                return false;
            }
            const errors = isFailure(answer) ? [{ field: "", message: labels.checkFailed }] : errorsIn(answer);
            if (!errors.length) return true;
            goToStep(survey, page);
            report(errors);
            return false;
        }
    }

    /** SurveyJS's own checks of one step. */
    async function stepIsValid(page) {
        if (!(await listsReady(page))) return false;
        // a definition may put off all checks until Finish, or allow leaving a step with errors
        if (!survey.validationEnabled || survey.isValidateOnComplete || survey.validationAllowSwitchPages) return true;
        if (page.validate(true, false) !== false) return true;
        goToStep(survey, page);
        page.validate(true, true);
        return false;
    }

    /** Everything Next asks of the steps from the current one up to, not including, `target`. */
    async function mayLeave(target) {
        for (let page = currentStep(survey); page && page !== target;) {
            if (!(await stepIsValid(page)) || !(await scriptAccepts(page))) return false;
            const steps = visibleSteps(survey);
            page = target ? steps[steps.indexOf(page) + 1] : null;
        }
        return true;
    }

    /** Waits while the next step could still turn out to be empty, so the reader never lands on it. */
    async function nextStepKnown() {
        lists.update();
        await lists.until(() => {
            const steps = visibleSteps(survey);
            const next = steps[steps.indexOf(currentStep(survey)) + 1];
            const shown = next ? listsOf(next).filter((q) => q.isVisibleInSurvey) : [];
            return !shown.length || shown.some((q) => !lists.isPending(q));
        });
    }

    async function mayFinish() {
        for (const page of visibleSteps(survey)) if (!(await listsReady(page))) return false;
        if (survey.validationEnabled && !survey.validationAllowComplete) {
            const step = visibleSteps(survey).find((page) => page.validate(true, false) === false);
            if (step) {
                goToStep(survey, step);
                step.validate(true, true);
                return false;
            }
        }
        // the review was opened with these answers checked, and it cannot change them
        return survey.isShowingPreview || scriptAccepts(currentStep(survey));
    }

    survey.setGate(async (kind, go, target) => {
        if (busy) return;
        const steps = visibleSteps(survey);
        if (kind === "jump" && (survey.isShowingPreview || steps.indexOf(target) <= steps.indexOf(currentStep(survey)))) {
            go();
            return;
        }
        busy = true;
        ui.say(null);
        ui.busy(true);
        survey.setIsNavigationBlocked(true);
        let open;
        try {
            open = kind === "next" || kind === "jump" ? await mayLeave(target) : await mayFinish();
            if (open && kind === "next") await nextStepKnown();
        } finally {
            busy = false;
            survey.setIsNavigationBlocked(false);
            ui.busy(false);
        }
        if (open) go();
    });

    survey.onCompleting.add(async (_, options) => {
        options.allow = false;
        ui.say(null);
        ui.finishing(true);
        const answer = await callEndpoint(endpoint("onFinish"), { Context: visibleAnswers(survey, { signatures: true }) });
        ui.finishing(false);
        const errors = isFailure(answer) ? [{ field: "", message: labels.finishFailed }] : errorsIn(answer);
        if (errors.length) {
            // once SurveyJS has taken back the end
            setTimeout(() => report(errors), 0);
            return;
        }
        options.allow = true;
        ui.finished(componentsIn(answer));
    });

    // the step as -OnStepChange knows it: a review or a step that disappears is no change by itself
    let step = currentStep(survey)?.name;
    survey.onCurrentPageChanged.add(() => {
        const now = currentStep(survey)?.name;
        if (now === step || survey.isShowingPreview) return;
        const PreviousStep = step;
        step = now;
        callEndpoint(endpoint("onStepChange"), { Context: visibleAnswers(survey), CurrentStep: now, PreviousStep });
    });
    return { report };
}
