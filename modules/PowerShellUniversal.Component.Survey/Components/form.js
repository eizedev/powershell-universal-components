import { ComputedUpdater } from "survey-core";
import { addressRule } from "../../../shared/js/address.js";
import { frameRule, imageRule } from "./address.js";
import { parseAnswer } from "./answer.js";
import { runCommand } from "./commands.js";
import { keepErrors, restoreErrors } from "./fieldErrors.js";
import { safeHtml } from "./html.js";
import { labelsOf, languageOf } from "./labels.js";
import { createLists } from "./lists.js";
import { createModel, findStep } from "./model.js";
import { connectNavigation } from "./navigation.js";
import { withoutReserved } from "./reserved.js";
import { clearUnseen, fittingAnswers, takeTyping } from "./restore.js";
import { currentStep, visibleAnswers } from "./snapshot.js";
import { surveyTheme } from "./theme.js";
import { createUrlLists, fetchList } from "./urlLists.js";

/**
 * In the review, Edit stands beside the title of its step, not below its last field; SurveyJS's own
 * button stays where a step has no title. A step's title is made once, before there is a review.
 */
function editBesideTitle(survey) {
    const addEdit = (step, actions) => actions.push({
        id: "udsv-edit", title: survey.editText, ariaLabel: `${survey.editText}: ${step.title}`,
        visible: new ComputedUpdater(() => survey.isShowingPreview && step.hasQuestionToEdit), action: () => survey.cancelPreview(step)
    });
    survey.onGetPageTitleActions.add((_, { page, actions }) => addEdit(page, actions));
    survey.onGetPanelTitleActions.add((_, { panel, actions }) => panel.getType() === "page" && addEdit(panel, actions));
    survey.onGetPanelFooterActions.add((_, options) => {
        if (options.panel.title) options.actions = options.actions.filter((action) => action.id !== "cancel-preview");
    });
}

/**
 * One form: SurveyJS's model with its lists, scripts and commands connected.
 * @param {object} props the component's props at its mount
 * @param {{ endpoint: (name: string) => Function | undefined, ui: object, kept: object | null, mode: string, fontSize?: string }} options
 * `endpoint` returns the current prop of that name; `kept` is what `keep` returned before a remount
 */
export function createForm(props, { endpoint, ui, kept, mode, fontSize }) {
    const definition = parseAnswer(props.definition) ?? {};
    const sources = parseAnswer(props.lists) ?? [];
    const language = languageOf(props.locale || definition.locale || navigator.language);
    const labels = labelsOf(language, props.labels, Boolean(endpoint("onFinish")));
    const isAllowed = addressRule(props.allowedUrl, document.baseURI);
    const isImageAllowed = imageRule(isAllowed);
    const isFrameAllowed = frameRule(isAllowed);
    let lists = null;
    let urls = null;
    const { survey, notices, general } = createModel(props, {
        definition, sources, labels, language, isImageAllowed, isFrameAllowed,
        connect(model) {
            urls = createUrlLists(model, { isAllowed, send: fetchList, onChange: () => lists?.schedule() });
            model.onProcessHtml.add((_, options) => {
                options.html = safeHtml(options.html, (text) => model.htmlOwner?.fillIn(text) ?? model.processText(text, true), { isAllowed, isImageAllowed });
            });
            model.onChoicesLoaded.add((_, options) => {
                options.choices = withoutReserved(options.choices ?? []);
                for (const choice of options.choices) if (choice.imageLink && !isImageAllowed(choice.imageLink)) choice.imageLink = "";
            });
            editBesideTitle(model);
            // SurveyJS does not run the condition of a panel under a row when it makes that panel
            model.onMatrixDetailPanelVisibleChanged.add((_, { visible }) => visible && model.runConditions());
            model.onElementWrapperComponentName.add((_, options) => {
                if (options.wrapperName === "content-component") options.componentName = "udsv-question";
            });
        }
    });
    survey.applyTheme(surveyTheme(mode, fontSize));
    lists = createLists(survey, { sources, clearDependent: Boolean(props.clearDependent), endpoint, urls, onChange: () => ui.lists() });
    lists.take(kept?.lists);
    const answers = kept?.data ?? fittingAnswers(survey, parseAnswer(props.context), { isChecked: true });
    if (Object.keys(answers).length) lists.give(() => survey.mergeData(answers));
    if (!kept) clearUnseen(survey, lists.fieldsWithList());
    lists.update();
    const start = findStep(survey, kept?.step ?? props.activeStep);
    survey.currentPage = start ?? survey.visiblePages[0];
    const navigation = connectNavigation(survey, { lists, endpoint, labels, ui, kept });
    if (kept?.review) survey.isShowingPreview = true;
    restoreErrors(survey, kept?.errors);
    return {
        survey,
        lists,
        // for what SurveyJS draws (guardedReact.js)
        isImageAllowed,
        isFrameAllowed,
        labels,
        notices,
        general,
        statusOf: lists.statusOf,
        retry(question) {
            urls.retry(question);
            lists.retry(question);
        },
        run: (command) => runCommand(command, { survey, lists, urls, report: navigation.report }),
        resume: navigation.resume,
        dispose: () => survey.dispose(),
        // the answer to Get-UDElement
        state: () => ({ context: visibleAnswers(survey), currentStep: currentStep(survey)?.name ?? null }),
        // for a remount: all answers, hidden ones too, what stands in the focused control, and a
        // script that still runs
        keep(focused) {
            takeTyping(survey, focused);
            const errors = keepErrors(survey);
            lists.release();
            return { ...navigation.keep(), data: survey.data, step: currentStep(survey)?.name, review: survey.isShowingPreview, lists: lists.keep(), errors };
        }
    };
}
