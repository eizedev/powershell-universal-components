import { useCallback, useEffect, useRef } from "react";
import { answerFor } from "./elementAnswer.js";

/*
 * Get-UDElement: the last click, range and zoom of a chart. Returns the function that remembers one of them.
 * Kept only here: PSU 2026.2 and 2026.3 ask for them synchronously and answer from this copy
 * (shared/js/elementState.js). Not in the component's state: withComponentFeatures passes that back as
 * props, where `zoom` replaced -Zoom (#399), and each click or zoom would build and draw the option again.
 */
export function useElementState(id) {
    const state = useRef({});
    useEffect(() => answerFor(typeof window !== "undefined" ? window.UniversalDashboard : undefined, id, state), [id]);
    return useCallback((part) => {
        state.current = { ...state.current, ...part };
    }, []);
}
