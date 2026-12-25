import { useEffect, useState } from "react";

/**
 * Turns the slides after a while, and waits while the reader is busy with the carousel: with the mouse or
 * the keyboard focus anywhere in it, with a finger on it, or in another tab. Swiper's own autoplay knows only
 * the mouse on its slides, and goes on after an arrow was clicked.
 * @param {number} delay milliseconds, 0 for never
 * @param {unknown} at changes with each slide, and begins the wait anew
 * @param {() => void} next
 */
export function useAutoPlay(delay, at, next) {
    const [playing, setPlaying] = useState(delay > 0);
    const [busy, setBusy] = useState({});
    const set = (name, value) => setBusy((before) => (Boolean(before[name]) === value ? before : { ...before, [name]: value }));
    const waits = Object.values(busy).some(Boolean);
    useEffect(() => {
        const look = () => set("hidden", document.hidden);
        document.addEventListener("visibilitychange", look);
        return () => document.removeEventListener("visibilitychange", look);
    }, []);
    useEffect(() => {
        if (!delay || !playing || waits) return undefined;
        const timer = setTimeout(next, delay);
        return () => clearTimeout(timer);
    }, [delay, playing, waits, at, next]);
    return {
        playing, setPlaying, moving: playing && !waits,
        // a click moves the focus too, but only the keyboard's counts
        watch: {
            onPointerEnter: (e) => { if (e.pointerType === "mouse") set("mouse", true); },
            onPointerLeave: () => set("mouse", false),
            // not Swiper's touch events: it sends none for a part that does not page
            onPointerDown: (e) => { if (e.pointerType !== "mouse") set("touch", true); },
            onPointerUp: () => set("touch", false),
            onPointerCancel: () => set("touch", false),
            onFocus: (e) => { if (e.target.matches(":focus-visible")) set("focus", true); },
            onBlur: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) set("focus", false); }
        }
    };
}
