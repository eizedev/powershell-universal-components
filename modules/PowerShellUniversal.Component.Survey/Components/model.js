import { Model, QuestionHtmlModel, Serializer } from "survey-core";
import "survey-core/i18n/german";
import { HIDE_EMPTY, prepareDefinition } from "./definition.js";
import { fill } from "./labels.js";
import { currentStep } from "./snapshot.js";

// stands in for hideIfChoicesEmpty at fields with a list (definition.js); entries of a repeating group copy it
if (!Serializer.findProperty("selectbase", HIDE_EMPTY)) Serializer.addProperty("selectbase", { name: `${HIDE_EMPTY}:boolean`, visible: false });

/**
 * The html element with its {placeholders} left in place: SurveyJS fills in answers as HTML before
 * onProcessHtml sees the text. safeHtml (html.js) cleans the author's HTML first and fills in text.
 */
class SafeHtml extends QuestionHtmlModel {
    getProcessedText(text) {
        return text;
    }
}
Serializer.overrideClassCreator("html", () => new SafeHtml(""));

/**
 * SurveyJS's model with a gate at every way forward: Next, Review, Finish and a click in the progress
 * bar first ask `gate`, which waits for lists and scripts and then calls the way on itself
 * (navigation.js). Without a gate, or while the gate passes, SurveyJS decides alone.
 */
export class FormModel extends Model {
    #gate = null;
    #passing = false;

    setGate(gate) {
        this.#gate = gate;
    }

    #ask(kind, go, target) {
        if (!this.#gate || this.#passing) return go();
        this.#gate(kind, () => {
            this.#passing = true;
            try {
                go();
            } finally {
                this.#passing = false;
            }
        }, target);
        return false;
    }

    nextPage() {
        return this.#ask("next", () => super.nextPage());
    }

    performNext() {
        return this.#ask("next", () => super.performNext());
    }

    showPreview() {
        return this.#ask("review", () => super.showPreview());
    }

    tryComplete() {
        return this.#ask("finish", () => super.tryComplete());
    }

    tryNavigateToPage(page) {
        return this.#ask("jump", () => super.tryNavigateToPage(page), page);
    }
}

/** What the module wants of SurveyJS where the definition says nothing. */
const defaultsOf = (props, labels, stepCount) => ({
    showQuestionNumbers: false,
    widthMode: "responsive",
    showProgressBar: stepCount > 1,
    progressBarType: "pages",
    progressBarLocation: "top",
    progressBarShowPageTitles: true,
    questionErrorLocation: "bottom",
    pagePrevText: labels.back,
    pageNextText: labels.next,
    previewText: labels.review,
    editText: labels.edit,
    completeText: labels.finish,
    ...(props.review ? { showPreviewBeforeComplete: true } : {})
});

/**
 * The model of one form, ready but without lists and scripts.
 * @param {object} props the component's props
 * @param {{ definition: object, sources: object[], labels: Record<string, string>, language: string, isImageAllowed: (a: string) => boolean, connect: (survey: FormModel) => void }} options
 * `connect` runs before SurveyJS reads the definition, for what must be there when its lists start
 */
export function createModel(props, { definition, sources, labels, language, isImageAllowed, connect }) {
    const { json, ignored, blocked } = prepareDefinition(definition, { sources, labels, isImageAllowed });
    if (ignored.length) console.warn(`New-UDSurvey ${props.id}: ignored keys of the definition: ${ignored.join(", ")}`);
    const survey = new FormModel();
    // SurveyJS counts its ids from 0 in every form of a page
    survey.elementIdPrefix = `${props.id}-`;
    if (props.locale || !json.locale) survey.locale = language;
    connect(survey);
    const stepCount = (json.pages ?? []).length;
    survey.fromJSON({ ...defaultsOf(props, labels, stepCount), ...json });
    for (const page of survey.pages) page.id = survey.elementIdPrefix + page.id;
    if (props.locale) survey.locale = language;
    if (props.finishText) survey.completeText = props.finishText;
    // the module shows the end itself; hidden answers stay, no script gets them (snapshot.js)
    survey.showCompletePage = false;
    survey.clearInvisibleValues = "none";
    survey.onErrorCustomText.add((_, options) => {
        if (options.name === "required" && !options.obj?.requiredErrorText) options.text = labels.required;
    });
    const notices = new Map(blocked.filter((b) => b.field).map((b) => [b.field, fill(labels.notAllowed, { address: b.address })]));
    const general = blocked.filter((b) => !b.field).map((b) => fill(labels.notAllowed, { address: b.address }));
    return { survey, notices, general };
}

/** The id of the line under a field that says what its list does (QuestionStatus.jsx). */
export const statusId = (question) => `${question.survey.elementIdPrefix}${question.id}-status`;

/** A step by its name, in any case; only one the reader can see. */
export const findStep = (survey, name) => survey.pages.find((page) => page.isVisible && page.name.toLowerCase() === String(name ?? "").toLowerCase()) ?? null;

/** Shows a step without checking the ones before it. */
export function goToStep(survey, page) {
    if (survey.isShowingPreview) survey.cancelPreview(page);
    if (page !== currentStep(survey)) survey.currentPage = page;
}
