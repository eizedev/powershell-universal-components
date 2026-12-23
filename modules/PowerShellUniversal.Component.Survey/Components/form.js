import { addressRule, imageRule } from "./address.js";
import { parseAnswer } from "./answer.js";
import { runCommand } from "./commands.js";
import { safeHtml } from "./html.js";
import { labelsOf, languageOf } from "./labels.js";
import { createLists } from "./lists.js";
import { createModel, findStep } from "./model.js";
import { connectNavigation } from "./navigation.js";
import { fittingAnswers } from "./restore.js";
import { currentStep, visibleAnswers } from "./snapshot.js";
import { surveyTheme } from "./theme.js";
import { createUrlLists, fetchList } from "./urlLists.js";

/**
 * One form: SurveyJS's model with its lists, scripts and commands connected.
 * @param {object} props the component's props at its mount
 * @param {{ endpoint: (name: string) => Function | undefined, ui: object, kept: object | null, mode: string }} options
 * `endpoint` returns the current prop of that name; `kept` is what `keep` returned before a remount
 */
export function createForm(props, { endpoint, ui, kept, mode }) {
    const definition = parseAnswer(props.definition) ?? {};
    const sources = parseAnswer(props.lists) ?? [];
    const language = languageOf(props.locale || definition.locale || navigator.language);
    const labels = labelsOf(language, props.labels);
    const isAllowed = addressRule(props.allowedUrl, document.baseURI);
    const isImageAllowed = imageRule(isAllowed);
    let lists = null;
    let urls = null;
    const { survey, notices, general } = createModel(props, {
        definition, sources, labels, language, isImageAllowed,
        connect(model) {
            urls = createUrlLists(model, { isAllowed, send: fetchList(isAllowed), onChange: () => lists?.schedule() });
            model.onProcessHtml.add((_, options) => {
                options.html = safeHtml(options.html, (text) => model.processText(text, true), { isAllowed, isImageAllowed });
            });
            model.onChoicesLoaded.add((_, { choices }) => {
                for (const choice of choices ?? []) if (choice.imageLink && !isImageAllowed(choice.imageLink)) choice.imageLink = "";
            });
            model.onElementWrapperComponentName.add((_, options) => {
                if (options.wrapperName === "component" && options.element?.isQuestion) options.componentName = "udsv-question";
            });
        }
    });
    survey.applyTheme(surveyTheme(mode));
    lists = createLists(survey, { sources, clearDependent: Boolean(props.clearDependent), endpoint, urls, onChange: () => ui.lists() });
    lists.take(kept?.lists);
    const answers = kept?.data ?? fittingAnswers(survey, parseAnswer(props.context));
    if (Object.keys(answers).length) survey.mergeData(answers);
    lists.update();
    const start = findStep(survey, kept?.step ?? props.activeStep);
    survey.currentPage = start ?? survey.visiblePages[0];
    const { report } = connectNavigation(survey, { lists, endpoint, labels, ui });
    if (kept?.review) survey.isShowingPreview = true;
    return {
        survey,
        lists,
        labels,
        notices,
        general,
        stateOf: lists.stateOf,
        retry(question) {
            urls.retry(question);
            lists.retry(question);
        },
        run: (command) => runCommand(command, { survey, lists, urls, report }),
        dispose: () => survey.dispose(),
        // the answer to Get-UDElement
        state: () => ({ context: visibleAnswers(survey), currentStep: currentStep(survey)?.name ?? null }),
        // all answers, hidden ones too, for a remount
        keep: () => ({ data: survey.data, step: currentStep(survey)?.name, review: survey.isShowingPreview, lists: lists.keep() })
    };
}
