/*
 * The list of all events of a day, behind the month's "+n more". EventCalendar places it inside the
 * month's grid, which a low calendar scrolls: the list can open above or below what the reader sees.
 * Opening it moves the focus to its close button. From there it gets the height in sight as its limit
 * (eventcalendar.css), before EventCalendar measures and places it, and is scrolled into view, whole.
 */
import { THEME_HOOKS } from "./theme.js";

/**
 * @param {HTMLElement} host the element EventCalendar draws into
 * @returns {() => void} stops watching
 */
export function watchDayPopup(host) {
    const show = ({ target, relatedTarget }) => {
        const popup = target.closest(`.${THEME_HOOKS.popup}`);
        if (!popup || popup.contains(relatedTarget)) return;
        host.style.setProperty("--udec-month-in-sight", `${popup.closest(`.${THEME_HOOKS.main}`).clientHeight}px`);
        requestAnimationFrame(() => popup.isConnected && popup.scrollIntoView({ block: "nearest", inline: "nearest" }));
    };
    host.addEventListener("focusin", show);
    return () => host.removeEventListener("focusin", show);
}
