// a picture whose server does not answer must not keep the others from showing
const PATIENCE = 8000;
const COMMON = { width: 4, height: 3 };

/**
 * Reads a picture's width and height. One that cannot be loaded keeps a place in the common shape, and so does a
 * slow one until it is there: `found` is then called a second time, with its real size.
 * @param {string} source
 * @param {(size: { width: number, height: number }) => void} found
 */
export function readSize(source, found) {
    const image = new Image();
    const waiting = setTimeout(() => found(COMMON), PATIENCE);
    image.onload = () => {
        clearTimeout(waiting);
        found({ width: image.naturalWidth || COMMON.width, height: image.naturalHeight || COMMON.height });
    };
    image.onerror = () => {
        clearTimeout(waiting);
        found(COMMON);
    };
    image.src = source;
}
