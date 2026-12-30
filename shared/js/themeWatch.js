/*
 * The theme shared by the components of one bundle (psuTheme.js usePsuTheme): one watch of the page
 * while at least one component is mounted, one read per change for all of them. Free of React and
 * the DOM, so tests can drive it: `read` returns the theme, `start(onChange)` starts watching the
 * page and returns the function that stops it. `onCheck` listeners run at every such change, also one that
 * leaves the theme as it is, and before the theme's: a component that reads more than the theme draws once.
 */
export function createThemeWatch({ read, start }) {
    const listeners = new Set();
    const checks = new Set();
    let theme = null;
    let stop = null;
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const publish = (next) => {
        // the same values again keep the object: no new render, no effect runs again
        if (same(theme, next)) return;
        theme = next;
        listeners.forEach((listener) => listener(next));
    };
    const check = () => {
        checks.forEach((listener) => listener());
        publish(read());
    };
    return {
        onCheck(listener) {
            checks.add(listener);
            return () => checks.delete(listener);
        },
        // while watched the kept theme is current; without a watch nothing keeps it, so read anew
        current: () => (stop ? theme : read()),
        // listener: called with each new theme; seen: the theme the component rendered with
        subscribe(listener, seen) {
            listeners.add(listener);
            if (!stop) {
                theme = read();
                stop = start(check);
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
