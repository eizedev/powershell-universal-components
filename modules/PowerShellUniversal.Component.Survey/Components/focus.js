/*
 * Where the focus goes when the form moves on by itself. Several parts ask for it in one go: a change of
 * step, then the error that caused it. The focus is set once, after the browser has drawn the step, and a
 * field, "Try again" or a message wins over the step.
 */
export function createFocus(nextFrame = (go) => requestAnimationFrame(go)) {
    let wanted = null;
    const ask = (go) => {
        const isFirst = !wanted;
        wanted = go;
        if (!isFirst) return;
        nextFrame(() => {
            const last = wanted;
            wanted = null;
            last();
        });
    };
    return {
        /** For what the reader has to look at. */
        target: ask,
        /** For the step as a whole: only when nothing in it wants the focus. */
        step: (go) => wanted || ask(go)
    };
}
