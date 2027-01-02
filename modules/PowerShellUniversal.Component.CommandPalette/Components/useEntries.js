import { useMemo } from "react";
import { useRegisterActions } from "kbar";
import { flatten, toAction } from "./entries.js";

/**
 * Turns items into entries and hands them to kbar.
 * @param {{ item: object, source: string }[]} given
 */
export function useEntries(given, labels, perform) {
    const entries = useMemo(() => {
        const bySource = given.reduce((map, one) => map.set(one.source, [...(map.get(one.source) ?? []), one.item]), new Map());
        return [...bySource].flatMap(([source, items]) => flatten(items, source, labels));
    }, [given, labels]);
    useRegisterActions(useMemo(() => entries.map((entry) => toAction(entry, perform)), [entries, perform]), [entries, perform]);
    return entries;
}
