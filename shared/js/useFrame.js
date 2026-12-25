import { useEffect, useLayoutEffect, useState } from "react";
import { fullScreenSupported } from "./fullScreen.js";

/*
 * The frame's states, as pivotkit's report has them (use-big-result.js there): "Enlarge" lets the
 * frame take the window above the page, the type filter and export step aside (Escape or the same
 * button brings it back); "Full screen" puts the frame on the screen with the Fullscreen API (Escape is
 * the browser's own key; not offered where the browser has no such API). The detail panel can be
 * collapsed to a narrow strip. Enlarged and collapsed survive PSU's remount where the component hands them over (handOver.js).
 */

/**
 * @param {React.RefObject<HTMLElement | null>} root the frame
 * @param {boolean} [startCollapsed] whether the panel starts collapsed
 */
export function useFrame(root, startCollapsed = false) {
    const [enlarged, setEnlarged] = useState(false);
    const [collapsed, setCollapsed] = useState(startCollapsed);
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
        // a modal over the enlarged component (Show-UDModal, any open aria-modal dialog) takes its Escape first
        const onKey = (e) => {
            if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector('[aria-modal="true"]')) setEnlarged(false);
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
