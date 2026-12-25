import { createLabels } from "../../../shared/js/labels.js";

// the texts of the components' own controls; -Labels replaces any of them (shared/js/labels.js)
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

export const labelsOf = createLabels(ENGLISH, GERMAN);
export { fill, localeOf } from "../../../shared/js/labels.js";
