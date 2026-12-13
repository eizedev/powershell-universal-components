/*
 * PSU's remount: PSU can mount a component again with the props of its New-UD* command, on a
 * light/dark switch and when a modal opens (Show-UDModal, measured on PSU 2026.3.5). The old component
 * leaves what the new one must keep (a chart's view and rows, a calendar's view and selection) under its
 * id, and the component mounted with the same id in the same task takes it. An id nobody takes is
 * forgotten, so a component mounted later (the page was left and opened again) starts fresh. Each kind
 * of value has its own hand-over, so they never overwrite each other.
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
