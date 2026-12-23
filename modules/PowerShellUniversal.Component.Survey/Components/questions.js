import { ChoicesRestful, QuestionButtonGroupModel, QuestionHtmlModel, QuestionImageModel, QuestionRichTextModel, QuestionSignaturePadModel, RichText, Serializer } from "survey-core";
import { isYouTubeNoCookie } from "./address.js";
import { HIDE_EMPTY } from "./definition.js";
import { safeRichText } from "./html.js";

/*
 * SurveyJS's own classes where a rule of the module has to hold for every field, however deep it stands.
 */

// stands in for hideIfChoicesEmpty at fields with a list (definition.js); entries of a repeating group copy it
if (!Serializer.findProperty("selectbase", HIDE_EMPTY)) Serializer.addProperty("selectbase", { name: `${HIDE_EMPTY}:boolean`, visible: false });

/**
 * The html element with its {placeholders} left in place: SurveyJS fills in answers as HTML before
 * onProcessHtml sees the text. safeHtml (html.js) cleans the author's HTML first and fills in text, with
 * `fillIn`, which also knows the entry of a repeating group ({panel.name}).
 */
class SafeHtml extends QuestionHtmlModel {
    getProcessedText(text) {
        return text;
    }

    fillIn(text) {
        return super.getProcessedText(text);
    }

    processHtml(html) {
        if (!this.survey) return "";
        this.survey.htmlOwner = this;
        try {
            return super.processHtml(html);
        } finally {
            this.survey.htmlOwner = null;
        }
    }
}
Serializer.overrideClassCreator("html", () => new SafeHtml(""));

/** The image or video: a frame also for YouTube's player without cookies. */
class ImageOrPlayer extends QuestionImageModel {
    isYoutubeVideo() {
        return super.isYoutubeVideo() || isYouTubeNoCookie(this.imageLink ?? "");
    }
}
Serializer.overrideClassCreator("image", () => new ImageOrPlayer(""));

/** The button group: SurveyJS calls the element around its radio buttons a text box. */
class RadioButtonGroup extends QuestionButtonGroupModel {
    get ariaRole() {
        return this.isDropdown ? "group" : "radiogroup";
    }
}
Serializer.overrideClassCreator("buttongroup", () => new RadioButtonGroup(""));

const PICTURE = /^data:image\/[a-z0-9.+-]+[;,]/i;
const pictureOnly = (value) => (typeof value === "string" && PICTURE.test(value) ? value : undefined);

/** The signature pad takes a picture that is in the answer itself, never the address of one. */
class SafeSignature extends QuestionSignaturePadModel {
    setQuestionValue(value, ...rest) {
        super.setQuestionValue(pictureOnly(value), ...rest);
    }

    loadPreview(value) {
        super.loadPreview(pictureOnly(value));
    }
}
Serializer.overrideClassCreator("signaturepad", () => new SafeSignature(""));

/** The rich text, whose value is HTML: cleaned wherever it comes from, then written as SurveyJS's editor writes it. */
class SafeRichText extends QuestionRichTextModel {
    setQuestionValue(value, ...rest) {
        const html = value && safeRichText(value, this.survey?.isLinkAllowed ?? (() => false));
        super.setQuestionValue(html && RichText.sanitizeHtml(html, { inline: !this.acceptCarriageReturn }), ...rest);
    }
}
Serializer.overrideClassCreator("richtext", () => new SafeRichText(""));

/*
 * Choices from a web address load through the form (urlLists.js), which checks the address. A field that
 * is not part of a form yet, such as the pattern of a matrix column, has none: it waits. SurveyJS asks
 * again once the field is in its form. Its own two ways to send
 * stay closed: a backstop that nothing reaches while the form is its provider, so no test does either.
 */
const { run } = ChoicesRestful.prototype;
ChoicesRestful.prototype.run = function runInForm(textProcessor) {
    if (this.webProvider) run.call(this, textProcessor);
};
for (const way of ["sendXmlHttpRequest", "sendFetchRequest"]) {
    ChoicesRestful.prototype[way] = function refuse() {
        this.onError("The address was not checked.", "");
    };
}
