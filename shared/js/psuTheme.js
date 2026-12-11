import { useEffect, useState } from "react";
import { chartTokenValues } from "./chartTokens.js";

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
 * Re-renders the caller whenever PSU switches between light and dark, and when a stylesheet that
 * loads, or is removed, after the first render changes the theme's colours or the --psu-chart-*
 * tokens. The same values again keep the object: no new render, and effects that depend on the
 * theme do not run again (MUI adds style elements all the time; most change nothing read here).
 */
export function usePsuTheme() {
    const [theme, setTheme] = useState(readPsuTheme);
    useEffect(() => {
        let frame = 0;
        const update = () => {
            if (frame) return;
            // once per frame, after the browser applied the new styles
            frame = requestAnimationFrame(() => {
                frame = 0;
                const next = readPsuTheme();
                setTheme((previous) => (JSON.stringify(previous) === JSON.stringify(next) ? previous : next));
            });
        };
        // only style and link elements can change the colours: MUI's menus and dialogs add others
        const isStyle = (node) => node.nodeName === "STYLE" || node.nodeName === "LINK";
        // or an element that holds one (New-UDHtml adds its markup in a wrapper)
        const holdsStyle = (node) => isStyle(node) || (node.nodeType === 1 && node.querySelector("style, link") !== null);
        const observer = new MutationObserver((records) => {
            // a style element added or removed, or the text of one changed
            if (records.some((r) => r.type === "attributes" || isStyle(r.target) || [...r.addedNodes, ...r.removedNodes].some(holdsStyle))) update();
        });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
        // a <style> or <link> anywhere in head or body: New-UDHtml puts one deep into the page
        observer.observe(document.head, { childList: true, subtree: true });
        observer.observe(document.body, { childList: true, subtree: true });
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
