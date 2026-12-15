import React, { useMemo } from "react";
import { loadingIndicatorOf } from "./prepare";

/*
 * -LoadingIndicator for pivotkit's loadingIndicator: the app's components, rendered by PSU (render of
 * withComponentFeatures) and hidden from screen readers, as pivotkit's status message says the same;
 * null for none; undefined keeps pivotkit's skeleton.
 */
export function useLoadingIndicator(value, render) {
    const key = JSON.stringify(value ?? null);
    return useMemo(() => {
        const items = loadingIndicatorOf(JSON.parse(key));
        if (items === undefined || typeof render !== "function") return undefined;
        if (!items.length) return null;
        return React.createElement(
            "div",
            { className: "ud-pivot-loading", "aria-hidden": "true" },
            items.map((item, i) => React.createElement(React.Fragment, { key: i }, render(item)))
        );
    }, [key, render]);
}
