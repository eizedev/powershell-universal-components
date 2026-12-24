/*
 * The texts of the components' own controls in English and German; -Labels replaces any of them. Other
 * languages show the English ones.
 */
const ENGLISH = Object.freeze({
    carousel: "Carousel",
    previous: "Previous slide",
    next: "Next slide",
    goTo: "Go to slide {number}",
    slide: "Slide {number} of {count}",
    play: "Start automatic change",
    pause: "Stop automatic change",
    empty: "No slides.",
    blocked: "This picture could not be loaded."
});

const GERMAN = Object.freeze({
    carousel: "Karussell",
    previous: "Vorherige Folie",
    next: "Nächste Folie",
    goTo: "Zu Folie {number}",
    slide: "Folie {number} von {count}",
    play: "Automatischen Wechsel starten",
    pause: "Automatischen Wechsel anhalten",
    empty: "Keine Folien.",
    blocked: "Dieses Bild konnte nicht geladen werden."
});

/** The names -Labels takes. */
export const LABEL_KEYS = Object.freeze(Object.keys(ENGLISH));

/** The locale of a component: -Locale, or the browser's. */
export const localeOf = (locale) => locale || (typeof navigator !== "undefined" && navigator.language) || "en-US";

/** The texts for a locale, with those of -Labels, whose keys PSU may send in any case. */
export function labelsOf(locale, own) {
    const labels = { ...(/^de\b/i.test(localeOf(locale)) ? GERMAN : ENGLISH) };
    for (const [key, value] of Object.entries(own || {})) {
        const name = LABEL_KEYS.find((k) => k.toLowerCase() === key.toLowerCase());
        if (name && value) labels[name] = String(value);
    }
    return labels;
}

/** "Slide {number} of {count}" with the values filled in. */
export const fill = (text, values) => text.replace(/\{(\w+)\}/g, (all, key) => (key in values ? String(values[key]) : all));
