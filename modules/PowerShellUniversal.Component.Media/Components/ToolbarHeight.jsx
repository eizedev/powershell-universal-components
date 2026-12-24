import React, { useLayoutEffect, useRef } from "react";

/**
 * Stands unseen in the lightbox's toolbar and hands its height to the stylesheet as --udmd-toolbar-height: on a
 * phone, -Tools may need two rows, and the title stands below them. The library tells the toolbar's width only.
 */
export default function ToolbarHeight() {
    const ref = useRef(null);
    useLayoutEffect(() => {
        const toolbar = ref.current.parentElement;
        const measure = () => toolbar.closest(".udmd-lightbox")?.style.setProperty("--udmd-toolbar-height", `${toolbar.offsetHeight}px`);
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(toolbar);
        return () => observer.disconnect();
    }, []);
    return <span ref={ref} hidden />;
}
