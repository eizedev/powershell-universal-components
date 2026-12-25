import { useEffect, useState } from "react";

// a picture whose server does not answer must not keep the others from showing
const PATIENCE = 8000;

const sizeOf = (source) => new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve({ width: image.naturalWidth || 4, height: image.naturalHeight || 3 });
    // a picture that cannot be loaded keeps a place in the common shape
    image.onerror = () => resolve({ width: 4, height: 3 });
    setTimeout(image.onerror, PATIENCE);
    image.src = source;
});

/**
 * The pictures with their width and height, which the layouts Rows, Columns and Masonry need to place them. Those
 * the app did not give are read from the picture; null until all are known.
 * @param {{ source: string, width?: number, height?: number }[]} images
 * @param {boolean} needed whether the layout asks for sizes at all
 */
export function useImageSizes(images, needed) {
    const [read, setRead] = useState(() => new Map());
    const missing = needed ? images.filter((i) => !(i.width > 0 && i.height > 0)).map((i) => i.source).filter((source) => !read.has(source)) : [];
    const key = missing.length ? JSON.stringify(missing) : "";
    useEffect(() => {
        if (!key) return undefined;
        let current = true;
        Promise.all(JSON.parse(key).map(async (source) => [source, await sizeOf(source)])).then((sizes) => {
            if (current) setRead((before) => new Map(Array.from(before).concat(sizes)));
        });
        return () => { current = false; };
    }, [key]);
    if (!needed) return images;
    return missing.length ? null : images.map((i) => (i.width > 0 && i.height > 0 ? i : { ...i, ...read.get(i.source) }));
}
