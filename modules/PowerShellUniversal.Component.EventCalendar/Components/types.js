/*
 * Event types: the -Types of New-UDEventCalendar in their order, or the types of the events in the
 * order they first appear. Each type gets the colour slot of its position (1-12, then again from 1);
 * the slot's colour is a theme token (eventcalendar.css), never set here.
 */
export const TYPE_SLOTS = 12;

/**
 * @param {Array<{name: string, label?: string}> | null | undefined} declared
 * @param {Array<{type?: string}>} events
 * @returns {Array<{name: string, label: string, slot: number}>}
 */
export function typeList(declared, events) {
    const list = [];
    const seen = new Set();
    const add = (name, label) => {
        if (name === undefined || name === null || name === "") return;
        const key = String(name);
        if (seen.has(key.toLowerCase())) return;
        seen.add(key.toLowerCase());
        list.push({ name: key, label: label ? String(label) : key, slot: (list.length % TYPE_SLOTS) + 1 });
    };
    for (const t of Array.isArray(declared) ? declared : []) add(t && t.name, t && t.label);
    for (const e of Array.isArray(events) ? events : []) add(e && e.type);
    return list;
}

/** The type entry of a type name, matched without regard to case. */
export function typeOf(types, name) {
    if (name === undefined || name === null) return undefined;
    const key = String(name).toLowerCase();
    return types.find((t) => t.name.toLowerCase() === key);
}
