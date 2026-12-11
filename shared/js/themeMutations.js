/*
 * Which DOM changes can change the PSU theme (psuTheme.js). Free of React, so tests can import it.
 */

// elements that can change the colours: style elements and stylesheet links (MUI's menus, dialogs
// and ECharts' tooltips add and change others all the time)
const isStyle = (node) => node.nodeName === "STYLE" || (node.nodeName === "LINK" && /\bstylesheet\b/i.test(node.rel || ""));
// or an element that holds one (New-UDHtml adds its markup in a wrapper)
const holdsStyle = (node) => isStyle(node) || (node.nodeType === 1 && typeof node.querySelector === "function" && node.querySelector("style, link[rel~='stylesheet' i]") !== null);

/*
 * Whether a batch of MutationObserver records may change the theme: data-theme switched, a style
 * element or stylesheet link added or removed (also inside an added or removed element), or the
 * text of a style element changed.
 */
export function themeMayChange(records) {
    return records.some((r) => {
        if (r.type === "attributes") return true;
        if (r.type === "characterData") return Boolean(r.target.parentNode && isStyle(r.target.parentNode));
        return isStyle(r.target) || [...r.addedNodes].some(holdsStyle) || [...r.removedNodes].some(holdsStyle);
    });
}
