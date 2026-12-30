import { useLayoutEffect, useState } from "react";

/*
 * Whether the frame is as narrow as on a phone. There the search, the filter and the rarer tools stand
 * behind one button, so the chart is on the first screen (PlanBar.jsx).
 */

// a layout step in em of the frame's font size
const NARROW = 30;

export function useNarrow(root) {
    const [narrow, setNarrow] = useState(false);
    useLayoutEffect(() => {
        const el = root.current;
        // without a width, as in a closed tab, nothing is known yet
        const measure = () => el.clientWidth && setNarrow(el.clientWidth <= NARROW * parseFloat(getComputedStyle(el).fontSize));
        measure();
        if (typeof ResizeObserver === "undefined") return undefined;
        const observer = new ResizeObserver(measure);
        observer.observe(el);
        return () => observer.disconnect();
    }, [root]);
    return narrow;
}
