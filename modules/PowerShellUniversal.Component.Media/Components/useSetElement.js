import { useEffect } from "react";
import { useLatest } from "../../../shared/js/useLatest.js";

/** Runs apply(state) for each Set-UDElement -Properties of this component. */
export function useSetState(id, apply) {
    const latest = useLatest(apply);
    useEffect(() => {
        const pubsub = window.UniversalDashboard;
        if (!id || typeof pubsub?.subscribe !== "function") return undefined;
        const token = pubsub.subscribe(id, (_topic, event) => {
            if (event?.type === "setState" && event.state) latest.current(event.state);
        });
        return () => pubsub.unsubscribe?.(token);
    }, [id, latest]);
}

/**
 * Runs apply(value) for each Set-UDElement -Properties @{ <name> = value }, also when it is the value of the
 * last time: the reader may have moved on since, and a prop that stays the same says nothing.
 */
export function useSetElement(id, name, apply) {
    useSetState(id, (state) => {
        const value = state[name];
        if (value !== undefined && value !== null) apply(value);
    });
}
