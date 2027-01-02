import { useCallback, useState } from "react";

/**
 * Where in the palette the reader is: inside an entry, on a page of the help, or in one source. Each remembers what stood
 * in the field before, for the way back, and the help also the entry it was opened in. Each opening starts anew.
 * @param {object} kbar kbar's query
 * @param {{ open: boolean, text: string, root: string | null, inside: object | null }} now inside: the entry kbar is in
 */
export function usePlace(kbar, { open, text, root, inside }) {
    const [chosen, setChosen] = useState(null);
    const [page, setPage] = useState(null);
    // a short text the reader searches anyway
    const [forced, setForced] = useState("");
    const [before, setBefore] = useState({});
    // the row the reader went into, to stand on it again after the way back
    const [cameFrom, setCameFrom] = useState(null);
    const clear = useCallback(() => { setChosen(null); setPage(null); setForced(""); setBefore({}); setCameFrom(null); }, []);
    const [wasOpen, setWasOpen] = useState(open);
    if (wasOpen !== open) {
        setWasOpen(open);
        clear();
    }
    const goTo = (value, row) => {
        kbar.setSearch(value);
        setCameFrom(row);
    };
    return {
        chosen,
        forced,
        force: setForced,
        page: page?.name ?? null,
        cameFrom,
        clear,
        type: (value) => goTo(value, null),
        enter(entry) {
            setBefore({ ...before, [entry.id]: { text, root } });
            goTo("", null);
            kbar.setCurrentRootAction(entry.id);
        },
        openPage(name) {
            setPage({ name, text, from: page, root });
            goTo("", null);
            // kbar would stay in the entry, which goes before a page
            kbar.setCurrentRootAction(null);
        },
        /** value: what to search there */
        choose(name, value) {
            setChosen(name);
            setPage(null);
            goTo(value, null);
        },
        back() {
            if (inside) {
                const last = before[inside.id];
                kbar.setCurrentRootAction(last?.root ?? null);
                goTo(last?.text ?? "", inside.id);
            } else if (page) {
                setPage(page.from);
                goTo(page.text, `help/${page.name}`);
                kbar.setCurrentRootAction(page.root);
            } else {
                setChosen(null);
                goTo(text, `source/${chosen}`);
            }
        }
    };
}
