import { useEffect } from "react";
import { flushSync } from "react-dom";

/*
 * Keeps SVAR from dragging a bar the reader did not mean to move:
 * - It hears the release of a very short click too early and then takes the bar along with the pointer,
 *   until the next click saves it there. A move without a button held ends that drag.
 * - With a finger, a hold moves a bar only when its task is selected already: a hold also starts a scroll.
 */
export function useDragGuard(host, active) {
    useEffect(() => {
        const chart = host.current;
        if (!chart || !active) return undefined;
        let pressed = false;
        const listeners = {
            mousedown: () => { pressed = true; },
            mousemove: (e) => {
                if (!pressed || e.buttons) return;
                pressed = false;
                flushSync(() => chart.ownerDocument.defaultView.dispatchEvent(new MouseEvent("mouseup")));
            },
            touchstart: (e) => {
                const bar = e.target.closest?.(".wx-bars .wx-bar");
                if (bar && !bar.querySelector(".udgt-chosen")) e.stopPropagation();
            }
        };
        for (const [name, listener] of Object.entries(listeners)) chart.addEventListener(name, listener, { capture: true, passive: true });
        return () => {
            for (const [name, listener] of Object.entries(listeners)) chart.removeEventListener(name, listener, true);
        };
    }, [host, active]);
}
