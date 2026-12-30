import { createContext, useEffect, useMemo, useState } from "react";

const NONE = [];

/**
 * What the bars, which SVAR draws, cannot see from their task (Bars below hands it to them).
 * @param {Array<{name: string, color?: string}>} types
 * @returns {{table: boolean, selected: string[], types: object[]}} `table`: whether the table is shown, which SVAR hides when a
 *   reader closes it and in a narrow container; without it the bars name the tasks to a screen reader.
 *   `selected`: SVAR marks only the rows of the selected tasks. `types`: with the colours of -ColorMap
 */
export function useBars(api, types = NONE) {
    const [table, setTable] = useState(true);
    const [selected, setSelected] = useState(NONE);
    useEffect(() => api?.getReactiveState()._displayPanels.subscribe((panels) => setTable(!panels || panels.includes("grid"))), [api]);
    useEffect(() => api?.getReactiveState().selected.subscribe((ids) => setSelected(ids ?? NONE)), [api]);
    return useMemo(() => ({ table, selected, types }), [table, selected, types]);
}

export const Bars = createContext({ table: true, selected: NONE, types: NONE });
