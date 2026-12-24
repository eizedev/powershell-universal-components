import { fill } from "./labels.js";

/** The lightbox's own names for its texts, filled from -Labels and the language. */
export const lightboxLabels = (labels) => ({
    Previous: labels.previousImage, Next: labels.nextImage, Close: labels.close, Lightbox: labels.lightbox, "Photo gallery": labels.lightbox,
    Slide: labels.image, Carousel: labels.lightbox, "{index} of {total}": fill(labels.position, { number: "{index}", count: "{total}" }),
    "Zoom in": labels.zoomIn, "Zoom out": labels.zoomOut, Thumbnails: labels.thumbnails, "Show captions": labels.showCaptions, "Hide captions": labels.hideCaptions
});
