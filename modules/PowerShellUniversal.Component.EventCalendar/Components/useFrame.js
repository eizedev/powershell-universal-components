import { useEffect, useLayoutEffect, useState } from "react";

/*
 * The frame's states, as pivotkit's report has them (use-big-result.js there): "Enlarge" lets the
 * frame take the window above the page, the type filter and export step aside (Escape or the same
 * button brings it back); "Full screen" puts the frame on the screen with the Fullscreen API (Escape is
 * the browser's own key; not offered where the browser has no such API). The detail panel can be
 * collapsed to a narrow strip. Enlarged and collapsed survive PSU's remount (EventCalendar.jsx).
 */

/** Whether the browser can put an element of the page on the full screen. */
export function fullScreenSupported(doc = globalThis.document) {
    return Boolean(doc?.fullscreenEnabled) && typeof globalThis.HTMLElement?.prototype.requestFullscreen === "function";
}

/** @param {React.RefObject<HTMLElement | null>} root the frame */
export function useFrame(root) {
    const [enlarged, setEnlarged] = useState(false);
    const [collapsed, setCollapsed] = useState(false);
    const [full, setFull] = useState(false);
    useEffect(() => {
        const doc = root.current?.ownerDocument;
        if (!doc) return undefined;
        const sync = () => setFull(doc.fullscreenElement === root.current);
        doc.addEventListener("fullscreenchange", sync);
        return () => doc.removeEventListener("fullscreenchange", sync);
    }, [root]);
    // in the commit, not after the paint: an Escape right after Enlarge must find the listener
    useLayoutEffect(() => {
        if (!enlarged) return undefined;
        // a PSU modal over the enlarged calendar takes its Escape first
        const onKey = (e) => {
            if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector(".MuiDialog-root")) setEnlarged(false);
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [enlarged]);
    const toggleFull = () => {
        const el = root.current;
        if (!el) return;
        if (el.ownerDocument.fullscreenElement === el) el.ownerDocument.exitFullscreen?.().catch(() => undefined);
        else el.requestFullscreen?.().catch(() => undefined);
    };
    return { enlarged, setEnlarged, collapsed, setCollapsed, full, fullOk: fullScreenSupported(), toggleFull };
}
