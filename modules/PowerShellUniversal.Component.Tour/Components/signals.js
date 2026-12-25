/*
 * What the module's components tell each other in the page, without the server: "start" (a checklist or a
 * hint starts a tour) and "ended" (a tour ended, so its checklist item may be done).
 */
const NAME = "psu-tour";

/** Sends a signal; returns whether a component took it. */
export const signal = (type, detail) => !window.dispatchEvent(new CustomEvent(`${NAME}:${type}`, { detail, cancelable: true }));

/** Starts a tour of this page; returns whether there is one with this id. */
export function startTour(id, asker) {
    const isThere = signal("start", { id });
    if (!isThere) console.warn(`${asker}: this page has no New-UDTour -Id "${id}".`);
    return isThere;
}

/** Runs handle(detail) for each signal of a type, which returns true to take it; returns the function that ends it. */
export function onSignal(type, handle) {
    const listener = (event) => {
        if (handle(event.detail) === true) event.preventDefault();
    };
    window.addEventListener(`${NAME}:${type}`, listener);
    return () => window.removeEventListener(`${NAME}:${type}`, listener);
}
