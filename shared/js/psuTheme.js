import { useEffect, useState } from "react";
import { chartTokenValues } from "./chartTokens.js";
import { themeMayChange } from "./themeMutations.js";

/*
 * PowerShell Universal gives custom components no theme object (UniversalDashboard.design is false,
 * measured on 2026.3.4). Light or dark is the attribute data-theme on <html>, switched live by the
 * app's toggle; the colours are whatever PSU's MUI styles computed on the page.
 */

function cssColor(element, property) {
    if (!element) {
        return undefined;
    }
    const value = getComputedStyle(element)[property];
    // transparent backgrounds say nothing about the theme
    return value && value !== "rgba(0, 0, 0, 0)" && value !== "transparent" ? value : undefined;
}

export function readPsuTheme() {
    const root = document.documentElement;
    const mode = root.getAttribute("data-theme") === "dark" ? "dark" : "light";
    const body = document.body;
    const paper = document.querySelector(".MuiCard-root, .MuiPaper-root:not(.MuiAppBar-root)");
    const bar = document.querySelector(".MuiAppBar-root");
    return {
        mode,
        background: cssColor(body, "backgroundColor"),
        surface: cssColor(paper, "backgroundColor"),
        text: cssColor(body, "color"),
        primary: cssColor(bar, "backgroundColor"),
        fontFamily: getComputedStyle(body).fontFamily,
        // the --psu-chart-* values: a stylesheet that sets them after the first render shows up here
        chartTokens: chartTokenValues((name) => getComputedStyle(root).getPropertyValue(name).trim())
    };
}

/*
 * One watch for the whole page, shared by every component that uses the theme: one observer and one
 * read of the theme per frame, however many charts a page has. Started by the first subscriber and
 * stopped by the last.
 */
const watch = { theme: null, listeners: new Set(), stop: null };

function startWatch() {
    let frame = 0;
    const update = () => {
        if (frame) return;
        // once per frame, after the browser applied the new styles
        frame = requestAnimationFrame(() => {
            frame = 0;
            const next = readPsuTheme();
            // the same values again keep the object: no new render, no effect runs again
            if (JSON.stringify(watch.theme) === JSON.stringify(next)) return;
            watch.theme = next;
            watch.listeners.forEach((listener) => listener(next));
        });
    };
    const observer = new MutationObserver((records) => {
        if (themeMayChange(records)) update();
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    // a <style> or <link> anywhere in head or body: New-UDHtml puts one deep into the page
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    // a <link rel="stylesheet"> applies only once loaded; load does not bubble, so listen on capture
    const onLoad = (e) => {
        if (e.target && e.target.tagName === "LINK") update();
    };
    document.addEventListener("load", onLoad, true);
    watch.stop = () => {
        observer.disconnect();
        document.removeEventListener("load", onLoad, true);
        if (frame) cancelAnimationFrame(frame);
    };
}

/*
 * Re-renders the caller whenever PSU switches between light and dark, and when a stylesheet that
 * loads, is removed or is rewritten after the first render changes the theme's colours or the
 * --psu-chart-* tokens.
 */
export function usePsuTheme() {
    const [theme, setTheme] = useState(() => watch.theme || (watch.theme = readPsuTheme()));
    useEffect(() => {
        watch.listeners.add(setTheme);
        if (watch.listeners.size === 1) startWatch();
        // a change between the first render and this effect
        const now = readPsuTheme();
        if (JSON.stringify(watch.theme) !== JSON.stringify(now)) {
            watch.theme = now;
            watch.listeners.forEach((listener) => listener(now));
        }
        return () => {
            watch.listeners.delete(setTheme);
            if (watch.listeners.size === 0 && watch.stop) {
                watch.stop();
                watch.stop = null;
            }
        };
    }, []);
    return theme;
}

/*
 * The effective mode of a component: "auto" follows PSU, "light"/"dark" pin it.
 */
export function effectiveMode(requested, psuTheme) {
    if (requested === "light" || requested === "dark") {
        return requested;
    }
    return psuTheme.mode;
}
