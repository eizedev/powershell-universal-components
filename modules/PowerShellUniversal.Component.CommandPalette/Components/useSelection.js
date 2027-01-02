import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useLatest } from "../../../shared/js/useLatest.js";
import { movedRows } from "./moved.js";
import { firstRow } from "./view.js";

/** kbar shows the matches for a new text up to 100 ms late. */
const LATE = 150;
/** A click this soon after the rows moved was meant for the row that stood there before. */
const MOVED = 350;

/**
 * Which row is selected. It starts at the first hit for each new text and then stays on its entry, also when answers of
 * other sources move the rows. A step of the palette that was only selected for want of a hit gives way to one.
 * @param {object[]} sections the sections of the list
 * @param {boolean} searching a source still searches
 * @param {string} level changes when the reader goes into an entry or back; empty for the whole list
 * @param {string} text what the reader typed
 * @param {(entry: object, options: { newTab: boolean }) => void} choose
 * @param {string | null} cameFrom the entry the reader just came back from
 */
export function useSelection(sections, searching, level, text, choose, cameFrom) {
    const rows = sections.flatMap((section) => section.rows);
    const about = `${level}/${text}`;
    const [selection, setSelection] = useState({ about, id: null, chosen: false });
    const own = selection.about === about ? rows.find((row) => row.id === selection.id && (selection.chosen || !row.step)) : null;
    const origin = cameFrom && !(own && selection.chosen) ? rows.find((row) => row.id === cameFrom) : null;
    const active = origin ?? own ?? firstRow(rows, searching);
    const latest = useLatest({ rows, active, about, choose });
    // until kbar has caught up, the first row is one for the text before
    const [settled, setSettled] = useState(null);
    useEffect(() => {
        const timer = setTimeout(() => setSettled(about), LATE);
        return () => { clearTimeout(timer); setSettled(null); };
    }, [about]);
    // remember the first row too, so that it stays selected when a group above it arrives
    if (settled === about && (selection.about !== about || (active && selection.id !== active.id))) setSelection({ about, id: active?.id ?? null, chosen: false });

    const typed = useRef(0);
    useLayoutEffect(() => { typed.current = performance.now(); }, [about]);
    // a heading that comes or goes moves the rows below it too
    const order = sections.flatMap((section) => [...(section.heading ? [section.key] : []), ...section.rows.map((row) => row.id)]).join("\n");
    // an entry's keys can open the palette inside that entry
    const before = useRef({ order: "", about, level: level ? null : level, entered: false });
    const movedAt = useRef(new Map());
    useLayoutEffect(() => {
        const last = before.current;
        // kbar brings the rows of another entry a moment later; until then the list is empty
        const entered = last.level !== level || (last.entered && !last.order);
        before.current = { order, about, level, entered };
        const ids = order.split("\n");
        // inside another entry every row is a new one
        if (entered) movedAt.current = new Map(ids.map((id) => [id, performance.now()]));
        else movedAt.current = last.about === about ? movedRows(last.order.split("\n"), ids, movedAt.current, performance.now()) : new Map();
    }, [order, about, level]);

    const waiting = useRef(null);
    useEffect(() => () => clearTimeout(waiting.current), []);

    return {
        active,
        select: (entry) => setSelection({ about, id: entry.id, chosen: true }),
        move(step) {
            const { rows: all, active: now } = latest.current;
            const next = all[all.indexOf(now) + step];
            if (next) setSelection({ about: latest.current.about, id: next.id, chosen: true });
        },
        /** Enter. Right after a key it waits until the list shows what the key did, so it never takes the row before. */
        enter(options) {
            clearTimeout(waiting.current);
            const run = () => { if (latest.current.active) latest.current.choose(latest.current.active, options); };
            const wait = typed.current + LATE - performance.now();
            if (wait > 0) waiting.current = setTimeout(run, wait);
            else run();
        },
        /** A new key takes back an Enter that still waits. */
        forget: () => clearTimeout(waiting.current),
        click(entry, options) {
            if (performance.now() - (movedAt.current.get(entry.id) ?? -Infinity) > MOVED) latest.current.choose(entry, options);
        }
    };
}
