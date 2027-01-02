import { callEndpoint, errorsIn, isFailure, notRun } from "./answer.js";
import { goToStep } from "./model.js";
import { withInner } from "./restore.js";
import { answersUpTo, currentStep, visibleAnswers, visibleSteps } from "./snapshot.js";

/*
 * What stands between the reader and the next step: the lists of a step have loaded, SurveyJS finds no
 * error, and -OnValidateStep returns none. Once a remount has disposed of the form, nothing here goes on:
 * the new form asks for itself, and takes over the script that runs.
 */

/**
 * @param {import("./model.js").FormModel} survey
 * @param {{ lists: object, endpoint: (name: string) => Function, labels: Record<string, string>, ui: object, report: (errors: object[]) => void, kept?: { accepted: [string, string][], asked: [string, object][] } }} options
 * `kept` is what `keep` returned before a remount
 */
export function createChecks(survey, { lists, endpoint, labels, ui, report, kept }) {
    const listsOf = (page) => withInner(page.questions);
    /** Of each step -OnValidateStep accepted, its answers and those of the steps before it, by which it may judge. */
    const accepted = new Map(kept?.accepted);
    /** What -OnValidateStep was asked on the way that is being checked: step to { context, answer }. */
    const asked = new Map(kept?.asked);
    const answersOf = (page) => JSON.stringify(answersUpTo(survey, page));
    const answersNow = () => JSON.stringify(visibleAnswers(survey));

    /** Waits until no list of a step loads any more; false when one failed. */
    async function listsReady(page) {
        lists.update();
        await lists.until(() => !listsOf(page).some((q) => lists.isPending(q)));
        if (survey.isDisposed) return false;
        const failed = listsOf(page).find((q) => q.isVisibleInSurvey && lists.stateOf(q)?.state === "failed");
        if (!failed) return true;
        goToStep(survey, page);
        if (lists.stateOf(failed).isPageGone) report([{ field: "", message: labels.pageGone }]);
        else ui.focus.status(failed);
        return false;
    }

    /** Goes to a step in which SurveyJS found an error, and to the first field that has one. */
    function showStep(page) {
        goToStep(survey, page);
        page.validate(true, false);
        const question = page.getFirstQuestionToFocus(true);
        if (question) ui.focus.question(question);
    }

    /** SurveyJS's own checks of one step. */
    async function stepIsValid(page) {
        if (!(await listsReady(page))) return false;
        // a definition may put off all checks until Finish, or allow leaving a step with errors
        if (!survey.validationEnabled || survey.isValidateOnComplete || survey.validationAllowSwitchPages) return true;
        if (page.validate(true, false) !== false) return true;
        showStep(page);
        return false;
    }

    /** -OnValidateStep for a step; asked again when the reader changed an answer meanwhile. */
    async function scriptAccepts(page) {
        const script = endpoint("onValidateStep");
        if (!script) return true;
        for (;;) {
            const context = answersNow();
            if (asked.get(page.name)?.context !== context) {
                asked.set(page.name, { context, answer: callEndpoint(script, { Context: JSON.parse(context), CurrentStep: page.name }) });
            }
            const answer = await asked.get(page.name).answer;
            if (survey.isDisposed) return false;
            if (context !== answersNow()) {
                if (await stepIsValid(page)) continue;
                return false;
            }
            const hasFailed = isFailure(answer) || notRun(answer);
            const errors = hasFailed ? [{ field: "", message: notRun(answer) ? labels.pageGone : labels.checkFailed }] : errorsIn(answer);
            if (!errors.length) {
                accepted.set(page.name, answersOf(page));
                return true;
            }
            goToStep(survey, page);
            report(errors);
            return false;
        }
    }

    return {
        keep: () => ({ accepted: [...accepted], asked: [...asked] }),

        /** The way ended: the next one asks the script anew. */
        end: () => asked.clear(),

        /** Everything Next asks of the steps from the current one up to, not including, `target`. */
        async mayLeave(target) {
            for (let page = currentStep(survey); page && page !== target;) {
                if (!(await stepIsValid(page)) || !(await scriptAccepts(page))) return false;
                const steps = visibleSteps(survey);
                page = target ? steps[steps.indexOf(page) + 1] : null;
            }
            return true;
        },

        /** Waits while the next step could still turn out to be empty, so the reader never lands on it. */
        async nextStepKnown() {
            lists.update();
            await lists.until(() => {
                const steps = visibleSteps(survey);
                const next = steps[steps.indexOf(currentStep(survey)) + 1];
                const shown = next ? listsOf(next).filter((q) => q.isVisibleInSurvey) : [];
                return !shown.length || shown.some((q) => !lists.isPending(q));
            });
        },

        /**
         * Everything Review and Finish ask. The script checks each step it has not accepted yet with the
         * answers up to there: the last one, those before the step a restored draft starts on, and what
         * changed since.
         */
        async mayFinish() {
            for (const page of visibleSteps(survey)) if (!(await listsReady(page))) return false;
            if (survey.validationEnabled && !survey.validationAllowComplete) {
                const step = visibleSteps(survey).find((page) => page.validate(true, false) === false);
                if (step) {
                    showStep(step);
                    return false;
                }
            }
            for (const page of visibleSteps(survey)) {
                if (accepted.get(page.name) !== answersOf(page) && !(await scriptAccepts(page))) return false;
            }
            return true;
        }
    };
}
