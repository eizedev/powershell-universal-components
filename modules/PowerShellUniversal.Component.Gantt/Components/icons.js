import { ICONS as SHARED } from "../../../shared/js/icons.js";

/*
 * The chart's icons: those the modules share and its own, drawn in the same style; their size is the
 * --psu-gantt-icon-size token (gantt.css); Icon.jsx draws them. SVAR's own controls name icons of a font
 * that its stylesheet loads from its server; svarIcons.css draws these from the same paths instead.
 */
export const ICONS = Object.freeze({
    ...SHARED,
    plus: "M12 5v14M5 12h14",
    edit: "M4 20h4L19 9l-4-4L4 16v4M13 7l4 4",
    zoomIn: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4M11 8v6M8 11h6",
    zoomOut: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4M8 11h6",
    table: "M4 5h16v14H4zM4 10h16M10 5v14",
    fit: "M4 5v14M20 5v14M7 12h10M10 9l-3 3 3 3M14 9l3 3-3 3",
    roadmap: "M4 6h10M8 12h12M4 18h7",
    openAll: "m7 13 5 5 5-5M7 6l5 5 5-5",
    closeAll: "m7 11 5-5 5 5M7 18l5-5 5 5",
    swapVertical: "M8 4v16M4 8l4-4 4 4M16 20V4M12 16l4 4 4-4",
    swapHorizontal: "M4 8h16M16 4l4 4-4 4M20 16H4M8 12l-4 4 4 4",
    cut: "M7 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM7 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM9 8l11 11M9 16 20 5",
    copy: "M9 9h11v11H9zM5 15H4V4h11v1",
    paste: "M8 5H5v16h14V5h-3M9 3h6v4H9z",
    indent: "M4 5h16M11 12h9M4 19h16M4 9l3 3-3 3",
    unindent: "M4 5h16M11 12h9M4 19h16M7 9l-3 3 3 3",
    calendar: "M7 3v3M17 3v3M4 8h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1",
    chevronUp: "m6 15 6-6 6 6",
    dots: "M12 5h.01M12 12h.01M12 19h.01",
    clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7v5l3 2",
    check: "m5 12 5 5L20 7",
    eye: "M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6"
});

/** SVAR's icon names (without wxi-) → the module's; those its parts used here can show. */
export const SVAR_ICONS = Object.freeze({
    plus: "plus", edit: "edit", "edit-outline": "edit", delete: "trash", "delete-outline": "trash", close: "x", check: "check",
    "swap-horizontal": "swapHorizontal", "swap-vertical": "swapVertical", "content-cut": "cut", "content-copy": "copy", "content-paste": "paste",
    indent: "indent", unindent: "unindent", calendar: "calendar", clock: "clock", eye: "eye", "dots-v": "dots",
    "menu-down": "chevronDown", "menu-right": "chevronRight", "menu-left": "chevronLeft", "menu-up": "chevronUp",
    "angle-down": "chevronDown", "angle-right": "chevronRight", "angle-left": "chevronLeft", "angle-up": "chevronUp",
    "arrow-up": "chevronUp", "arrow-down": "chevronDown"
});

/** The stylesheet svarIcons.css: `node build/gantt-icons.js` writes it, a test compares it. */
export function svarIconRules() {
    return Object.entries(SVAR_ICONS).map(([svar, own]) => {
        const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='black' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'><path d='${ICONS[own]}'/></svg>`;
        return `.udgt .wxi-${svar} { --udgt-svar-icon: url("data:image/svg+xml,${encodeURIComponent(svg).replace(/%20/g, " ").replace(/%3D/g, "=").replace(/%3A/g, ":").replace(/%2F/g, "/").replace(/%2C/g, ",")}"); }`;
    }).join("\n");
}
