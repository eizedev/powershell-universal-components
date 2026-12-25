import { useEffect, useState } from "react";
import { readSize } from "./imageSize.js";

/**
 * The pictures with their width and height, which the layouts Rows, Columns and Masonry need to place them. Those
 * the app did not give are read from the picture; null until all are known.
 * @param {{ source: string, width?: number, height?: number }[]} images
 * @param {boolean} needed whether the layout asks for sizes at all
 */
export function useImageSizes(images, needed) {
    const [read, setRead] = useState(() => new Map());
    const unsized = needed ? images.filter((i) => !(i.width > 0 && i.height > 0)).map((i) => i.source) : [];
    const key = unsized.length ? JSON.stringify(unsized) : "";
    useEffect(() => {
        if (!key) return undefined;
        let current = true;
        for (const source of new Set(JSON.parse(key))) {
            readSize(source, (size) => {
                if (current) setRead((before) => new Map(before).set(source, size));
            });
        }
        return () => { current = false; };
    }, [key]);
    if (!needed) return images;
    if (unsized.some((source) => !read.has(source))) return null;
    return images.map((i) => (i.width > 0 && i.height > 0 ? i : { ...i, ...read.get(i.source) }));
}
