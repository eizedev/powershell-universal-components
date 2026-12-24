// the controls and their distance to the edge, and the height of a line as Firefox draws it: a part of the video's
const CONTROLS = 64;
const LINE = 0.055;

// a letter's width, as a part of a line's height
const LETTER = 0.5;
// the subtitles without a place of their own, whose line this file sets
const lifted = new WeakSet();

/** The line a subtitle begins on, counted from the bottom, so that all of it stands above the controls, also when it wraps. */
export function lineAbove(height, width, text) {
    const letters = Math.max(1, Math.floor(width / (LINE * LETTER * height)));
    const lines = String(text).split("\n").reduce((sum, line) => sum + Math.max(1, Math.ceil(line.length / letters)), 0);
    return -(Math.ceil(CONTROLS / (LINE * height)) + lines);
}

/**
 * Lifts the loaded subtitles of a video above the player's controls in Firefox, which has no CSS for the
 * place of subtitles; media.css does it for the other browsers. A subtitle with a place of its own keeps it.
 */
function liftSubtitles(video) {
    if (!video.clientHeight) return;
    for (const cue of [...video.textTracks].flatMap((track) => [...(track.cues || [])])) {
        if (cue.line === "auto") lifted.add(cue);
        if (lifted.has(cue)) cue.line = lineAbove(video.clientHeight, video.clientWidth, cue.text);
    }
}

/** Lifts the subtitles while they load and the video changes its size. Returns what ends it. */
function keepLifted(video) {
    const lift = () => liftSubtitles(video);
    // the load event of a track, which React does not hand on and which does not bubble
    video.addEventListener("load", lift, true);
    const observer = new ResizeObserver(lift);
    observer.observe(video);
    return () => {
        video.removeEventListener("load", lift, true);
        observer.disconnect();
    };
}

/**
 * Keeps the subtitles of a video above its controls, also in full screen, and switches the first one on when
 * the latest props have `showCaptions`. Returns what ends it.
 */
export function watchSubtitles(video, latest) {
    // each browser picks subtitles in its own way as they are added, Safari none: this comes after its choice and
    // before the reader's
    const pick = () => { if (latest.current.showCaptions) [...video.textTracks].forEach((track, i) => { track.mode = i ? "disabled" : "showing"; }); };
    video.textTracks.addEventListener("addtrack", pick);
    const drop = CSS.supports("-moz-appearance", "none") ? keepLifted(video) : undefined;
    return () => {
        video.textTracks.removeEventListener("addtrack", pick);
        drop?.();
    };
}
