/** 12 for "12px", undefined for anything else. */
export function pixels(value) {
    const found = /^\s*(\d*\.?\d+)px\s*$/.exec(value);
    return found ? Number(found[1]) : undefined;
}
