/*
 * The theme shared by the components of one bundle (psuTheme.js usePsuTheme): one watch of the page
 * while at least one component is mounted, one read per change for all of them. Free of React and
 * the DOM, so tests can drive it: `read` returns the theme, `start(onChange)` starts watching the
 * page and returns the function that stops it.
 */
export function createThemeWatch({ read, start }) {
    const listeners = new Set();
    let theme = null;
    let stop = null;
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const publish = (next) => {
        // the same values again keep the object: no new render, no effect runs again
        if (same(theme, next)) return;
        theme = next;
        listeners.forEach((listener) => listener(next));
    };
    return {
        // while watched the kept theme is current; without a watch nothing keeps it, so read anew
        current: () => (stop ? theme : read()),
        // listener: called with each new theme; seen: the theme the component rendered with
        subscribe(listener, seen) {
            listeners.add(listener);
            if (!stop) {
                theme = read();
                stop = start(() => publish(read()));
            }
            // a change between the component's render and now
            if (!same(theme, seen)) listener(theme);
            return () => {
                listeners.delete(listener);
                if (listeners.size === 0 && stop) {
                    stop();
                    stop = null;
                    theme = null;
                }
            };
        }
    };
}
