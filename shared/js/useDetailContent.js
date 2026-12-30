import { useEffect, useState } from "react";
import { callEndpoint, isFailure, notRun } from "./endpointAnswer.js";

/*
 * -DetailContent: an endpoint that returns PSU components for the selected item (New-UDTable,
 * buttons, live data). It runs when the selection changes; PSU renders its answer (props.render).
 * An answer belongs to the item it was asked for and shows only while that item is selected. A script
 * that fails answers with PSU's error record, whose message goes to the app's log: the panel then says
 * that the details could not be loaded (`failed`), as it does when PSU did not run the script.
 * @returns {{ content: unknown, failed: boolean }}
 */
export function useDetailContent(endpoint, payload) {
    const [answer, setAnswer] = useState({ id: null, content: null, failed: false });
    const id = payload ? payload.id : null;
    const enabled = typeof endpoint === "function";
    useEffect(() => {
        if (!id || !enabled) return undefined;
        let current = true;
        const show = (content, failed) => {
            if (current) setAnswer({ id, content: failed ? null : content, failed });
        };
        // text is no component
        callEndpoint(endpoint, payload).then((result) => show(typeof result === "string" ? null : result, isFailure(result) || notRun(result)));
        return () => {
            current = false;
        };
        // asks again only for another item, not for every render of the same one
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, enabled]);
    return id && answer.id === id ? { content: answer.content, failed: answer.failed } : { content: null, failed: false };
}
