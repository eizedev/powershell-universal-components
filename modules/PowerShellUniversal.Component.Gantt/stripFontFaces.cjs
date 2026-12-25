/*
 * webpack loader: takes the @font-face rules out of SVAR's stylesheet. They load Roboto and Open Sans
 * from SVAR's server; the chart uses the app's font, and a page must not ask another host for anything.
 */
module.exports = (css) => css.replace(/@font-face\s*\{[^}]*\}/g, "");
