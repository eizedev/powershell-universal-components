import { useCallback, useState } from "react";

const START = [];

/**
 * Where in the palette the reader is: inside an entry, on a page of the help, or in one source. Every step into an entry
 * or a page remembers what it left, for the way back. Each opening starts anew.
 * @param {object} kbar kbar's query
 * @param {{ open: boolean, text: string, root: string | null }} now root: the entry kbar is in. It stays there while a page
 *   of the help is open above it, so that a hit and what was found with it are still there afterwards
 */
export function usePlace(kbar, { open, text, root }) {
    const [chosen, setChosen] = useState(null);
    const [page, setPage] = useState(null);
    // a short text the reader searches anyway
    const [forced, setForced] = useState("");
    const [trail, setTrail] = useState(START);
    // the row the reader went into, to stand on it again after the way back
    const [cameFrom, setCameFrom] = useState(null);
    const clear = useCallback(() => { setChosen(null); setPage(null); setForced(""); setTrail(START); setCameFrom(null); }, []);
    const [wasOpen, setWasOpen] = useState(open);
    if (wasOpen !== open) {
        setWasOpen(open);
        clear();
    }
    const goTo = (value, row) => {
        kbar.setSearch(value);
        setCameFrom(row);
    };
    /** row: what the reader chose there */
    const leave = (row) => {
        setTrail([...trail, { text, root, page, row }]);
        goTo("", null);
    };
    return {
        chosen,
        forced,
        force: setForced,
        page,
        cameFrom,
        clear,
        type: (value) => goTo(value, null),
        /** row: the help shows an entry in rows of its own */
        enter(entry, row = entry.id) {
            leave(row);
            setPage(null);
            kbar.setCurrentRootAction(entry.id);
        },
        openPage(name, row = null) {
            leave(row);
            setPage(name);
        },
        /** value: what to search there */
        choose(name, value) {
            setChosen(name);
            setPage(null);
            setTrail(START);
            goTo(value, null);
            kbar.setCurrentRootAction(null);
        },
        back() {
            if (page || root) {
                // without a step the keys of an entry opened the palette inside it
                const last = trail.at(-1) ?? { text: "", root: null, page: null, row: root };
                setTrail(trail.slice(0, -1));
                setPage(last.page);
                goTo(last.text, last.row);
                kbar.setCurrentRootAction(last.root);
            } else {
                setChosen(null);
                goTo(text, `source/${chosen}`);
            }
        }
    };
}
