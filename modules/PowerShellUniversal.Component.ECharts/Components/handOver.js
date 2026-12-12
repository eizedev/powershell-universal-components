/*
 * PSU's remount: on the first light/dark switch after a page loads, PSU mounts every chart again with
 * the props of New-UDEChart. The chart that goes hands what it must keep over (its view, its rows), and
 * the one mounted with the same id in the same task takes it. An id nobody takes is forgotten, so a
 * chart mounted later (the page was left and opened again) starts fresh. One hand-over per kind of
 * value, so a chart's view and its rows never overwrite each other.
 */
export function createHandOver() {
    const handedOver = new Map();
    return {
        give(id, value) {
            if (id === undefined || id === null || value === undefined || value === null) {
                return;
            }
            const entry = { value };
            handedOver.set(id, entry);
            setTimeout(() => {
                if (handedOver.get(id) === entry) {
                    handedOver.delete(id);
                }
            }, 0);
        },
        take(id) {
            const entry = handedOver.get(id);
            handedOver.delete(id);
            return entry ? entry.value : null;
        }
    };
}
