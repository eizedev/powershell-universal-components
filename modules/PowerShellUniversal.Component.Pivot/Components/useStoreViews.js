import { useCallback, useEffect, useState } from "react";
import { listStoreViews } from "./prepare";

const NONE = [];

/*
 * The views of a -TemplateStore on the server, asked for once the report is shown, so a store that is
 * slow or down does not hold up the report. status: "loading", "ready" (also without a store) or
 * "failed", then with the views that could be read; again: the reader asked for another try; reload:
 * the page has to be loaded anew. latestRef: a ref to the current props.
 */
export function useStoreViews(props, latestRef) {
    const onServer = typeof props.onListTemplates === "function";
    // other data has other views
    const sourceKey = JSON.stringify(props.source ?? null);
    const [state, setState] = useState({ sourceKey, status: "loading", views: NONE });
    const [asked, setAsked] = useState(0);
    if (state.sourceKey !== sourceKey) setState({ sourceKey, status: "loading", views: NONE });
    useEffect(() => {
        if (!onServer) return undefined;
        let stopped = false;
        listStoreViews(() => latestRef.current.onListTemplates, () => stopped).then(({ templates, failed, reload }) => {
            if (!stopped) setState({ sourceKey, status: failed ? "failed" : "ready", views: templates, reload });
        });
        return () => {
            stopped = true;
        };
    }, [onServer, sourceKey, asked, latestRef]);
    const retry = useCallback(() => {
        setState((s) => ({ ...s, status: "loading", again: true }));
        setAsked((n) => n + 1);
    }, []);
    const close = useCallback(() => setState((s) => ({ ...s, closed: true })), []);
    return onServer ? { ...state, retry, close } : { status: "ready", views: NONE };
}
