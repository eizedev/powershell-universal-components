/*
 * The texts of the form's own controls in English and German. -Labels replaces any of them. Other
 * languages show the English ones; SurveyJS's own texts (its built-in checks) follow the same choice.
 */
const ENGLISH = Object.freeze({
    back: "Back",
    next: "Next",
    review: "Review",
    edit: "Edit",
    required: "Please fill in this field.",
    loading: "Loading ...",
    waiting: "Answer the question this list depends on first.",
    listFailed: "The list could not be loaded.",
    retry: "Try again",
    checkFailed: "Your answers could not be checked. Please try again.",
    finishFailed: "Sending failed. Your answers are still here.",
    pageGone: "Nothing was sent. The server no longer knows this page. Note down your answers, then reload the page.",
    finished: "Thank you. Your answers have been sent.",
    done: "Thank you. You have reached the end of this form.",
    notAllowed: "This form may not load anything from {address}.",
    step: "Step {number} of {count}: {name}",
    select: "Select ...",
    add: "Add",
    remove: "Remove",
    finish: "Finish"
});

const GERMAN = Object.freeze({
    back: "Zurück",
    next: "Weiter",
    review: "Prüfen",
    edit: "Bearbeiten",
    required: "Bitte füllen Sie dieses Feld aus.",
    loading: "Wird geladen ...",
    waiting: "Beantworten Sie zuerst die Frage, von der diese Liste abhängt.",
    listFailed: "Die Liste konnte nicht geladen werden.",
    retry: "Erneut versuchen",
    checkFailed: "Ihre Angaben konnten nicht geprüft werden. Bitte versuchen Sie es erneut.",
    finishFailed: "Das Absenden ist fehlgeschlagen. Ihre Angaben sind noch da.",
    pageGone: "Es wurde nichts gesendet. Der Server kennt diese Seite nicht mehr. Notieren Sie Ihre Angaben und laden Sie die Seite dann neu.",
    finished: "Vielen Dank. Ihre Angaben wurden gesendet.",
    done: "Vielen Dank. Sie sind am Ende dieses Formulars.",
    notAllowed: "Dieses Formular darf nichts von {address} laden.",
    step: "Schritt {number} von {count}: {name}",
    select: "Auswählen ...",
    add: "Hinzufügen",
    remove: "Entfernen",
    finish: "Abschließen"
});

/** The names -Labels takes. The text of Finish is -FinishText; `done` is `finished` without -OnFinish. */
export const LABEL_KEYS = Object.freeze(Object.keys(ENGLISH).filter((key) => key !== "finish" && key !== "done"));

/** The language as SurveyJS names it: "de" for de-DE; a definition's own texts may be in any language. */
export const languageOf = (locale) => String(locale || "en").split("-")[0].toLowerCase();

/**
 * The labels of a language with the given ones over them; values that are not text are ignored.
 * @param {boolean} isSent whether there is an -OnFinish: only then may the end say that something was sent
 */
export function labelsOf(language, given, isSent = true) {
    const labels = { ...(language === "de" ? GERMAN : ENGLISH) };
    if (!isSent) labels.finished = labels.done;
    for (const [key, value] of Object.entries(given && typeof given === "object" ? given : {})) {
        const name = LABEL_KEYS.find((k) => k.toLowerCase() === key.toLowerCase());
        if (name && typeof value === "string") labels[name] = value;
    }
    return labels;
}

/** A label with its {placeholders} filled in. */
export const fill = (label, values) => label.replace(/\{(\w+)\}/g, (all, name) => (Object.hasOwn(values, name) ? String(values[name]) : all));
