import { useEffect, useState } from "react";

// after how long the chart says that it saves (a quick script needs no word), and that it takes long, in ms
const SHOWN = 400;
const LONG = 10000;

/**
 * What the reader sees of the save that runs (planSave.js).
 * @returns {{busy: boolean, phase: "" | "shown" | "refused" | "long", saved: boolean, began: (since: number) => void, refused: () => void, ended: (stored: boolean) => void}}
 *   `refused`: the reader tried another change meanwhile; `saved`: the last one is stored, for a screen reader
 */
export function useSaving() {
    const [since, setSince] = useState(null);
    const [phase, setPhase] = useState("");
    const [saved, setSaved] = useState(false);
    useEffect(() => {
        if (since === null) return undefined;
        const after = (ms, next) => setTimeout(() => setPhase(next), Math.max(0, since + ms - Date.now()));
        const timers = [after(SHOWN, (now) => now || "shown"), after(LONG, "long")];
        // the browser asks before the tab closes: a change that is not stored would be lost
        const ask = (e) => e.preventDefault();
        window.addEventListener("beforeunload", ask);
        return () => {
            timers.forEach(clearTimeout);
            window.removeEventListener("beforeunload", ask);
        };
    }, [since]);
    return {
        busy: since !== null, phase, saved,
        began: (at) => {
            setSaved(false);
            setSince(at);
        },
        refused: () => setPhase((now) => (now === "long" ? now : "refused")),
        ended: (stored) => {
            setSaved(stored);
            setSince(null);
            setPhase("");
        }
    };
}

/** What the chart says about the save. */
export const savingText = (phase, labels) => ({ shown: labels.saving, refused: labels.savingWait, long: `${labels.savingLong} ${labels.reloadPage}` })[phase] ?? "";
