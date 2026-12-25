/*
 * driver.js puts texts into the page as HTML. Every text of an app goes through here first, so a name from a
 * database stays a text.
 */
const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** A text as HTML that shows exactly this text; its line breaks stay. */
export const asHtml = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => ENTITIES[c]).replace(/\r?\n/g, "<br>");

/** "{current} of {total}" with the values filled in. */
export const fill = (text, values) => String(text).replace(/\{(\w+)\}/g, (all, key) => (Object.hasOwn(values, key) ? String(values[key]) : all));

/** The same with driver.js' placeholders: "{{current}} of {{total}}". */
export const asPattern = (text) => asHtml(text).replace(/\{(\w+)\}/g, "{{$1}}");
