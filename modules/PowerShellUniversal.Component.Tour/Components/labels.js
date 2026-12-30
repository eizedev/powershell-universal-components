/*
 * The texts of the components' own controls in English and German; -Labels replaces any of them. Other
 * languages show the English ones.
 */
const ENGLISH = Object.freeze({
    next: "Next",
    previous: "Back",
    done: "Done",
    close: "Close",
    progress: "{current} of {total}",
    actionNeeded: "Do this step in the page to go on.",
    waiting: "One moment...",
    checkFailed: "This could not be checked. Please try again, or reload the page.",
    gotIt: "Got it",
    openHint: "Show the hint: {title}",
    checklist: "First steps",
    checklistProgress: "{done} of {total}",
    launcherProgress: "{done}/{total}",
    markDone: "Mark as done: {title}",
    itemDone: "done"
});

const GERMAN = Object.freeze({
    next: "Weiter",
    previous: "Zurück",
    done: "Fertig",
    close: "Schließen",
    progress: "{current} von {total}",
    actionNeeded: "Bitte diesen Schritt auf der Seite ausführen, dann geht es weiter.",
    waiting: "Einen Moment ...",
    checkFailed: "Das ließ sich nicht prüfen. Bitte noch einmal versuchen oder die Seite neu laden.",
    gotIt: "Verstanden",
    openHint: "Hinweis zeigen: {title}",
    checklist: "Erste Schritte",
    checklistProgress: "{done} von {total}",
    launcherProgress: "{done}/{total}",
    markDone: "Als erledigt markieren: {title}",
    itemDone: "erledigt"
});

/** The names -Labels takes. */
export const LABEL_KEYS = Object.freeze(Object.keys(ENGLISH));

/** The texts for -Locale, or the browser's language without one, with those of -Labels. */
export function labelsOf(locale, own) {
    const language = locale || (typeof navigator !== "undefined" && navigator.language) || "en";
    const labels = { ...(/^de\b/i.test(language) ? GERMAN : ENGLISH) };
    for (const [key, value] of Object.entries(own || {})) {
        // PSU may change the case of the keys
        const name = LABEL_KEYS.find((k) => k.toLowerCase() === key.toLowerCase());
        if (name && value) labels[name] = String(value);
    }
    return labels;
}
