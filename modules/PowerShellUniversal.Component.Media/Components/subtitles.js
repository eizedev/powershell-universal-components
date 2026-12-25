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
 * Shows the subtitles the reader chose before (`subtitles` in `at`: a language, or null for none), else the first
 * one with `showCaptions`, and notes what the reader chooses. Returns what ends it.
 */
function keepChoice(video, latest, at) {
    // a film can bring chapters as a track of its own, which stay as they are
    const subtitlesOf = () => [...video.textTracks].filter((track) => track.kind === "captions" || track.kind === "subtitles");
    // the language shown last, by this function or the reader: only what differs from it is a choice of the reader
    let last = null;
    const wanted = (tracks) => {
        const { subtitles } = at.current;
        return tracks.find((track) => track.language === subtitles) || (subtitles !== null && latest.current.showCaptions ? tracks[0] : undefined);
    };
    // each browser picks subtitles in its own way as they are added, Safari none: this comes after its choice
    const pick = () => {
        if (at.current.subtitles === undefined && !latest.current.showCaptions) return;
        const tracks = subtitlesOf();
        const shown = wanted(tracks);
        last = shown?.language ?? null;
        for (const track of tracks) track.mode = track === shown ? "showing" : "disabled";
    };
    const note = () => {
        const tracks = subtitlesOf();
        const shown = tracks.find((track) => track.mode === "showing")?.language ?? null;
        if (tracks.length && shown !== last) at.current.subtitles = last = shown;
    };
    video.textTracks.addEventListener("addtrack", pick);
    video.textTracks.addEventListener("change", note);
    return () => {
        video.textTracks.removeEventListener("addtrack", pick);
        video.textTracks.removeEventListener("change", note);
    };
}

/** Keeps the subtitles of a video above its controls, also in full screen, and the reader's choice of them. Returns what ends it. */
export function watchSubtitles(video, latest, at) {
    const ends = [keepChoice(video, latest, at)];
    if (CSS.supports("-moz-appearance", "none")) ends.push(keepLifted(video));
    return () => ends.forEach((end) => end());
}
