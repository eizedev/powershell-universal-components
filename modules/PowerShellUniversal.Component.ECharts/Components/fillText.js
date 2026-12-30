/*
 * The default text colours on coloured fills, imported by contrast.js and themes.js (the tokens
 * --psu-chart-fill-text-dark and --psu-chart-fill-text-light replace them). A module of its own so
 * contrast.js, which only computes, does not depend on the theme. EXTREMES serve a fill between the two,
 * where neither is readable: no theme changes them, as one of them always reaches 4.5:1.
 */
export const FILL_TEXT = Object.freeze({ dark: "#1f2430", light: "#ffffff" });
export const EXTREMES = Object.freeze(["#000000", "#ffffff"]);
