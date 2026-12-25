import { createContext, useEffect, useMemo, useState } from "react";

const NONE = [];

/**
 * What the bars, which SVAR draws, cannot see from their task (Bars below hands it to them).
 * @returns {{table: boolean, selected: string[]}} `table`: whether the table is shown, which SVAR hides when a
 *   reader closes it and in a narrow container; without it the bars name the tasks to a screen reader.
 *   `selected`: SVAR marks only the rows of the selected tasks
 */
export function useBars(api) {
    const [table, setTable] = useState(true);
    const [selected, setSelected] = useState(NONE);
    useEffect(() => api?.getReactiveState()._displayPanels.subscribe((panels) => setTable(!panels || panels.includes("grid"))), [api]);
    useEffect(() => api?.getReactiveState().selected.subscribe((ids) => setSelected(ids ?? NONE)), [api]);
    return useMemo(() => ({ table, selected }), [table, selected]);
}

export const Bars = createContext({ table: true, selected: NONE });
