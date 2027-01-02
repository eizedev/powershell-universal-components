import { callEndpoint, componentsIn, errorsIn, isFailure, notRun } from "./answer.js";
import { createChecks } from "./checks.js";
import { showErrors } from "./fieldErrors.js";
import { currentStep, visibleAnswers, visibleSteps } from "./snapshot.js";

/*
 * The way through the form: Next, Review, Finish (also by a trigger or a time limit) and a click in the
 * progress bar go on once checks.js has no objection. Finish then runs -OnFinish, once. Both go on in the
 * new form when PSU remounts the component meanwhile.
 */

/**
 * @param {import("./model.js").FormModel} survey
 * @param {{ lists: object, endpoint: (name: string) => Function, labels: Record<string, string>, ui: { focus: object, say: (text: string | null) => void, busy: (kind: string | null) => void, finishing: (finishing: boolean) => void, finished: (components: object[] | null) => void }, kept?: { going: { kind: string, step?: string } | null, sending: Promise<unknown> | null } }} options
 * `kept` is what `keep` returned before a remount
 */
export function connectNavigation(survey, { lists, endpoint, labels, ui, kept }) {
    /** The way on that is being checked. */
    let going = null;
    /** The answer of -OnFinish while it runs. */
    let sending = kept?.sending ?? null;

    const complain = (text) => {
        ui.say(text);
        ui.focus.message();
    };

    /** Shows errors at their fields, the rest above the step. */
    const report = (errors) => {
        const { general, shown } = showErrors(survey, errors, ui.focus.question);
        if (!general.length) return;
        ui.say(general.map((text) => text || labels.checkFailed).join(" "));
        if (!shown) ui.focus.message();
    };
    const checks = createChecks(survey, { lists, endpoint, labels, ui, report, kept });

    async function mayGo(kind, target) {
        try {
            if (kind === "review" || kind === "finish") return await checks.mayFinish();
            if (!(await checks.mayLeave(target))) return false;
            if (kind === "next") await checks.nextStepKnown();
            return true;
        } catch (error) {
            if (survey.isDisposed) return false;
            // a check that breaks, such as a pattern the browser cannot read, must not leave a dead button
            console.error("New-UDSurvey: a check of the answers failed.", error);
            complain(labels.checkFailed);
            return false;
        }
    }

    survey.setGate(async (kind, go, target) => {
        if (going || sending) return;
        const steps = visibleSteps(survey);
        if (kind === "jump" && (survey.isShowingPreview || steps.indexOf(target) <= steps.indexOf(currentStep(survey)))) {
            go();
            return;
        }
        going = { kind, step: target?.name };
        ui.say(null);
        ui.busy(kind);
        survey.setIsNavigationBlocked(true);
        const open = await mayGo(kind, target);
        // a remount took all of this to a new form
        if (survey.isDisposed) return;
        going = null;
        checks.end();
        survey.setIsNavigationBlocked(false);
        ui.busy(null);
        if (open) go();
    });

    /** Waits for -OnFinish and shows its result; true when the form is through. */
    async function finish() {
        ui.say(null);
        ui.finishing(true);
        const answer = await sending;
        if (survey.isDisposed) return false;
        sending = null;
        ui.finishing(false);
        // both once SurveyJS has taken back the end
        if (isFailure(answer) || notRun(answer)) setTimeout(() => complain(notRun(answer) ? labels.pageGone : labels.finishFailed), 0);
        else if (errorsIn(answer).length) setTimeout(() => report(errorsIn(answer)), 0);
        else {
            ui.finished(componentsIn(answer));
            return true;
        }
        return false;
    }

    survey.onCompleting.add(async (_, options) => {
        options.allow = false;
        sending = callEndpoint(endpoint("onFinish"), { Context: visibleAnswers(survey, { signatures: true }) });
        options.allow = await finish();
    });

    const ways = {
        next: () => survey.nextPage(),
        review: () => survey.showPreview(),
        finish: () => survey.tryComplete(),
        jump: (step) => survey.tryNavigateToPage(survey.getPageByName(step))
    };

    // the step as -OnStepChange knows it: a review or a step that disappears is no change by itself
    let step = currentStep(survey)?.name;
    survey.onCurrentPageChanged.add(() => {
        const now = currentStep(survey)?.name;
        if (now === step || survey.isShowingPreview) return;
        const PreviousStep = step;
        step = now;
        callEndpoint(endpoint("onStepChange"), { Context: visibleAnswers(survey), CurrentStep: now, PreviousStep });
    });
    return {
        report,
        keep: () => ({ ...checks.keep(), going, sending }),
        /** After a remount: goes on with the way that was being checked, or the -OnFinish that runs. */
        async resume() {
            if (kept?.going) ways[kept.going.kind](kept.going.step);
            if (!sending) return;
            survey.setIsNavigationBlocked(true);
            await finish();
            if (!survey.isDisposed) survey.setIsNavigationBlocked(false);
        }
    };
}
