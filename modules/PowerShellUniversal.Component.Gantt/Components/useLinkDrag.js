import { useEffect } from "react";
import { flushSync } from "react-dom";

// how far the pointer moves before a press on a point is a drag, in px
const MOVED = 4;

/**
 * Ends a drag whose button is up already. SVAR hears the release of a very short click too early and then
 * takes the bar along with the pointer, until the next click saves it there.
 */
export function useRelease(host, active) {
    useEffect(() => {
        const chart = host.current;
        if (!chart || !active) return undefined;
        let pressed = false;
        const press = () => { pressed = true; };
        const move = (e) => {
            if (!pressed || e.buttons) return;
            pressed = false;
            flushSync(() => chart.ownerDocument.defaultView.dispatchEvent(new MouseEvent("mouseup")));
        };
        chart.addEventListener("mousedown", press, true);
        chart.addEventListener("mousemove", move, true);
        return () => {
            chart.removeEventListener("mousedown", press, true);
            chart.removeEventListener("mousemove", move, true);
        };
    }, [host, active]);
}

/*
 * Draws a dependency by dragging from the point at the end of a bar to another bar. SVAR knows only a click
 * on one point and a click on the next, and would resize the bar on a drag from its point. A drag here becomes
 * those two clicks, so both ways are one. A bar counts as its start, so a drop needs no aim.
 */
export function useLinkDrag(host, active) {
    useEffect(() => {
        const chart = host.current;
        if (!chart || !active) return undefined;
        const doc = chart.ownerDocument;
        let from = null;
        let line = null;
        // drawn at once: the next click builds on it
        const click = (element) => flushSync(() => element?.click());
        const letGo = () => click(chart.querySelector(".wx-bars"));
        const pointAt = ({ clientX, clientY }) => {
            const hit = doc.elementFromPoint(clientX, clientY);
            const bar = hit?.closest(".wx-bars .wx-bar");
            if (!bar || !chart.contains(bar) || bar === from.dot.closest(".wx-bar")) return null;
            return hit.closest(".wx-link") ?? bar.querySelector(".wx-link.wx-left");
        };
        const start = () => {
            const taken = chart.querySelector(".wx-link.wx-selected");
            if (taken && taken !== from.dot) letGo();
            if (taken !== from.dot) click(from.dot);
            line = doc.createElement("div");
            line.className = "udgt-drawing";
            chart.append(line);
            // the drag marks no text on its way
            chart.style.setProperty("user-select", "none");
            chart.style.setProperty("-webkit-user-select", "none");
        };
        const end = () => {
            line?.remove();
            line = null;
            chart.style.removeProperty("user-select");
            chart.style.removeProperty("-webkit-user-select");
            from = null;
        };
        const listeners = {
            pointerdown: (e) => {
                const dot = e.button === 0 && chart.contains(e.target) && e.target.closest(".wx-link");
                if (dot) from = { dot, x: e.clientX, y: e.clientY };
            },
            pointermove: (e) => {
                if (!from) return;
                const [x, y] = [e.clientX - from.x, e.clientY - from.y];
                if (!line && Math.hypot(x, y) <= MOVED) return;
                if (!line) start();
                const box = chart.getBoundingClientRect();
                Object.assign(line.style, { left: `${from.x - box.left}px`, top: `${from.y - box.top}px`, width: `${Math.hypot(x, y)}px`, transform: `rotate(${Math.atan2(y, x)}rad)` });
            },
            pointerup: (e) => {
                const drawn = line && { to: pointAt(e) };
                end();
                if (drawn?.to) click(drawn.to);
                else if (drawn) letGo();
            },
            pointercancel: () => {
                if (line) letGo();
                end();
            }
        };
        // SVAR starts to resize on these
        const keep = (e) => { if (e.target.closest?.(".wx-link")) e.stopPropagation(); };
        for (const name of ["mousedown", "touchstart"]) chart.addEventListener(name, keep, { capture: true, passive: true });
        for (const [name, listener] of Object.entries(listeners)) doc.addEventListener(name, listener, true);
        return () => {
            end();
            for (const name of ["mousedown", "touchstart"]) chart.removeEventListener(name, keep, { capture: true });
            for (const [name, listener] of Object.entries(listeners)) doc.removeEventListener(name, listener, true);
        };
    }, [host, active]);
}
