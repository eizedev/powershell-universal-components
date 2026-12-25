import { useLayoutEffect, useState } from "react";

/** Whether nothing of the page stands above the element. */
function isFirst(element, page) {
    for (let at = element; at && at !== page; at = at.parentElement) {
        for (let before = at.previousElementSibling; before; before = before.previousElementSibling) if (before.offsetHeight) return false;
    }
    return true;
}

/** How far the edges of the page are from the place the element has in its parent. */
function distances(element, page) {
    const parent = element.parentElement;
    const [inner, outer, css] = [parent.getBoundingClientRect(), page.getBoundingClientRect(), getComputedStyle(parent)];
    const inset = (side) => (parseFloat(css[`padding${side}`]) || 0) + (parseFloat(css[`border${side}Width`]) || 0);
    return {
        left: Math.max(0, inner.left + inset("Left") - outer.left),
        right: Math.max(0, outer.right - inner.right + inset("Right")),
        top: isFirst(element, page) ? Math.max(0, inner.top + inset("Top") - outer.top) : 0
    };
}

/**
 * -FullWidth: the style that lets an element reach over the padding of PSU's page, on the left, the right
 * and, as the first one on the page, at the top. Measured, since an app's theme and a drawer change it.
 * Outside PSU, and in a modal, there is no such page: the element then fills its parent.
 * @param {React.RefObject<HTMLElement>} root
 * @param {boolean} on whether the command got -FullWidth and PSU draws the page
 */
export function useFullWidth(root, on) {
    const [style, setStyle] = useState(undefined);
    useLayoutEffect(() => {
        const element = root.current;
        const page = on ? element?.closest("main") : null;
        if (!page) return undefined;
        const measure = () => {
            const { left, right, top } = distances(element, page);
            const next = { margin: `${-top}px ${-right}px 0 ${-left}px`, width: `calc(100% + ${left + right}px)`, maxWidth: "none", "--udmd-gutter": `${left}px` };
            setStyle((before) => (before?.margin === next.margin ? before : next));
        };
        measure();
        const observer = new ResizeObserver(() => requestAnimationFrame(measure));
        observer.observe(page);
        observer.observe(element.parentElement);
        return () => observer.disconnect();
    }, [root, on]);
    return on ? style : undefined;
}
