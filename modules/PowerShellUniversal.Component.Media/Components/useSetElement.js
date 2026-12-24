import { useEffect } from "react";
import { useLatest } from "../../../shared/js/useLatest.js";

/**
 * Runs apply(value) for each Set-UDElement -Properties @{ <name> = value }, also when it is the value of the
 * last time: the reader may have moved on since, and a prop that stays the same says nothing.
 */
export function useSetElement(id, name, apply) {
    const latest = useLatest(apply);
    useEffect(() => {
        const pubsub = window.UniversalDashboard;
        if (!id || typeof pubsub?.subscribe !== "function") return undefined;
        const token = pubsub.subscribe(id, (_topic, event) => {
            const value = event?.type === "setState" ? event.state?.[name] : undefined;
            if (value !== undefined && value !== null) latest.current(value);
        });
        return () => pubsub.unsubscribe?.(token);
    }, [id, name, latest]);
}
