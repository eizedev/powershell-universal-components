import { useEffect } from "react";
import { answerStateRequests } from "../../../shared/js/elementState.js";
import { useLatest } from "../../../shared/js/useLatest.js";

/** The command of Start-UDTour, Set-UDChecklist and the others: JSON text, so PSU keeps the case of names. */
export function parseCommand(text) {
    try {
        const command = JSON.parse(text);
        return command && typeof command === "object" ? command : null;
    } catch {
        return null;
    }
}

/**
 * Carries out the commands PSU publishes for this component, and answers Get-UDElement.
 * They are read from the event and not from the props, so two calls in a row both take effect.
 */
export function useCommands(id, run, read) {
    const latest = useLatest({ run, read });
    useEffect(() => {
        const pubsub = window.UniversalDashboard;
        if (!id || typeof pubsub?.subscribe !== "function") return undefined;
        const token = pubsub.subscribe(id, (_topic, event) => {
            const command = event?.type === "setState" && event.state?.command ? parseCommand(event.state.command) : null;
            if (command) latest.current.run(command);
        });
        const endAnswers = answerStateRequests(pubsub, id, () => latest.current.read());
        return () => {
            endAnswers();
            pubsub.unsubscribe?.(token);
        };
    }, [id, latest]);
}
