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
    slideRole: "Slide",
    play: "Start automatic change",
    pause: "Stop automatic change",
    empty: "No slides.",
    blocked: "This picture could not be loaded.",
    noImages: "No pictures.",
    image: "Picture",
    open: "Enlarge: {name}",
    lightbox: "Pictures",
    position: "{number} of {count}",
    previousImage: "Previous picture",
    nextImage: "Next picture",
    close: "Close",
    zoomIn: "Zoom in",
    zoomOut: "Zoom out",
    fullScreen: "Full screen",
    exitFullScreen: "Exit full screen",
    playSlideshow: "Start slideshow",
    pauseSlideshow: "Stop slideshow",
    download: "Download",
    downloadFailed: "This picture could not be saved.",
    rotateLeft: "Rotate left",
    rotateRight: "Rotate right",
    thumbnails: "Small pictures",
    showCaptions: "Show the texts",
    hideCaptions: "Hide the texts",
    before: "Before",
    after: "After",
    divider: "Line between the pictures",
    videoFailed: "This video could not be loaded."
});

const GERMAN = Object.freeze({
    carousel: "Karussell",
    previous: "Vorherige Folie",
    next: "Nächste Folie",
    goTo: "Zu Folie {number}",
    slide: "Folie {number} von {count}",
    slideRole: "Folie",
    play: "Automatischen Wechsel starten",
    pause: "Automatischen Wechsel anhalten",
    empty: "Keine Folien.",
    blocked: "Dieses Bild konnte nicht geladen werden.",
    noImages: "Keine Bilder.",
    image: "Bild",
    open: "Vergrößern: {name}",
    lightbox: "Bilder",
    position: "{number} von {count}",
    previousImage: "Vorheriges Bild",
    nextImage: "Nächstes Bild",
    close: "Schließen",
    zoomIn: "Vergrößern",
    zoomOut: "Verkleinern",
    fullScreen: "Vollbild",
    exitFullScreen: "Vollbild beenden",
    playSlideshow: "Diashow starten",
    pauseSlideshow: "Diashow anhalten",
    download: "Herunterladen",
    downloadFailed: "Dieses Bild konnte nicht gespeichert werden.",
    rotateLeft: "Nach links drehen",
    rotateRight: "Nach rechts drehen",
    thumbnails: "Kleine Bilder",
    showCaptions: "Texte zeigen",
    hideCaptions: "Texte ausblenden",
    before: "Vorher",
    after: "Nachher",
    divider: "Linie zwischen den Bildern",
    videoFailed: "Dieses Video konnte nicht geladen werden."
});

/** The names -Labels takes. */
export const LABEL_KEYS = Object.freeze(Object.keys(ENGLISH));

function isLocale(locale) {
    try {
        return Boolean(locale) && Intl.getCanonicalLocales(locale).length === 1;
    } catch {
        return false;
    }
}

/** The locale of a component: -Locale, or the browser's when there is none or it is not one. */
export const localeOf = (locale) => (isLocale(locale) ? locale : (typeof navigator !== "undefined" && navigator.language) || "en-US");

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
