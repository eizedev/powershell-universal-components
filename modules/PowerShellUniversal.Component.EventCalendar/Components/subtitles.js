/*
 * The subtitle of a timeline event stays beside the title and the time while the event scrolls
 * sideways (eventcalendar.css). It is shown whole or not at all: it goes where the event's end pushes
 * it under the title and the time, and where the timeline is too narrow to show all three.
 */

/**
 * Whether a subtitle has room, from boxes as drawn. Works in both writing directions.
 * @param {{ left: number, right: number }} subtitle
 * @param {{ left: number, right: number }} line the title and the time
 * @param {number} room the width of the timeline beside the row names
 */
export function hasRoom(subtitle, line, room) {
    const texts = Math.max(subtitle.right, line.right) - Math.min(subtitle.left, line.left);
    // a pixel of rounding: with room they stand edge to edge
    const covered = subtitle.left < line.right - 1 && subtitle.right > line.left + 1;
    return !covered && texts <= room;
}

/** Shows or hides the subtitles of the timeline in `host` for where it is scrolled now. */
export function fitSubtitles(host) {
    const scroller = host.querySelector(".udec-view-timeline .udec-ec-main");
    if (!scroller) return;
    const names = scroller.querySelector(".udec-ec-sidebar");
    const room = scroller.clientWidth - (names ? names.getBoundingClientRect().width : 0);
    // all are measured before the first one changes, so the browser lays out once
    const fits = [...scroller.querySelectorAll(".udec-event-texts > .udec-subtitle")]
        .map((el) => [el, hasRoom(el.getBoundingClientRect(), el.previousElementSibling.getBoundingClientRect(), room)]);
    for (const [el, shown] of fits) el.classList.toggle("udec-no-room", !shown);
}

/** Keeps the subtitles fitted while `host` scrolls or changes its size. Returns the clean-up. */
export function watchSubtitles(host) {
    const fit = () => fitSubtitles(host);
    let left = null;
    // up and down nothing changes sides
    const scrolled = ({ target }) => {
        if (target.scrollLeft === left) return;
        left = target.scrollLeft;
        fit();
    };
    // the scroll box comes and goes with the view, and its scroll event does not bubble
    host.addEventListener("scroll", scrolled, { capture: true, passive: true });
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(fit) : null;
    observer?.observe(host);
    return () => {
        host.removeEventListener("scroll", scrolled, { capture: true });
        observer?.disconnect();
    };
}
