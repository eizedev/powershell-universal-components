import { colorMapOf } from "./colorMap.js";

/*
 * The types of a component's items: -Types in their order, then the types of the items in the order they
 * first appear. Each type gets the colour slot of its position (1-12, then again from 1); the slot's
 * colour is a theme token in the module's stylesheet. A type that -ColorMap names keeps its slot and gets
 * `color` on top, one CSS value for both modes: it wins over the slot's token (typeStyle).
 */
export const TYPE_SLOTS = 12;

// a misspelt colour name (or a browser without light-dark()) leaves the type its slot's colour, not none
const isCssColor = (color) => globalThis.CSS?.supports?.("color", color) ?? true;

/**
 * @param {Array<{name: string, label?: string}> | null | undefined} declared
 * @param {Array<{type?: string}>} items
 * @param {Array<{name: string, light: string, dark: string}>} [colorMap]
 * @returns {Array<{name: string, label: string, slot: number, color?: string}>}
 */
export function typeList(declared, items, colorMap) {
    const light = colorMapOf(colorMap, "light");
    const dark = colorMapOf(colorMap, "dark");
    const list = [];
    const seen = new Set();
    const add = (name, label) => {
        if (name === undefined || name === null || name === "") return;
        const key = String(name);
        if (seen.has(key.toLowerCase())) return;
        seen.add(key.toLowerCase());
        const type = { name: key, label: label ? String(label) : key, slot: (list.length % TYPE_SLOTS) + 1 };
        const own = key.toLowerCase();
        const color = `light-dark(${light.get(own)}, ${dark.get(own)})`;
        if (light.has(own) && dark.has(own) && isCssColor(color)) type.color = color;
        list.push(type);
    };
    for (const t of Array.isArray(declared) ? declared : []) add(t && t.name, t && t.label);
    for (const e of Array.isArray(items) ? items : []) add(e && e.type);
    return list;
}

/** The inline style of a type's own colour, under the module's class prefix; undefined when its slot's token applies. */
export const typeStyle = (prefix, type) => (type?.color ? { [`--${prefix}-type`]: type.color } : undefined);

/** The type entry of a type name, matched without regard to case. */
export function typeOf(types, name) {
    if (name === undefined || name === null) return undefined;
    const key = String(name).toLowerCase();
    return types.find((t) => t.name.toLowerCase() === key);
}
