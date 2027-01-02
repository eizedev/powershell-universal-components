import { useCallback, useEffect, useState } from "react";
import { addressOf, isOnPage, linkOf } from "../../../shared/js/pages.js";
import { useLatest } from "../../../shared/js/useLatest.js";
import { forgetRecent, readRecent, storageName, toKeep, withRecent, writeRecent } from "./recent.js";

function storage() {
    try {
        return window.localStorage;
    } catch {
        return null; // the browser forbids it
    }
}

/** Whether an entry leads to the page the reader is on. */
export function leadsHere(entry) {
    const page = linkOf(entry.href)?.page;
    return Boolean(page) && !page.includes("?") && isOnPage(page);
}

/**
 * What the reader used last, with the pages they opened, also through the app's menu.
 * @param {{ id: string, user: string, max: number, entries: object[], closed: string[] }} options entries: the app's own. max: 0 keeps nothing and
 *   forgets what was kept. closed: the sources that need a role
 * @returns {[object[], (entry: object) => void]} see recent.js
 */
export function useRecent({ id, user, max, entries, closed }) {
    const name = storageName(addressOf(""), id, user);
    const read = () => ({ name, max, list: max ? readRecent(storage(), name) : [] });
    const [kept, setKept] = useState(read);
    // another reader signed in
    if (kept.name !== name || kept.max !== max) setKept(read());
    const keep = useCallback((entry) => {
        const one = max ? toKeep(entry, Boolean(user), closed) : null;
        if (!one) return;
        // read again: another tab may have written. One more than shown, since the page the reader is on stays out
        const next = withRecent(readRecent(storage(), name), one, max + 1);
        writeRecent(storage(), name, next);
        setKept({ name, max, list: next });
    }, [max, name, user, closed]);
    const latest = useLatest(entries);
    useEffect(() => { if (!max) forgetRecent(storage(), name); }, [max, name]);
    useEffect(() => {
        const visit = () => {
            const entry = latest.current.find(leadsHere);
            if (entry) keep(entry);
        };
        visit();
        window.addEventListener("popstate", visit);
        return () => window.removeEventListener("popstate", visit);
    }, [keep, latest]);
    return [kept.list, keep];
}
