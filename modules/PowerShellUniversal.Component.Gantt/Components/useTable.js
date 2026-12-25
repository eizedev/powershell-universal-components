import { createContext, useEffect, useState } from "react";

/** Whether the table is shown: SVAR hides it when a reader closes it, and in a narrow container. */
export function useTable(api) {
    const [shown, setShown] = useState(true);
    useEffect(() => api?.getReactiveState()._displayPanels.subscribe((panels) => setShown(!panels || panels.includes("grid"))), [api]);
    return shown;
}

/** The same for the bars, which SVAR draws: without the table they name the tasks to a screen reader. */
export const TableShown = createContext(true);
