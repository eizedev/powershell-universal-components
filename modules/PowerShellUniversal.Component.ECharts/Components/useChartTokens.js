import { useLayoutEffect, useMemo, useState } from "react";
import { onPageStyles } from "../../../shared/js/psuTheme.js";
import { readCssTokens, tokenText } from "./themes.js";

/*
 * The --psu-chart-* values that apply to one chart, read from its outer element: those the app sets for all
 * charts on :root, for a part of the page around the chart, or for this chart by -ClassName or -Style.
 *
 * null until the element is on the page, and the chart is built after that: never twice for one set of values.
 * They are read again when a stylesheet or the page's mode changes (onPageStyles), and when the class or the
 * style of the chart or of an element around it does. The same values give the same object, so nothing is drawn
 * again.
 */
export function useChartTokens(ref) {
    const [text, setText] = useState(null);
    useLayoutEffect(() => {
        const element = ref.current;
        const read = () => setText(tokenText(element));
        read();
        const observer = new MutationObserver(read);
        // <html> itself is watched by the page's theme
        for (let e = element; e && e !== document.documentElement; e = e.parentElement) {
            observer.observe(e, { attributes: true, attributeFilter: ["class", "style"] });
        }
        const stop = onPageStyles(read);
        return () => {
            observer.disconnect();
            stop();
        };
    }, [ref]);
    return useMemo(() => {
        if (text === null) return null;
        const values = JSON.parse(text);
        return readCssTokens((name) => values[name]);
    }, [text]);
}
