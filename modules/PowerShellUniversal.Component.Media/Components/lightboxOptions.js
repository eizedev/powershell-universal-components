import { fill } from "./labels.js";

/** The lightbox's own names for its texts, filled from -Labels and the language. */
export const lightboxLabels = (labels) => ({
    Previous: labels.previousImage, Next: labels.nextImage, Close: labels.close, Lightbox: labels.lightbox, "Photo gallery": labels.lightbox,
    Slide: labels.image, Carousel: labels.lightbox, "{index} of {total}": fill(labels.position, { number: "{index}", count: "{total}" }),
    "Enter Fullscreen": labels.fullScreen, "Exit Fullscreen": labels.exitFullScreen, "Zoom in": labels.zoomIn, "Zoom out": labels.zoomOut, Play: labels.playSlideshow, Pause: labels.pauseSlideshow, Download: labels.download, "Rotate clockwise": labels.rotateRight, "Rotate counterclockwise": labels.rotateLeft,
    Thumbnails: labels.thumbnails, "Show captions": labels.showCaptions, "Hide captions": labels.hideCaptions
});

const PICTURE_FILE = /\.(?:avif|bmp|gif|jpe?g|png|svg|webp)$/i;

function nameInAddress(source, base) {
    const path = URL.canParse(source, base) ? new URL(source, base).pathname : "";
    const last = path.split("/").pop();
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
export function fileName({ source, title }, base) {
    const type = /^data:image\/([a-z0-9]+)/i.exec(source)?.[1];
    const name = (/^data:/i.test(source) ? "" : nameInAddress(source, base)) || `${title || "image"}${type ? `.${type}` : ""}`;
    return PICTURE_FILE.test(name) ? name : `${name}.png`;
}

// a server that does not answer must not leave the reader without a word
const PATIENCE = 60000;

/**
 * The lightbox's download. Its own one opens a picture of another server that does not permit reading, and that server
 * then chooses what is saved. This one reads the picture and saves it under its name, or calls `failed`.
 * @param {(slide: object) => void} failed
 */
export const downloadWith = (failed) => async ({ slide, saveAs }) => {
    try {
        // reload: the copy the page shows may lack the server's permission to read it
        const answer = await fetch(slide.src, { cache: "reload", signal: AbortSignal.timeout(PATIENCE) });
        if (!answer.ok) throw new Error(String(answer.status));
        // without its type, by which a browser could change the name's ending
        saveAs(new Blob([await answer.blob()], { type: "application/octet-stream" }), slide.fileName);
    } catch {
        failed(slide);
    }
};
