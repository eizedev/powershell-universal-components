import { fill } from "./labels.js";

/** The lightbox's own names for its texts, filled from -Labels and the language. */
export const lightboxLabels = (labels) => ({
    Previous: labels.previousImage, Next: labels.nextImage, Close: labels.close, Lightbox: labels.lightbox, "Photo gallery": labels.lightbox,
    Slide: labels.image, Carousel: labels.lightbox, "{index} of {total}": fill(labels.position, { number: "{index}", count: "{total}" }),
    "Enter Fullscreen": labels.fullScreen, "Exit Fullscreen": labels.exitFullScreen, "Zoom in": labels.zoomIn, "Zoom out": labels.zoomOut, Play: labels.playSlideshow, Pause: labels.pauseSlideshow, Download: labels.download, "Rotate clockwise": labels.rotateRight, "Rotate counterclockwise": labels.rotateLeft,
    Thumbnails: labels.thumbnails, "Show captions": labels.showCaptions, "Hide captions": labels.hideCaptions
});

const PICTURE_FILE = /\.(?:avif|bmp|gif|jpe?g|png|svg|webp)$/i;

function nameInAddress(source) {
    const last = new URL(source, "http://localhost/").pathname.split("/").pop();
    try {
        return decodeURIComponent(last);
    } catch {
        return last;
    }
}

/**
 * The name a downloaded picture gets: that of its file, or the title of one that stands in the page itself.
 * It always ends like a picture, whatever the data says.
 */
export function fileName({ source, title }) {
    const type = /^data:image\/([a-z0-9]+)/i.exec(source)?.[1];
    const name = (/^data:/i.test(source) ? "" : nameInAddress(source)) || `${title || "image"}${type ? `.${type}` : ""}`;
    return PICTURE_FILE.test(name) ? name : `${name}.png`;
}
