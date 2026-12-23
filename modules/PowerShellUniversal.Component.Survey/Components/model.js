import { Model } from "survey-core";
import "survey-core/i18n/german";
import { prepareDefinition } from "./definition.js";
import { fill } from "./labels.js";
import "./questions.js";
import { currentStep } from "./snapshot.js";

/**
 * SurveyJS's model with a gate at every way forward: Next, Review, Finish, a trigger or time limit that
 * finishes and a click in the progress bar first ask `gate`, which waits for lists and scripts and then
 * calls the way on itself (navigation.js). Without a gate, or while the gate passes, SurveyJS decides alone.
 */
export class FormModel extends Model {
    #gate = null;
    /** The way on the gate has opened, while SurveyJS takes it. */
    #passing = null;
    /** A trigger ended the form while SurveyJS was on its way to the next step. */
    #isEnding = false;
    #isTimeUp = false;
    /** The html element whose text is being worked out (questions.js). */
    htmlOwner = null;

    setGate(gate) {
        this.#gate = gate;
        // a trigger that ends the form on Next: SurveyJS would show the next step first
        this.onCurrentPageChanging.add((_, options) => {
            if (this.#isEnding) options.allow = false;
        });
    }

    #ask(kind, go, target) {
        if (!this.#gate || this.#passing) return go();
        this.#gate(kind, () => {
            this.#passing = kind;
            try {
                go();
            } finally {
                this.#passing = null;
                this.#isEnding = false;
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

    /** The end itself: a trigger gets here past tryComplete. */
    doComplete(...how) {
        if (!this.#gate || this.#passing === "finish") return super.doComplete(...how);
        this.#isEnding = this.#passing !== null;
        this.#passing = null;
        return this.#ask("finish", () => super.doComplete(...how));
    }

    /** SurveyJS tries to finish with every second after the time limit: once is enough, the reader may still correct. */
    doTimer(page) {
        const isTimeUp = this.timeLimit > 0 && this.timeLimit <= this.timeSpent;
        if (isTimeUp && (this.#isTimeUp || this.isNavigationBlocked)) return;
        this.#isTimeUp = isTimeUp;
        super.doTimer(page);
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
 * What the ids of a form's elements start with: SurveyJS counts them from 0 in every form of a page. It
 * looks some up as "#<id>", and aria attributes separate ids with spaces. So the prefix starts with a letter,
 * and a character of `id` that is no letter, digit or hyphen becomes its code: every form keeps its own.
 */
export const elementPrefix = (id) => `udsv-${String(id).replace(/[^A-Za-z0-9-]/gu, (char) => `_${char.codePointAt(0).toString(16)}_`)}-`;

/**
 * The model of one form, ready but without lists and scripts.
 * @param {object} props the component's props
 * @param {{ definition: object, sources: object[], labels: Record<string, string>, language: string, isImageAllowed: (a: string) => boolean, isFrameAllowed: (a: string) => boolean, connect: (survey: FormModel) => void }} options
 * `connect` runs before SurveyJS reads the definition, for what must be there when its lists start
 */
export function createModel(props, { definition, sources, labels, language, isImageAllowed, isFrameAllowed, connect }) {
    const { json, blocked } = prepareDefinition(definition, { sources, labels, isImageAllowed, isFrameAllowed });
    const survey = new FormModel();
    survey.elementIdPrefix = elementPrefix(props.id);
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
