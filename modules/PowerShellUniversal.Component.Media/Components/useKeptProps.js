import { useLayoutEffect, useState } from "react";
import { createHandOver } from "../../../shared/js/handOver.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { useSetState } from "./useSetElement.js";

const changes = createHandOver();
const without = (values, names) => Object.fromEntries(Object.entries(values).filter(([name]) => !names.includes(name)));

/**
 * The props with what Set-UDElement changed in them. PSU merges those changes into the props but loses them when it
 * mounts the component again (shared/js/handOver.js), so the old component leaves them for the new one. A newer
 * Set-UDElement wins, and so does another value from a command that ran again.
 * @param {string[]} names the props to keep, all of them plain values
 */
export function useKeptProps(props, names) {
    const [first] = useState(props);
    const [kept, setKept] = useState({});
    const shown = { ...props };
    for (const name of Object.keys(kept)) if (Object.is(props[name], first[name])) shown[name] = kept[name];
    const latest = useLatest(shown);
    useLayoutEffect(() => {
        const handed = changes.take(props.id);
        // the old component leaves them only now, after this one was drawn; a layout effect, so the old value never shows
        // eslint-disable-next-line react-hooks/set-state-in-effect
        if (handed) setKept(Object.fromEntries(Object.entries(handed).filter(([name, { from }]) => Object.is(from, first[name])).map(([name, { to }]) => [name, to])));
        return () => {
            // what stands there when the component goes, read here on purpose
            // eslint-disable-next-line react-hooks/exhaustive-deps
            const now = latest.current;
            changes.give(props.id, Object.fromEntries(names.filter((name) => !Object.is(now[name], first[name])).map((name) => [name, { from: first[name], to: now[name] }])));
        };
    }, [props.id, first, latest, names]);
    useSetState(props.id, (state) => setKept((values) => without(values, Object.keys(state))));
    return shown;
}
