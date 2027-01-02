import { useEffect } from "react";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { useLatest } from "../../../shared/js/useLatest.js";

/**
 * Carries out Show-UDCommandPalette and Hide-UDCommandPalette, and answers Get-UDElement. The command is read from
 * PSU's event and not from the props, so the same call works twice.
 */
export function useCommands(id, run, read) {
    const latest = useLatest({ run, read });
    useEffect(() => {
        const pubsub = window.UniversalDashboard;
        if (!id || typeof pubsub?.subscribe !== "function") return undefined;
        const token = pubsub.subscribe(id, (_topic, event) => {
            const command = event?.type === "setState" ? event.state?.command : null;
            if (command) latest.current.run(command, event.state.search);
        });
        const endAnswers = answerStateRequests(pubsub, id, () => latest.current.read());
        return () => {
            endAnswers();
            pubsub.unsubscribe?.(token);
        };
    }, [id, latest]);
}
