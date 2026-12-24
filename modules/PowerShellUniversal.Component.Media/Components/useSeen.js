import { useEffect, useState } from "react";

/**
 * Whether an element has been in the reader's view, even a part of it, at least once, or is being printed.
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
        });
        observer.observe(element);
        // paper shows all of the page
        const print = () => setSeen(true);
        window.addEventListener("beforeprint", print);
        return () => {
            observer.disconnect();
            window.removeEventListener("beforeprint", print);
        };
    }, [element, seen]);
    return [setElement, seen];
}
