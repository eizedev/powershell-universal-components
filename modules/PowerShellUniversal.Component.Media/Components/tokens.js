import { useCallback, useState } from "react";
import { pixels } from "./pixels.js";

/**
 * Sizes of media.css a library takes as numbers of pixels.
 * @param {Object<string, number>} defaults by the token's name, such as { "--udmd-space-4": 16 }; it stays for a value that is not in px
 * @returns {[(element: Element | null) => void, Object<string, number>]} the ref of an element inside the component, and the sizes
 */
export function useTokenSizes(defaults) {
    const [sizes, setSizes] = useState(defaults);
    const ref = useCallback((element) => {
        if (!element) return;
        const style = getComputedStyle(element);
        setSizes((before) => {
            const now = Object.fromEntries(Object.entries(before).map(([name, size]) => [name, pixels(style.getPropertyValue(name)) ?? size]));
            return Object.keys(now).some((name) => now[name] !== before[name]) ? now : before;
        });
    }, []);
    return [ref, sizes];
}
