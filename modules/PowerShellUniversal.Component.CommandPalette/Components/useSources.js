import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { callEndpoint, isFailure, notRun, partsOf } from "../../../shared/js/endpointAnswer.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { list, stillFits } from "./entries.js";
import { createSearches } from "./searches.js";

/** What a search script's endpoint answered, as searches.js takes it. */
export function answerOf(result) {
    if (isFailure(result) || notRun(result)) return { state: "failed" };
    const answer = partsOf(result).find((part) => typeof part === "object" && part.state);
    return answer ? { ...answer, items: list(answer.items) } : { state: "failed" };
}

/**
 * Asks the sources for what the reader types, once they pause.
 * @param {{ palette: object, sources: object[], wanted: Record<string, string>, paused: boolean }} search
 *   paused: the reader is inside an entry, which has to stay
 * @returns {{ groups: { name: string, state: string, items: object[], totalCount?: number, href?: string }[], retry: (name: string) => void }}
 */
export function useSources({ palette, sources, wanted, paused }) {
    const [states, setStates] = useState({});
    const latest = useLatest({ palette, sources });
    const searches = useRef(null);
    const timeoutMs = (palette.searchTimeout ?? 10) * 1000;
    useEffect(() => {
        // the sign before the text keeps PSU from reading a text such as 20:50 as a time
        const ask = async (name, text) => {
            const { palette: props, sources: known } = latest.current;
            return answerOf(await callEndpoint(props[known.find((one) => one.name === name)?.onSearch], { text: `>${text}` }));
        };
        searches.current = createSearches({ ask, onChange: setStates, timeoutMs });
        return () => searches.current.stop();
    }, [latest, timeoutMs]);

    // inside an entry the field is for its own entries, and what was found has to stay
    const asked = JSON.stringify(wanted);
    const [key, setKey] = useState(asked);
    if (!paused && key !== asked) setKey(asked);
    const delay = palette.searchDelay ?? 200;
    useEffect(() => {
        const now = JSON.parse(key);
        // an empty field clears the list at once
        const timer = setTimeout(() => searches.current.want(now), Object.keys(now).length ? delay : 0);
        return () => clearTimeout(timer);
    }, [key, delay, timeoutMs]);

    const retry = useCallback((name) => searches.current.retry(name), []);
    const groups = useMemo(() => {
        const now = JSON.parse(key);
        return sources.filter((source) => Object.hasOwn(now, source.name)).map(({ name }) => {
            const { state, wanted: asked, answer } = (Object.hasOwn(states, name) && states[name]) || { state: "idle", answer: { items: [] } };
            const current = asked === now[name] && state !== "idle" ? state : "searching";
            if (current === "done") return { name, state: current, ...answer };
            // until the new answer is there, what was found before stays as far as it fits
            return { name, state: current, items: current === "failed" ? [] : answer.items.filter((item) => stillFits(item, now[name])) };
        });
    }, [key, sources, states]);
    return { groups, retry };
}
