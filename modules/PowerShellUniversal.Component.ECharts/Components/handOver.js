/*
 * PSU's remount: on a light/dark switch PSU can mount every chart again with the props of
 * New-UDEChart. The old chart leaves what the new one must keep (its view, its rows) under its id,
 * and the chart mounted with the same id in the same task takes it. An id nobody takes is forgotten,
 * so a chart mounted later (the page was left and opened again) starts fresh. Each kind of value has
 * its own hand-over, so a chart's view and its rows never overwrite each other.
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
