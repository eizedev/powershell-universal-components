import { useEffect, useState } from "react";
import { chartTokenValues } from "./chartTokens.js";
import { themeMayChange } from "./themeMutations.js";
import { createThemeWatch } from "./themeWatch.js";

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
 * Starts watching the page for theme changes and calls onChange at most once per frame, after the
 * browser applied the new styles. Returns the function that stops it.
 */
function watchPage(onChange) {
    let frame = 0;
    const update = () => {
        if (frame) return;
        frame = requestAnimationFrame(() => {
            frame = 0;
            onChange();
        });
    };
    const observer = new MutationObserver((records) => {
        if (themeMayChange(records)) update();
    });
    // light or dark, and themes that set the tokens for a class on <html>
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class"] });
    // a <style> or <link> anywhere in head or body: New-UDHtml puts one deep into the page
    observer.observe(document.head, { childList: true, subtree: true, characterData: true });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    // a <link rel="stylesheet"> applies only once loaded; load does not bubble, so listen on capture
    const onLoad = (e) => {
        if (e.target && e.target.tagName === "LINK") update();
    };
    document.addEventListener("load", onLoad, true);
    return () => {
        observer.disconnect();
        document.removeEventListener("load", onLoad, true);
        if (frame) cancelAnimationFrame(frame);
    };
}

// one watch per module bundle, shared by all its components (themeWatch.js)
const watch = createThemeWatch({ read: readPsuTheme, start: watchPage });

/**
 * Calls the listener after every change of the page's stylesheets or mode, also one that sets a class of one
 * component only. It hears them while a component of the bundle uses usePsuTheme.
 * @returns {() => void} stops it
 */
export const onPageStyles = watch.onCheck;

/*
 * Re-renders the caller whenever PSU switches between light and dark, and when a stylesheet that
 * loads, is removed or is rewritten after the first render changes the theme's colours or the
 * --psu-chart-* tokens.
 */
export function usePsuTheme() {
    const [theme, setTheme] = useState(watch.current);
    useEffect(() => watch.subscribe(setTheme, theme), []); // eslint-disable-line react-hooks/exhaustive-deps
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
