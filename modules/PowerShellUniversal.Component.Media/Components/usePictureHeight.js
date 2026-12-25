import { useEffect, useRef, useState } from "react";

/**
 * The height of the lowest picture in the slides, for the arrows of -Controls Over: the text takes a different part of
 * each slide, and arrows in the middle of the lowest picture lie on every one and stay in place from slide to slide.
 * @returns {[React.RefObject, number | null]} the ref of the element beside the slides, and the height; null without a picture
 */
export function usePictureHeight(slides) {
    const ref = useRef(null);
    const [height, setHeight] = useState(null);
    useEffect(() => {
        const stage = ref.current?.parentElement;
        if (!stage) return undefined;
        const seen = new Set();
        const observer = new ResizeObserver(measure);
        function measure() {
            // not those of a carousel in a slide
            const pictures = [...stage.querySelectorAll(".udmd-picture > .udmd-image")].filter((picture) => picture.closest(".udmd-stage") === stage);
            // a sign takes the place of a picture that does not load
            for (const picture of pictures) if (!seen.has(picture)) { seen.add(picture); observer.observe(picture); }
            const heights = pictures.map((picture) => picture.offsetHeight).filter(Boolean);
            setHeight(heights.length ? Math.min(...heights) : null);
        }
        measure();
        return () => observer.disconnect();
    }, [slides]);
    return [ref, height];
}
