/*
 * -ColorMap as PowerShell sends it: a list of { name, light, dark }, a fixed colour per name (Failed red,
 * Success green). Names match without regard to case. ConvertTo-PSUComponentColorMap writes the list.
 */

// colour strings only: hex, rgb()/rgba()/hsl()/hsla() and CSS colour names - never anything else
const COLOR = /^(#[0-9a-f]{3,8}|(rgb|rgba|hsl|hsla)\([0-9.,%\s/]+\)|[a-z]+)$/i;

export function isColor(value) {
    return typeof value === "string" && COLOR.test(value.trim());
}

// name (lower case) -> colour of the given mode; invalid entries are left out
export function colorMapOf(list, mode) {
    const out = new Map();
    if (!Array.isArray(list)) return out;
    for (const entry of list) {
        if (!entry || typeof entry !== "object" || entry.name === undefined || entry.name === null) continue;
        const color = mode === "dark" ? entry.dark ?? entry.light : entry.light ?? entry.dark;
        if (isColor(color)) out.set(String(entry.name).toLowerCase(), color.trim());
    }
    return out;
}
