// the controls and their distance to the edge, and the height of a line as Firefox draws it: a part of the video's
const CONTROLS = 64;
const LINE = 0.055;

/** The line a subtitle begins on, counted from the bottom, so that all of it stands above the controls. */
export const lineAbove = (height, text) => -(Math.ceil(CONTROLS / (LINE * height)) + String(text).split("\n").length);

/**
 * Lifts the subtitles of a loaded track above the player's controls in Firefox, which has no CSS for the
 * place of subtitles; media.css does it for the other browsers. A subtitle with a place of its own keeps it.
 */
export function liftSubtitles(event) {
    const { track, parentElement: video } = event.target;
    if (!CSS.supports("-moz-appearance", "none") || !track || !video?.clientHeight) return;
    for (const cue of track.cues || []) if (cue.line === "auto") cue.line = lineAbove(video.clientHeight, cue.text);
}
