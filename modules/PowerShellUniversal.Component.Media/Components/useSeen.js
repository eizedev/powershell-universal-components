import { useEffect, useState } from "react";

/**
 * Whether an element has been in the reader's view at least once.
 * @returns {[(element: Element | null) => void, boolean]} the element's ref, and the answer. The ref is a
 *     function: PSU's Paper may draw the element later than the component around it.
 */
export function useSeen() {
    const [element, setElement] = useState(null);
    const [seen, setSeen] = useState(false);
    useEffect(() => {
        if (seen || !element) return undefined;
        const observer = new IntersectionObserver((entries) => {
            if (entries.some((e) => e.isIntersecting)) setSeen(true);
        }, { threshold: 0.4 });
        observer.observe(element);
        return () => observer.disconnect();
    }, [element, seen]);
    return [setElement, seen];
}
