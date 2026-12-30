import { useEffect, useState } from "react";
import { flushSync } from "react-dom";

// SVAR takes a shorter way for a click
const DRAG_STARTS = 20;

const again = (e) => new MouseEvent(e.type, e);

/*
 * Keeps SVAR from dragging a bar the reader did not mean to move, and from losing a drag:
 * - It hears the release of a very short click too early and then takes the bar along with the pointer,
 *   until the next click saves it there. A move without a button held ends that drag.
 * - It handles a release with what it drew last. When press, move and release come faster than that, the bar
 *   looks moved and nothing is saved. So the release of a drag, and the click after it, reach SVAR once React
 *   has drawn the moves: an effect of a later update runs after them.
 * - With a finger, a hold moves a bar only when its task is selected already: a hold also starts a scroll.
 * - It ignores the click a mouse makes at the end of a drag. A finger makes none, so the reader's next tap would
 *   be lost: the bars get one that hits no task.
 */
export function useDragGuard(host, active) {
    const [ended, setEnded] = useState(null);
    useEffect(() => { if (ended) queueMicrotask(ended.release); }, [ended]);
    useEffect(() => {
        const chart = host.current;
        if (!chart || !active) return undefined;
        const page = chart.ownerDocument.defaultView;
        let [pressed, onBar, dragged, held, finger] = [null, false, false, null, null];
        const hold = (e) => {
            e.stopImmediatePropagation();
            held.push([e.target, again(e)]);
        };
        const release = () => {
            const events = held;
            held = null;
            events.forEach(([target, e]) => target.dispatchEvent(e));
        };
        const onChart = {
            mousedown: (e) => {
                pressed = e;
                onBar = Boolean(e.target.closest(".wx-bars .wx-bar") && !e.target.closest(".wx-link"));
                dragged = false;
            },
            mousemove: (e) => {
                if (held) e.stopPropagation();
                if (!pressed) return;
                if (e.buttons) {
                    dragged ||= onBar && Math.abs(e.clientX - pressed.clientX) >= DRAG_STARTS;
                    return;
                }
                pressed = null;
                flushSync(() => page.dispatchEvent(new MouseEvent("mouseup")));
            },
            touchstart: (e) => {
                // the next tap: its first mousemove ends no press of the one before
                pressed = null;
                finger = { from: e.touches[0].clientX, dragged: Boolean(e.target.closest?.(".wx-progress-marker")) };
                const bar = e.target.closest?.(".wx-bars .wx-bar");
                if (bar && !bar.querySelector(".udgt-chosen")) e.stopPropagation();
            },
            touchmove: (e) => { finger.dragged ||= Math.abs(e.touches[0].clientX - finger.from) >= DRAG_STARTS; },
            touchend: () => {
                // SVAR sets this style while it drags
                if (finger.dragged && page.document.body.style.userSelect === "none") setTimeout(() => chart.querySelector(".wx-bars")?.click());
            }
        };
        const onPage = {
            mouseup: (e) => {
                if (!pressed || !dragged) return;
                pressed = null;
                held = [];
                hold(e);
                // outside the event, whose updates React would draw before the moves
                setTimeout(() => setEnded({ release }));
            },
            click: (e) => { if (held) hold(e); }
        };
        const each = (listeners, change) => Object.entries(listeners).forEach(([name, listener]) => change(name, listener));
        each(onChart, (name, listener) => chart.addEventListener(name, listener, { capture: true, passive: true }));
        each(onPage, (name, listener) => page.addEventListener(name, listener, true));
        return () => {
            each(onChart, (name, listener) => chart.removeEventListener(name, listener, true));
            each(onPage, (name, listener) => page.removeEventListener(name, listener, true));
        };
    }, [host, active]);
}
