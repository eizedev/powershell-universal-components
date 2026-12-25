import { useEffect, useState } from "react";

const query = () => window.matchMedia("(prefers-reduced-motion: reduce)");

/** Whether the reader asked the system for less motion. */
export function useReducedMotion() {
    const [reduced, setReduced] = useState(() => query().matches);
    useEffect(() => {
        const media = query();
        const changed = () => setReduced(media.matches);
        media.addEventListener("change", changed);
        return () => media.removeEventListener("change", changed);
    }, []);
    return reduced;
}
