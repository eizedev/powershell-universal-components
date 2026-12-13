import { useEffect, useState } from "react";
import { parseAnswer } from "./handlers.js";

/*
 * -DetailContent: an endpoint that returns PSU components for the selected event (New-UDTable,
 * buttons, live data). It runs when the selection changes; PSU renders its answer (props.render).
 * An answer belongs to the event it was asked for and shows only while that event is selected.
 */
export function useDetailContent(endpoint, payload) {
    const [answer, setAnswer] = useState({ id: null, content: null });
    const id = payload ? payload.id : null;
    const enabled = typeof endpoint === "function";
    useEffect(() => {
        if (!id || !enabled) return undefined;
        let current = true;
        const show = (content) => {
            if (current) setAnswer({ id, content });
        };
        // a script that fails shows nothing; PSU shows its error in the app's log
        endpoint(payload).then((result) => show(parseAnswer(result)), () => show(null));
        return () => {
            current = false;
        };
        // asks again only for another event, not for every render of the same one
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, enabled]);
    return id && answer.id === id ? answer.content : null;
}
